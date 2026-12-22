import { z } from "zod";
import type { FieldType } from "@/shared/schemas/form.schema";

/**
 * Contract shared between the AI form-generation service and the client.
 * The AI returns a draft that the owner edits in the builder before it is
 * saved, so the shape mirrors `replaceFieldsSchema` without the server-side
 * persistence step.
 */

export const aiGeneratedFieldSchema = z.object({
  type: z.enum([
    "short_text",
    "long_text",
    "single_choice",
    "multiple_choice",
    "dropdown",
    "rating",
    "date",
    "number",
    "file_upload",
    "nps",
    "ranking",
    "matrix",
  ]),
  label: z.string().min(1).max(300),
  description: z.string().max(600).default(""),
  placeholder: z.string().max(200).default(""),
  options: z
    .object({
      choices: z
        .array(
          z.object({
            id: z.string().min(1).max(64),
            label: z.string().min(1).max(200),
          })
        )
        .max(50)
        .optional(),
      rating: z
        .object({
          min: z.number().int().default(1),
          max: z.number().int().default(5),
          minLabel: z.string().max(60).default("Poor"),
          maxLabel: z.string().max(60).default("Excellent"),
        })
        .optional(),
      nps: z
        .object({
          min: z.number().int().default(0),
          max: z.number().int().default(10),
          lowLabel: z.string().max(60).default("Not likely"),
          highLabel: z.string().max(60).default("Very likely"),
        })
        .optional(),
    })
    .default({}),
  isRequired: z.boolean().default(false),
});

export const aiGeneratedFormSchema = z.object({
  title: z.string().min(1).max(160),
  description: z.string().max(600).default(""),
  fields: z.array(aiGeneratedFieldSchema).max(100),
});

export type AiGeneratedField = z.infer<typeof aiGeneratedFieldSchema>;
export type AiGeneratedForm = z.infer<typeof aiGeneratedFormSchema>;

export const generateFormRequestSchema = z.object({
  prompt: z.string().trim().min(8, "Describe the form you want").max(2000),
  questionCount: z.number().int().min(1).max(30).default(6),
});
export type GenerateFormRequest = z.infer<typeof generateFormRequestSchema>;

export const summarizeRequestSchema = z.object({
  submissionIds: z.array(z.string().max(64)).max(100).default([]),
});
export type SummarizeRequest = z.infer<typeof summarizeRequestSchema>;

export const aiSummarySchema = z.object({
  summary: z.string().max(8000),
  generatedAt: z.number(),
  provider: z.string(),
  model: z.string(),
});
export type AiSummary = z.infer<typeof aiSummarySchema>;

export const AI_FIELD_TYPES: FieldType[] = [
  "short_text",
  "long_text",
  "single_choice",
  "multiple_choice",
  "dropdown",
  "rating",
  "date",
  "number",
  "file_upload",
  "nps",
  "ranking",
  "matrix",
];
