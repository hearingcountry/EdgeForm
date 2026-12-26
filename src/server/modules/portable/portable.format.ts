import {
  PORTABLE_FORMAT,
  PORTABLE_VERSION,
  portableDocumentSchema,
  type PortableDocument,
} from "@/shared/schemas/portable.schema";
import {
  DEFAULT_FIELD_LOGIC,
  DEFAULT_FORM_THEME,
  fieldTypeSchema,
  type FormDetail,
  type FormField,
  type FormSettings,
  type FormTheme,
} from "@/shared/schemas/form.schema";

export type IssueCode =
  | "UNSUPPORTED_FORMAT"
  | "UNSUPPORTED_VERSION"
  | "UNKNOWN_FIELD_TYPE"
  | "INVALID_DOCUMENT"
  | "DROPPED_KEY"
  | "UNRESOLVED_REFERENCE";

export interface CompatibilityIssue {
  severity: "error" | "warning";
  code: IssueCode;
  path: string;
  message: string;
}

/** Errors block the import; warnings list what was dropped or left unresolved. */
export interface CompatibilityReport {
  compatible: boolean;
  issues: CompatibilityIssue[];
}

/** A document ready for `FormsService`: new field ids, every reference remapped. */
export interface PreparedImport {
  title: string;
  description: string;
  layoutMode: PortableDocument["form"]["layoutMode"];
  requireGoogleLogin: boolean;
  theme: FormTheme;
  settings: FormSettings;
  fields: Array<Omit<FormField, "position">>;
}

export interface ImportPreparation {
  report: CompatibilityReport;
  form: PreparedImport | null;
}

const TOKEN = /\{([a-zA-Z0-9_-]{1,64})\}/g;

/** Parsing through the portable schema strips everything that is not design content. */
export function exportFormDetail(detail: FormDetail): PortableDocument {
  return portableDocumentSchema.parse({ format: PORTABLE_FORMAT, version: PORTABLE_VERSION, form: detail });
}

export function prepareImport(raw: unknown): ImportPreparation {
  const issues: CompatibilityIssue[] = [];
  const add = (severity: CompatibilityIssue["severity"], code: IssueCode, path: string, message: string) => {
    issues.push({ severity, code, path, message });
  };
  const finish = (): ImportPreparation => ({
    report: { compatible: !issues.some((issue) => issue.severity === "error"), issues },
    form: null,
  });

  const input = isRecord(raw) ? raw : {};
  if (input.format !== PORTABLE_FORMAT) {
    add("error", "UNSUPPORTED_FORMAT", "format", `Expected format "${PORTABLE_FORMAT}".`);
    return finish();
  }
  if (input.version !== PORTABLE_VERSION) {
    add("error", "UNSUPPORTED_VERSION", "version", `Version ${String(input.version)} is not supported; this instance reads version ${PORTABLE_VERSION}.`);
    return finish();
  }

  // Unknown types are reported one by one before the schema, which would reject the whole document.
  const rawFields = isRecord(input.form) && Array.isArray(input.form.fields) ? input.form.fields : [];
  rawFields.forEach((field, index) => {
    const type = isRecord(field) ? field.type : undefined;
    if (!fieldTypeSchema.safeParse(type).success) {
      add("error", "UNKNOWN_FIELD_TYPE", `form.fields.${index}.type`, `Field type "${String(type)}" is not supported by this version of EdgeForm.`);
    }
  });
  if (issues.length > 0) return finish();

  const parsed = portableDocumentSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      add("error", "INVALID_DOCUMENT", issue.path.join(".") || "_root", issue.message);
    }
    return finish();
  }

  const droppedPaths: string[] = [];
  collectDroppedPaths(raw, parsed.data, "", droppedPaths);
  for (const path of droppedPaths) {
    add("warning", "DROPPED_KEY", path, "Not part of format version 1, so it was dropped.");
  }

  const doc = parsed.data.form;
  const newIds = new Map(doc.fields.map((field) => [field.id, crypto.randomUUID()]));
  const remapText = (text: string, path: string) =>
    text.replace(TOKEN, (token, id: string) => {
      const fresh = newIds.get(id);
      if (fresh) return `{${fresh}}`;
      add("warning", "UNRESOLVED_REFERENCE", path, `${token} does not match a question in this form and stays as plain text.`);
      return token;
    });

  const fields = doc.fields.map((field, index) => {
    const path = `form.fields.${index}`;
    const sources = field.logic.conditions.map((condition) => newIds.get(condition.sourceFieldId));
    let logic = DEFAULT_FIELD_LOGIC;
    if (sources.every(Boolean)) {
      logic = {
        ...field.logic,
        conditions: field.logic.conditions.map((condition, i) => ({ ...condition, sourceFieldId: sources[i]! })),
      };
    } else if (field.logic.conditions.length > 0) {
      add("warning", "UNRESOLVED_REFERENCE", `${path}.logic`, "Logic rule dropped: it refers to a question that is not in this form.");
    }

    let pipeFrom: string | null = null;
    if (field.pipeFrom) {
      pipeFrom = newIds.get(field.pipeFrom) ?? null;
      if (!pipeFrom) add("warning", "UNRESOLVED_REFERENCE", `${path}.pipeFrom`, `Piping dropped: "${field.pipeFrom}" is not a question in this form.`);
    }

    return {
      ...field,
      id: newIds.get(field.id)!,
      label: remapText(field.label, `${path}.label`),
      description: remapText(field.description, `${path}.description`),
      pipeFrom,
      logic,
    };
  });

  const hiddenFieldIds = doc.settings.hiddenFieldIds.flatMap((id) => {
    const fresh = newIds.get(id);
    if (!fresh) add("warning", "UNRESOLVED_REFERENCE", "form.settings.hiddenFieldIds", `"${id}" is not a question in this form.`);
    return fresh ? [fresh] : [];
  });
  const hiddenDefaults = Object.fromEntries(
    Object.entries(doc.settings.hiddenDefaults).flatMap(([id, value]) => {
      const fresh = newIds.get(id);
      if (!fresh) {
        add("warning", "UNRESOLVED_REFERENCE", `form.settings.hiddenDefaults.${id}`, `"${id}" is not a question in this form.`);
        return [];
      }
      return [[fresh, remapText(value, `form.settings.hiddenDefaults.${id}`)]];
    })
  );

  return {
    report: { compatible: true, issues },
    form: {
      title: doc.title,
      description: doc.description,
      layoutMode: doc.layoutMode,
      requireGoogleLogin: doc.requireGoogleLogin,
      theme: { ...DEFAULT_FORM_THEME, ...doc.theme },
      settings: { ...doc.settings, hiddenFieldIds, hiddenDefaults },
      fields,
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Keys present in the input but stripped by the schema; both sides share one shape. */
function collectDroppedPaths(input: unknown, output: unknown, path: string, out: string[]): void {
  if (Array.isArray(input) && Array.isArray(output)) {
    input.forEach((item, i) => collectDroppedPaths(item, output[i], `${path}.${i}`, out));
    return;
  }
  if (!isRecord(input) || !isRecord(output)) return;
  for (const key of Object.keys(input)) {
    const childPath = path ? `${path}.${key}` : key;
    if (Object.hasOwn(output, key)) collectDroppedPaths(input[key], output[key], childPath, out);
    else out.push(childPath);
  }
}
