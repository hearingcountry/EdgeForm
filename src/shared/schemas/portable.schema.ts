import { z } from "zod";
import {
  formFieldSchema,
  formSettingsSchema,
  formThemeSchema,
  layoutModeSchema,
} from "./form.schema";

export const PORTABLE_FORMAT = "edgeform-form";
export const PORTABLE_VERSION = 1;

/** Asset URLs are dropped: they are instance-specific and may point at this instance's uploads. */
const portableThemeSchema = formThemeSchema.omit({ coverImageUrl: true, logoUrl: true });

/** Design only: no responses, respondents, attachments, owner, slug, status or private connections. */
export const portableFormSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().max(600).default(""),
  layoutMode: layoutModeSchema,
  requireGoogleLogin: z.boolean().default(false),
  theme: portableThemeSchema.prefault({}),
  settings: formSettingsSchema.prefault({}),
  fields: z
    .array(formFieldSchema.omit({ position: true }))
    .max(100)
    .refine((fields) => new Set(fields.map((field) => field.id)).size === fields.length, {
      message: "Field ids must be unique",
    }),
});

export const portableDocumentSchema = z.object({
  format: z.literal(PORTABLE_FORMAT),
  version: z.literal(PORTABLE_VERSION),
  form: portableFormSchema,
});
export type PortableDocument = z.infer<typeof portableDocumentSchema>;
