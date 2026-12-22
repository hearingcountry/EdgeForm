import { FormsRepository } from "../forms/forms.repository";
import {
  mapFieldRow,
  parseSettingsJson,
  parseThemeJson,
} from "../forms/forms.service";
import { SubmissionsRepository } from "../submissions/submissions.repository";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from "../../common/exceptions/http.exception";
import { hashIpAddress } from "../../common/utils/crypto.util";
import {
  validateDynamicAnswers,
  type AnswerValue,
} from "@/shared/schemas/submission.schema";
import type { SubmissionCreatedEvent } from "../../common/events/automation-bus";
import { resolveSubmittableFields } from "../logic/logic.rules";
import { extractUploadId } from "../uploads/uploads.service";
import type { FormField, FormSettings, FormTheme, LayoutMode } from "@/shared/schemas/form.schema";
import type { User } from "@/shared/schemas/auth.schema";

export interface PublicFormResponse {
  form: {
    id: string;
    slug: string;
    title: string;
    description: string;
    layoutMode: LayoutMode;
    theme: FormTheme;
    settings: FormSettings;
    requireGoogleLogin: boolean;
    status: "draft" | "published" | "closed";
    closesAt: number | null;
    isClosed: boolean;
    isPreview: boolean;
    fields: FormField[];
  };
  respondent: {
    email: string;
    name: string;
    avatarUrl: string | null;
  } | null;
  alreadySubmitted: {
    submittedAt: number;
    reason: "google_account" | "ip_limit";
  } | null;
}

function isUniqueConstraintError(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth++) {
    const msg =
      current instanceof Error ? current.message : String(current);
    if (
      msg.includes("UNIQUE constraint failed") ||
      msg.includes("SQLITE_CONSTRAINT_UNIQUE") ||
      msg.includes("SQLITE_CONSTRAINT")
    ) {
      return true;
    }
    current =
      typeof current === "object" && current !== null && "cause" in current
        ? (current as { cause?: unknown }).cause
        : null;
  }
  return false;
}

export class PlayerService {
  constructor(
    private readonly formsRepo: FormsRepository,
    private readonly submissionsRepo: SubmissionsRepository
  ) {}

  async getPublicForm(input: {
    slug: string;
    currentUser: User | null;
    clientIp: string;
    appSecret: string;
  }): Promise<PublicFormResponse> {
    const formRow = await this.formsRepo.findBySlug(input.slug);
    if (!formRow) {
      throw new NotFoundException("This form could not be found.");
    }

    const isOwner =
      input.currentUser !== null &&
      input.currentUser.role === "admin" &&
      formRow.ownerId === input.currentUser.id;

    if (formRow.status === "draft" && !isOwner) {
      throw new NotFoundException("This form is not published yet.");
    }

    const now = Date.now();
    const isClosed =
      formRow.status === "closed" ||
      (formRow.closesAt !== null && now >= formRow.closesAt);

    const theme = parseThemeJson(formRow.themeJson);
    const settings = parseSettingsJson(formRow.settingsJson);
    const requireGoogleLogin = formRow.requireGoogleLogin === 1;
    const fieldRows = await this.formsRepo.getActiveFields(formRow.id);

    let alreadySubmitted: PublicFormResponse["alreadySubmitted"] = null;

    if (requireGoogleLogin && input.currentUser) {
      const dedupeKey = `email:${input.currentUser.email.toLowerCase()}`;
      const existing = await this.submissionsRepo.findByDedupeKey(
        formRow.id,
        dedupeKey
      );
      if (existing) {
        alreadySubmitted = {
          submittedAt: existing.submittedAt,
          reason: "google_account",
        };
      }
    } else if (!requireGoogleLogin && settings.publicLimitMode === "ip_hash") {
      const ipHash = await hashIpAddress(input.clientIp, input.appSecret);
      const existing = await this.submissionsRepo.findByDedupeKey(
        formRow.id,
        `ip:${ipHash}`
      );
      if (existing) {
        alreadySubmitted = {
          submittedAt: existing.submittedAt,
          reason: "ip_limit",
        };
      }
    }

    return {
      form: {
        id: formRow.id,
        slug: formRow.slug,
        title: formRow.title,
        description: formRow.description,
        layoutMode: formRow.layoutMode,
        theme,
        settings,
        requireGoogleLogin,
        status: formRow.status,
        closesAt: formRow.closesAt,
        isClosed,
        isPreview: formRow.status === "draft" && isOwner,
        fields: fieldRows.map(mapFieldRow),
      },
      respondent: input.currentUser
        ? {
            email: input.currentUser.email,
            name: input.currentUser.name,
            avatarUrl: input.currentUser.avatarUrl,
          }
        : null,
      alreadySubmitted,
    };
  }

  async submitPublicForm(input: {
    slug: string;
    answers: Record<string, AnswerValue>;
    currentUser: User | null;
    clientIp: string;
    appSecret: string;
  }): Promise<{
    submissionId: string;
    submittedAt: number;
    thankYouScreen: FormSettings["thankYouScreen"];
    /** Event payload for the automation bus; stripped by the controller. */
    automationEvent: SubmissionCreatedEvent;
  }> {
    const formRow = await this.formsRepo.findBySlug(input.slug);
    if (!formRow) {
      throw new NotFoundException("This form could not be found.");
    }

    if (formRow.status === "draft") {
      throw new ForbiddenException(
        "This form is currently in draft mode and not accepting responses."
      );
    }

    const now = Date.now();
    if (
      formRow.status === "closed" ||
      (formRow.closesAt !== null && now >= formRow.closesAt)
    ) {
      throw new ForbiddenException("This form is closed to new responses.");
    }

    const settings = parseSettingsJson(formRow.settingsJson);
    const requireGoogleLogin = formRow.requireGoogleLogin === 1;

    // Authoritative server-side identity & anti-duplication key
    let respondentUserId: string | null = null;
    let respondentEmail: string | null = null;
    let respondentName: string | null = null;
    let dedupeKey: string | null = null;
    const ipHash = await hashIpAddress(input.clientIp, input.appSecret);

    if (requireGoogleLogin) {
      if (!input.currentUser) {
        throw new UnauthorizedException(
          "Please sign in with your Google account before submitting this form."
        );
      }
      respondentUserId = input.currentUser.id;
      respondentEmail = input.currentUser.email.toLowerCase();
      respondentName = input.currentUser.name;
      dedupeKey = `email:${respondentEmail}`;
    } else if (settings.publicLimitMode === "ip_hash") {
      dedupeKey = `ip:${ipHash}`;
    }

    const fieldRows = await this.formsRepo.getActiveFields(formRow.id);
    const activeFields = fieldRows.map(mapFieldRow);

    const { visibleFields, hiddenFields, answers } = resolveSubmittableFields(
      activeFields,
      settings,
      input.answers
    );
    const validation = validateDynamicAnswers([...visibleFields, ...hiddenFields], answers);
    if (!validation.valid) {
      throw new BadRequestException("Please fix the highlighted answers.", {
        fieldErrors: validation.errors,
      });
    }

    // Verify every referenced upload actually belongs to this form and has not
    // already been consumed by another submission (prevents forged references).
    const uploadIds = Object.values(validation.normalized).flatMap(({ type, value }) => {
      const id = type === "file_upload" ? extractUploadId(value) : null;
      return id ? [id] : [];
    });
    if (uploadIds.length > 0) {
      const ownedIds = await this.submissionsRepo.findOwnedUnlinkedUploadIds(
        formRow.id,
        uploadIds
      );
      if (ownedIds.length !== uploadIds.length) {
        throw new BadRequestException(
          "One or more uploaded files are invalid or have expired.",
          { fieldErrors: {} }
        );
      }
    }

    const submissionId = crypto.randomUUID();
    try {
      await this.submissionsRepo.create({
        id: submissionId,
        formId: formRow.id,
        respondentUserId,
        respondentEmail,
        respondentName,
        dedupeKey,
        ipHash,
        answersJson: JSON.stringify(validation.normalized),
        submittedAt: now,
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException(
          requireGoogleLogin
            ? "You have already submitted a response with this Google account."
            : "A response has already been submitted from this network.",
          "ALREADY_SUBMITTED"
        );
      }
      throw error;
    }

    // Link uploaded files to their submission so they are retained and can be
    // cleaned up together with the response.
    if (uploadIds.length > 0) {
      await this.submissionsRepo.linkUploadsToSubmission(
        formRow.id,
        submissionId,
        uploadIds
      );
    }

    // Dispatch automation events (webhook + email). The controller runs this
    // in `waitUntil` so a slow/failing integration never delays the submit
    // response; handlers are also defensive and record their own failures.
    const automationEvent: SubmissionCreatedEvent = {
      formId: formRow.id,
      submissionId,
      submittedAt: now,
      respondentEmail,
      respondentName,
      answers: Object.fromEntries(
        Object.entries(validation.normalized).map(([fieldId, entry]) => [
          fieldId,
          entry.value,
        ])
      ),
      form: {
        id: formRow.id,
        slug: formRow.slug,
        title: formRow.title,
        webhookJson: formRow.webhookJson,
        emailJson: formRow.emailJson,
        aiJson: formRow.aiJson,
      },
    };

    return {
      submissionId,
      submittedAt: now,
      thankYouScreen: settings.thankYouScreen,
      automationEvent,
    };
  }
}
