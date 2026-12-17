import { z } from "zod";
import type { FormField } from "./form.schema";

export const answerValueSchema = z.union([
  z.string(),
  z.number(),
  z.array(z.string()),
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

export interface SubmissionRecord {
  id: string;
  formId: string;
  respondentEmail: string | null;
  respondentName: string | null;
  answers: Record<string, StoredAnswerEntry>;
  submittedAt: number;
}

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
    return { ok: true, value: field.type === "multiple_choice" ? [] : null };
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
