import { z } from "zod";
import type { FormField } from "./form.schema";

export const uploadedFileAnswerSchema = z.object({
  id: z.string().min(1).max(64),
  fileName: z.string().min(1).max(255),
  contentType: z.string().max(200).default(""),
  sizeBytes: z.number().int().min(0).max(20 * 1024 * 1024).default(0),
  url: z.string().max(2048).default(""),
});
export type UploadedFileAnswerParsed = z.infer<typeof uploadedFileAnswerSchema>;

export const answerValueSchema = z.union([
  z.string(),
  z.number(),
  z.array(z.string()),
  uploadedFileAnswerSchema,
  z.record(z.string(), z.string()),
  z.null(),
]);
export type AnswerValue = z.infer<typeof answerValueSchema>;

export const submitFormSchema = z.object({
  answers: z.record(z.string(), answerValueSchema),
});
export type SubmitFormInput = z.infer<typeof submitFormSchema>;

export interface StoredAnswerEntry {
  fieldId: string;
  label: string;
  type: FormField["type"];
  value: AnswerValue;
}

/**
 * Answer shape for a `file_upload` question. Kept separate from
 * `AnswerValue` because it carries structured metadata rather than a scalar.
 */
export type UploadedFileAnswer = UploadedFileAnswerParsed;

export interface SubmissionRecord {
  id: string;
  formId: string;
  respondentEmail: string | null;
  respondentName: string | null;
  answers: Record<string, StoredAnswerEntry>;
  submittedAt: number;
  isRead?: boolean;
  isStarred?: boolean;
  isDone?: boolean;
}

export const submissionStatusSchema = z.object({
  isRead: z.boolean().optional(),
  isStarred: z.boolean().optional(),
  isDone: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0);

export interface DailySubmissionPoint {
  date: string; // YYYY-MM-DD (UTC)
  count: number;
}

export interface FieldAnalyticsItem {
  fieldId: string;
  label: string;
  type: FormField["type"];
  totalAnswered: number;
  averageRating?: number;
  distribution: Array<{
    label: string;
    count: number;
    percentage: number;
  }>;
}

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates a single field answer against its type, required flag, choices, and Zod rules.
 * Shared between client inline validation and authoritative server-side validation.
 */
export function validateFieldAnswer(
  field: FormField,
  rawValue: AnswerValue | undefined
): { ok: true; value: AnswerValue } | { ok: false; error: string } {
  const isEmpty =
    rawValue === undefined ||
    rawValue === null ||
    (typeof rawValue === "string" && rawValue.trim() === "") ||
    (Array.isArray(rawValue) && rawValue.length === 0);

  if (isEmpty) {
    if (field.isRequired) {
      return { ok: false, error: "This field is required" };
    }
    if (field.type === "multiple_choice" || field.type === "ranking") {
      return { ok: true, value: [] };
    }
    return { ok: true, value: null };
  }
  const validation = field.validation ?? { format: "none" };

  switch (field.type) {
    case "short_text":
    case "long_text": {
      if (typeof rawValue !== "string") {
        return { ok: false, error: "Expected a text response" };
      }
      const value = rawValue.trim();
      if (validation.minLength != null && value.length < validation.minLength) {
        return {
          ok: false,
          error: `Must be at least ${validation.minLength} characters`,
        };
      }
      if (validation.maxLength != null && value.length > validation.maxLength) {
        return {
          ok: false,
          error: `Must be at most ${validation.maxLength} characters`,
        };
      }
      if (validation.format === "email" && !emailRegex.test(value)) {
        return { ok: false, error: "Please enter a valid email address" };
      }
      if (validation.format === "url") {
        try {
          const parsed = new URL(value);
          if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
            return { ok: false, error: "URL must start with https:// or http://" };
          }
        } catch {
          return { ok: false, error: "Please enter a valid URL" };
        }
      }
      return { ok: true, value };
    }

    case "single_choice":
    case "dropdown": {
      if (typeof rawValue !== "string") {
        return { ok: false, error: "Please choose one option" };
      }
      const allowed = new Set((field.options.choices ?? []).map((c) => c.label));
      if (allowed.size > 0 && !allowed.has(rawValue)) {
        return { ok: false, error: "Selected option is no longer valid" };
      }
      return { ok: true, value: rawValue };
    }

    case "multiple_choice": {
      if (!Array.isArray(rawValue)) {
        return { ok: false, error: "Please select one or more options" };
      }
      const allowed = new Set((field.options.choices ?? []).map((c) => c.label));
      const uniqueSelected = Array.from(new Set(rawValue.map((v) => String(v))));
      if (allowed.size > 0 && uniqueSelected.some((v) => !allowed.has(v))) {
        return { ok: false, error: "One or more selected options are invalid" };
      }
      if (field.isRequired && uniqueSelected.length === 0) {
        return { ok: false, error: "Please select at least one option" };
      }
      return { ok: true, value: uniqueSelected };
    }

    case "rating": {
      const numeric =
        typeof rawValue === "number" ? rawValue : Number(rawValue);
      const min = field.options.rating?.min ?? 1;
      const max = field.options.rating?.max ?? 5;
      if (!Number.isInteger(numeric) || numeric < min || numeric > max) {
        return {
          ok: false,
          error: `Please pick a rating between ${min} and ${max}`,
        };
      }
      return { ok: true, value: numeric };
    }

    case "number": {
      const numeric =
        typeof rawValue === "number" ? rawValue : Number(String(rawValue).trim());
      if (Number.isNaN(numeric) || !Number.isFinite(numeric)) {
        return { ok: false, error: "Please enter a valid number" };
      }
      if (validation.min != null && numeric < validation.min) {
        return { ok: false, error: `Must be at least ${validation.min}` };
      }
      if (validation.max != null && numeric > validation.max) {
        return { ok: false, error: `Must be at most ${validation.max}` };
      }
      return { ok: true, value: numeric };
    }

    case "date": {
      if (typeof rawValue !== "string" || !isoDateRegex.test(rawValue)) {
        return { ok: false, error: "Please select a valid date (YYYY-MM-DD)" };
      }
      const parsed = Date.parse(`${rawValue}T00:00:00Z`);
      if (Number.isNaN(parsed)) {
        return { ok: false, error: "Please select a valid date" };
      }
      return { ok: true, value: rawValue };
    }

    case "nps": {
      const numeric =
        typeof rawValue === "number" ? rawValue : Number(rawValue);
      const min = field.options.nps?.min ?? 0;
      const max = field.options.nps?.max ?? 10;
      if (!Number.isInteger(numeric) || numeric < min || numeric > max) {
        return {
          ok: false,
          error: `Please pick a score between ${min} and ${max}`,
        };
      }
      return { ok: true, value: numeric };
    }

    case "ranking": {
      if (!Array.isArray(rawValue)) {
        return { ok: false, error: "Please rank every option" };
      }
      const allowed = new Set((field.options.choices ?? []).map((c) => c.label));
      const ranked = rawValue.map((v) => String(v));
      if (allowed.size > 0 && ranked.some((v) => !allowed.has(v))) {
        return { ok: false, error: "One or more ranked options are invalid" };
      }
      if (new Set(ranked).size !== ranked.length) {
        return { ok: false, error: "Each option can only be ranked once" };
      }
      if (field.isRequired && allowed.size > 0 && ranked.length !== allowed.size) {
        return { ok: false, error: "Please rank all options" };
      }
      return { ok: true, value: ranked };
    }

    case "matrix": {
      const matrix = field.options.matrix;
      const rowLabels = new Set((matrix?.rows ?? []).map((r) => r.label));
      const columnLabels = new Set((matrix?.columns ?? []).map((c) => c.label));
      if (rowLabels.size === 0 || columnLabels.size === 0) {
        return { ok: false, error: "This matrix question is not configured" };
      }
      if (typeof rawValue !== "object" || rawValue === null || Array.isArray(rawValue)) {
        return { ok: false, error: "Please answer every matrix row" };
      }
      const entries = Object.entries(rawValue as Record<string, string>);
      for (const [rowLabel, columnLabel] of entries) {
        if (!rowLabels.has(rowLabel)) {
          return { ok: false, error: "One or more matrix rows are invalid" };
        }
        if (!columnLabels.has(String(columnLabel))) {
          return { ok: false, error: "One or more matrix answers are invalid" };
        }
      }
      if (field.isRequired && entries.length < rowLabels.size) {
        return { ok: false, error: "Please answer every matrix row" };
      }
      return { ok: true, value: { ...(rawValue as Record<string, string>) } };
    }

    case "file_upload": {
      if (typeof rawValue !== "object" || rawValue === null || Array.isArray(rawValue)) {
        return { ok: false, error: "Please upload a file" };
      }
      const parsed = uploadedFileAnswerSchema.safeParse(rawValue);
      if (!parsed.success) {
        return { ok: false, error: "The uploaded file reference is invalid" };
      }
      const maxSizeMb = field.options.file?.maxSizeMb ?? 5;
      if (parsed.data.sizeBytes > maxSizeMb * 1024 * 1024) {
        return {
          ok: false,
          error: `File must be smaller than ${maxSizeMb} MB`,
        };
      }
      return { ok: true, value: parsed.data };
    }
  }
}

export function validateDynamicAnswers(
  fields: FormField[],
  rawAnswers: Record<string, AnswerValue>
): {
  valid: boolean;
  errors: Record<string, string>;
  normalized: Record<string, StoredAnswerEntry>;
} {
  const errors: Record<string, string> = {};
  const normalized: Record<string, StoredAnswerEntry> = {};

  for (const field of fields) {
    const result = validateFieldAnswer(field, rawAnswers[field.id]);
    if (!result.ok) {
      errors[field.id] = result.error;
    } else {
      normalized[field.id] = {
        fieldId: field.id,
        label: field.label,
        type: field.type,
        value: result.value,
      };
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized,
  };
}
