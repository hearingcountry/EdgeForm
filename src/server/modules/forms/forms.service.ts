import type { FieldRow, FormRow } from "../../database";
import { FormsRepository } from "./forms.repository";
import { resolvePipedText } from "@/shared/schemas/logic-engine";
import { getStarterBlueprint } from "./forms.templates";
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "../../common/exceptions/http.exception";
import {
  DEFAULT_FORM_SETTINGS,
  DEFAULT_FORM_THEME,
  RESERVED_SLUGS,
  fieldLogicSchema,
  fieldOptionsSchema,
  fieldValidationSchema,
  formSettingsSchema,
  formThemeSchema,
  type CreateFormParsed,
  type FieldLogic,
  type FieldOptions,
  type FieldValidation,
  type FormDetail,
  type FormField,
  type FormSettings,
  type FormSummary,
  type FormTheme,
  type ReplaceFieldsInput,
  type UpdateFormInput,
} from "@/shared/schemas/form.schema";

export function parseThemeJson(raw: string): FormTheme {
  try {
    return formThemeSchema.parse(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_FORM_THEME };
  }
}

export function parseSettingsJson(raw: string): FormSettings {
  try {
    return formSettingsSchema.parse(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_FORM_SETTINGS };
  }
}

export function mapFieldRow(row: FieldRow): FormField {
  let parsedOptions: FieldOptions = {};
  let parsedValidation: FieldValidation = { format: "none" };
  let parsedLogic: FieldLogic = { action: "show", conditions: [] };
  try {
    parsedOptions = fieldOptionsSchema.parse(JSON.parse(row.optionsJson));
  } catch {
    parsedOptions = {};
  }
  try {
    parsedValidation = fieldValidationSchema.parse(
      JSON.parse(row.validationJson)
    );
  } catch {
    parsedValidation = { format: "none" };
  }
  try {
    parsedLogic = fieldLogicSchema.parse(JSON.parse(row.logicJson));
  } catch {
    parsedLogic = { action: "show", conditions: [] };
  }

  return {
    id: row.id,
    position: row.position,
    type: row.type,
    label: row.label,
    description: row.description,
    placeholder: row.placeholder,
    options: parsedOptions,
    validation: parsedValidation,
    logic: parsedLogic,
    pipeFrom: row.pipeFrom ?? null,
    isRequired: row.isRequired === 1,
  };
}

function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 44);
  return base.length >= 3 ? base : "form";
}

function randomShortSuffix(): string {
  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, "0"))
    .join("")
    .slice(0, 5);
}

export class FormsService {
  constructor(private readonly formsRepo: FormsRepository, private readonly limit?: number) {}

  /** The quota check runs inside the insert batch, so concurrent creates cannot overshoot. */
  private async insertForm(
    input: Omit<Parameters<FormsRepository["createWithFields"]>[0], "maxForms">,
    fields: Parameters<FormsRepository["createWithFields"]>[1]
  ): Promise<void> {
    try {
      await this.formsRepo.createWithFields({ ...input, maxForms: this.limit }, fields);
    } catch (error) {
      if (this.limit && await this.formsRepo.countByOwner(input.ownerId) >= this.limit) {
        throw new ConflictException("Hosted form limit reached. Remove an unused form first.", "FORM_LIMIT");
      }
      throw error;
    }
  }

  async listOwnerForms(ownerId: string): Promise<{
    forms: FormSummary[];
    dailySubmissions: Array<{ date: string; count: number }>;
    recentSubmissions: Array<{ id: string; formId: string; title: string; submittedAt: number }>;
    failedDeliveries: Array<{ formId: string; title: string; count: number }>;
    stats: {
      totalForms: number;
      publishedForms: number;
      draftForms: number;
      totalSubmissions: number;
    };
  }> {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const [rows, daily, recentSubmissions, failedDeliveries] = await Promise.all([
      this.formsRepo.listByOwner(ownerId),
      this.formsRepo.dailySubmissions(ownerId, today.getTime() - 29 * 86_400_000),
      this.formsRepo.recentSubmissions(ownerId),
      this.formsRepo.failedDeliveries(ownerId),
    ]);
    const counts = new Map(daily.map((row) => [row.day, Number(row.count)]));
    const dailySubmissions = Array.from({ length: 30 }, (_, index) => {
      const date = new Date(today.getTime() - (29 - index) * 86_400_000).toISOString().slice(0, 10);
      return { date, count: counts.get(date) ?? 0 };
    });
    const items: FormSummary[] = rows.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title,
      description: row.description,
      layoutMode: row.layoutMode,
      requireGoogleLogin: row.requireGoogleLogin === 1,
      status: row.status,
      closesAt: row.closesAt,
      fieldCount: row.fieldCount,
      submissionCount: row.submissionCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));

    const stats = items.reduce(
      (acc, form) => {
        acc.totalForms += 1;
        if (form.status === "published") acc.publishedForms += 1;
        if (form.status === "draft") acc.draftForms += 1;
        acc.totalSubmissions += form.submissionCount;
        return acc;
      },
      {
        totalForms: 0,
        publishedForms: 0,
        draftForms: 0,
        totalSubmissions: 0,
      }
    );

    return { forms: items, stats, dailySubmissions, recentSubmissions, failedDeliveries };
  }

  async getOwnerFormDetail(ownerId: string, formId: string): Promise<FormDetail> {
    const formRow = await this.assertOwnedForm(ownerId, formId);
    const [fieldRows, submissionCount] = await Promise.all([
      this.formsRepo.getActiveFields(formId),
      this.formsRepo.countSubmissions(formId),
    ]);

    return this.toFormDetail(formRow, fieldRows, submissionCount);
  }

  async createForm(ownerId: string, input: CreateFormParsed): Promise<FormDetail> {
    const slug = input.slug
      ? await this.ensureUniqueSlug(input.slug)
      : await this.generateAvailableSlug(input.title);

    const blueprint = getStarterBlueprint(input.template ?? "blank", input.title);
    const id = crypto.randomUUID();
    const now = Date.now();
    const initialFields = blueprint.fields.map((field) => ({
      ...field,
      id: crypto.randomUUID(),
      logic: field.logic ?? { action: "show", conditions: [] },
      pipeFrom: field.pipeFrom ?? null,
    }));

    await this.insertForm(
      {
        id,
        ownerId,
        slug,
        title: input.title,
        description: input.description || blueprint.description,
        layoutMode: blueprint.layoutMode,
        theme: blueprint.theme,
        settings: blueprint.settings,
        requireGoogleLogin: blueprint.requireGoogleLogin,
        status: "draft",
        closesAt: null,
        now,
      },
      initialFields
    );

    return this.getOwnerFormDetail(ownerId, id);
  }

  async updateForm(
    ownerId: string,
    formId: string,
    input: UpdateFormInput
  ): Promise<FormDetail> {
    const current = await this.assertOwnedForm(ownerId, formId);
    const conflict = () => new ConflictException(
      "This form changed elsewhere. Copy your edits before reloading.",
      "FORM_CHANGED"
    );
    if (input.expectedUpdatedAt !== undefined && current.updatedAt !== input.expectedUpdatedAt) {
      throw conflict();
    }

    const patch: Record<string, unknown> = {};
    if (input.title !== undefined) patch.title = input.title;
    if (input.description !== undefined) patch.description = input.description;
    if (input.slug !== undefined) {
      if (await this.formsRepo.slugExists(input.slug, formId)) {
        throw new ConflictException(
          "This URL slug is already in use by another form.",
          "SLUG_TAKEN"
        );
      }
      patch.slug = input.slug;
    }
    if (input.layoutMode !== undefined) patch.layoutMode = input.layoutMode;
    if (input.theme !== undefined) patch.themeJson = JSON.stringify(input.theme);
    if (input.settings !== undefined)
      patch.settingsJson = JSON.stringify(input.settings);
    if (input.requireGoogleLogin !== undefined)
      patch.requireGoogleLogin = input.requireGoogleLogin ? 1 : 0;
    if (input.status !== undefined) patch.status = input.status;
    if (input.closesAt !== undefined) patch.closesAt = input.closesAt;

    const [existing, count] = input.fields
      ? await Promise.all([this.formsRepo.getAllFields(formId), this.formsRepo.countSubmissions(formId)])
      : [[], 0] as const;
    try {
      await this.formsRepo.replaceFieldsAtomic(
        formId, input.fields ?? [], [...existing], count > 0, { patch, expected: current.updatedAt }
      );
    } catch (error) {
      if ((await this.assertOwnedForm(ownerId, formId)).updatedAt !== current.updatedAt) throw conflict();
      throw error;
    }
    return this.getOwnerFormDetail(ownerId, formId);
  }

  async replaceFields(
    ownerId: string,
    formId: string,
    input: ReplaceFieldsInput
  ): Promise<FormDetail> {
    await this.assertOwnedForm(ownerId, formId);

    const [existingFields, submissionCount] = await Promise.all([
      this.formsRepo.getAllFields(formId),
      this.formsRepo.countSubmissions(formId),
    ]);

    await this.formsRepo.replaceFieldsAtomic(
      formId,
      input.fields,
      existingFields,
      submissionCount > 0
    );

    return this.getOwnerFormDetail(ownerId, formId);
  }

  async duplicateForm(ownerId: string, formId: string): Promise<FormDetail> {
    const source = await this.getOwnerFormDetail(ownerId, formId);
    const copyTitle = `${source.title} (Copy)`.slice(0, 160);
    const slug = await this.generateAvailableSlug(`${source.slug}-copy`);
    const newId = crypto.randomUUID();
    const now = Date.now();

    const fieldIds = new Map(source.fields.map(({ id }) => [id, crypto.randomUUID()]));
    const placeholders = Object.fromEntries(
      Array.from(fieldIds, ([original, clone]) => [original, `{${clone}}`])
    );
    const remapText = (text: string) => resolvePipedText(text, source.fields, placeholders);
    const hiddenFieldIds = source.settings.hiddenFieldIds.flatMap((id) => {
      const clone = fieldIds.get(id);
      return clone ? [clone] : [];
    });
    const hiddenDefaults = Object.fromEntries(
      Object.entries(source.settings.hiddenDefaults).flatMap(([id, value]) => {
        const clone = fieldIds.get(id);
        return clone ? [[clone, remapText(value)]] : [];
      })
    );

    const clonedFields = source.fields.map((field) => ({
      ...field,
      id: fieldIds.get(field.id)!,
      label: remapText(field.label),
      description: remapText(field.description),
      pipeFrom: field.pipeFrom ? fieldIds.get(field.pipeFrom) ?? null : null,
      logic: {
        ...field.logic,
        conditions: field.logic.conditions.map((condition) => ({
          ...condition,
          sourceFieldId: fieldIds.get(condition.sourceFieldId) ?? condition.sourceFieldId,
        })),
      },
      options: {
        ...field.options,
        choices: field.options.choices?.map((c) => ({
          id: crypto.randomUUID(),
          label: c.label,
        })),
      },
    }));

    await this.insertForm(
      {
        id: newId,
        ownerId,
        slug,
        title: copyTitle,
        description: source.description,
        layoutMode: source.layoutMode,
        theme: source.theme,
        settings: { ...source.settings, hiddenFieldIds, hiddenDefaults },
        requireGoogleLogin: source.requireGoogleLogin,
        status: "draft",
        closesAt: source.closesAt,
        now,
      },
      clonedFields
    );

    return this.getOwnerFormDetail(ownerId, newId);
  }

  async deleteForm(ownerId: string, formId: string): Promise<string[]> {
    await this.assertOwnedForm(ownerId, formId);
    return this.formsRepo.deleteForm(formId);
  }

  async assertOwnedForm(ownerId: string, formId: string): Promise<FormRow> {
    const row = await this.formsRepo.findById(formId);
    if (!row) {
      throw new NotFoundException("Form not found.");
    }
    if (row.ownerId !== ownerId) {
      throw new ForbiddenException("You do not have access to this form.");
    }
    return row;
  }

  private async ensureUniqueSlug(slug: string): Promise<string> {
    if (RESERVED_SLUGS.has(slug) || (await this.formsRepo.slugExists(slug))) {
      throw new ConflictException(
        "This URL slug is already taken or reserved.",
        "SLUG_TAKEN"
      );
    }
    return slug;
  }

  private async generateAvailableSlug(seed: string): Promise<string> {
    const base = slugifyTitle(seed);
    if (!RESERVED_SLUGS.has(base) && !(await this.formsRepo.slugExists(base))) {
      return base;
    }
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = `${base}-${randomShortSuffix()}`.slice(0, 64);
      if (
        !RESERVED_SLUGS.has(candidate) &&
        !(await this.formsRepo.slugExists(candidate))
      ) {
        return candidate;
      }
    }
    return `form-${crypto.randomUUID().slice(0, 8)}`;
  }

  private toFormDetail(
    row: FormRow,
    fieldRows: FieldRow[],
    submissionCount: number
  ): FormDetail {
    return {
      id: row.id,
      ownerId: row.ownerId,
      slug: row.slug,
      title: row.title,
      description: row.description,
      layoutMode: row.layoutMode,
      theme: parseThemeJson(row.themeJson),
      settings: parseSettingsJson(row.settingsJson),
      requireGoogleLogin: row.requireGoogleLogin === 1,
      status: row.status,
      closesAt: row.closesAt,
      fields: fieldRows.map(mapFieldRow),
      submissionCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}
