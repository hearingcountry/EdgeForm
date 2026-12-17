import { z } from "zod";

const hexColorRegex = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const RESERVED_SLUGS = new Set([
  "api",
  "auth",
  "admin",
  "builder",
  "dashboard",
  "f",
  "forms",
  "health",
  "login",
  "logout",
  "new",
  "settings",
]);

export const safeOptionalUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(
    (val) => {
      if (val === "") return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    },
    { message: "URL must start with https:// or http://" }
  );

export const fieldTypeSchema = z.enum([
  "short_text",
  "long_text",
  "single_choice",
  "multiple_choice",
  "dropdown",
  "rating",
  "date",
  "number",
]);
export type FieldType = z.infer<typeof fieldTypeSchema>;

export const layoutModeSchema = z.enum(["conversational", "classic"]);
export type LayoutMode = z.infer<typeof layoutModeSchema>;

export const formStatusSchema = z.enum(["draft", "published", "closed"]);
export type FormStatus = z.infer<typeof formStatusSchema>;

export const publicLimitModeSchema = z.enum(["none", "browser", "ip_hash"]);
export type PublicLimitMode = z.infer<typeof publicLimitModeSchema>;

export const fontPairingSchema = z.enum([
  "modern",
  "editorial",
  "geometric",
  "technical",
]);
export type FontPairing = z.infer<typeof fontPairingSchema>;

export const borderRadiusSchema = z.enum(["sharp", "rounded", "pill"]);
export type BorderRadiusStyle = z.infer<typeof borderRadiusSchema>;

export const formThemeSchema = z.object({
  primaryColor: z.string().regex(hexColorRegex, "Invalid hex color").default("#18181b"),
  backgroundColor: z.string().regex(hexColorRegex, "Invalid hex color").default("#ffffff"),
  surfaceColor: z.string().regex(hexColorRegex, "Invalid hex color").default("#f4f4f5"),
  textColor: z.string().regex(hexColorRegex, "Invalid hex color").default("#09090b"),
  fontPairing: fontPairingSchema.default("modern"),
  coverImageUrl: safeOptionalUrlSchema.default(""),
  logoUrl: safeOptionalUrlSchema.default(""),
  borderRadius: borderRadiusSchema.default("rounded"),
});
export type FormTheme = z.infer<typeof formThemeSchema>;

export const DEFAULT_FORM_THEME: FormTheme = formThemeSchema.parse({});

export const formSettingsSchema = z.object({
  welcomeScreen: z
    .object({
      enabled: z.boolean().default(true),
      title: z.string().max(160).default(""),
      description: z.string().max(600).default(""),
      buttonText: z.string().min(1).max(40).default("Start"),
    })
    .default({
      enabled: true,
      title: "",
      description: "",
      buttonText: "Start",
    }),
  thankYouScreen: z
    .object({
      title: z.string().min(1).max(160).default("Thank you for your response!"),
      description: z
        .string()
        .max(600)
        .default("Your submission has been securely recorded."),
      redirectUrl: safeOptionalUrlSchema.default(""),
      redirectLabel: z.string().max(60).default("Continue"),
    })
    .default({
      title: "Thank you for your response!",
      description: "Your submission has been securely recorded.",
      redirectUrl: "",
      redirectLabel: "Continue",
    }),
  publicLimitMode: publicLimitModeSchema.default("none"),
  showProgressBar: z.boolean().default(true),
});
export type FormSettings = z.infer<typeof formSettingsSchema>;

export const DEFAULT_FORM_SETTINGS: FormSettings = formSettingsSchema.parse({});

export const fieldChoiceSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().trim().min(1, "Option label cannot be empty").max(200),
});
export type FieldChoice = z.infer<typeof fieldChoiceSchema>;

export const ratingConfigSchema = z.object({
  min: z.number().int().min(1).max(1).default(1),
  max: z.number().int().min(3).max(10).default(5),
  minLabel: z.string().max(60).default("Poor"),
  maxLabel: z.string().max(60).default("Excellent"),
});
export type RatingConfig = z.infer<typeof ratingConfigSchema>;

export const fieldOptionsSchema = z.object({
  choices: z.array(fieldChoiceSchema).max(50).optional(),
  rating: ratingConfigSchema.optional(),
});
export type FieldOptions = z.infer<typeof fieldOptionsSchema>;

export const fieldValidationSchema = z.object({
  minLength: z.number().int().min(0).max(10000).nullable().optional(),
  maxLength: z.number().int().min(1).max(10000).nullable().optional(),
  format: z.enum(["none", "email", "url"]).default("none"),
  min: z.number().nullable().optional(),
  max: z.number().nullable().optional(),
});
export type FieldValidation = z.infer<typeof fieldValidationSchema>;

export const formFieldSchema = z.object({
  id: z.string().min(1).max(64),
  position: z.number().int().min(0),
  type: fieldTypeSchema,
  label: z.string().trim().min(1, "Question label is required").max(300),
  description: z.string().max(600).default(""),
  placeholder: z.string().max(200).default(""),
  options: fieldOptionsSchema.default({}),
  validation: fieldValidationSchema.default({ format: "none" }),
  isRequired: z.boolean().default(false),
});
export type FormField = z.infer<typeof formFieldSchema>;

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Slug must be at least 3 characters")
  .max(64, "Slug must be at most 64 characters")
  .regex(slugRegex, "Slug can only contain lowercase letters, numbers, and hyphens")
  .refine((val) => !RESERVED_SLUGS.has(val), {
    message: "This URL slug is reserved",
  });

export const starterTemplateSchema = z.enum([
  "blank",
  "event_registration",
  "customer_feedback",
]);
export type StarterTemplate = z.infer<typeof starterTemplateSchema>;

export const createFormSchema = z.object({
  title: z.string().trim().min(1, "Form title is required").max(160),
  description: z.string().max(600).optional().default(""),
  slug: slugSchema.optional(),
  template: starterTemplateSchema.optional().default("blank"),
});
export type CreateFormInput = z.input<typeof createFormSchema>;
export type CreateFormParsed = z.infer<typeof createFormSchema>;

export const updateFormSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().max(600).optional(),
  slug: slugSchema.optional(),
  layoutMode: layoutModeSchema.optional(),
  theme: formThemeSchema.optional(),
  settings: formSettingsSchema.optional(),
  requireGoogleLogin: z.boolean().optional(),
  status: formStatusSchema.optional(),
  closesAt: z.number().int().positive().nullable().optional(),
});
export type UpdateFormInput = z.infer<typeof updateFormSchema>;

export const replaceFieldsSchema = z.object({
  fields: z.array(formFieldSchema.omit({ position: true })).max(100),
});
export type ReplaceFieldsInput = z.infer<typeof replaceFieldsSchema>;

export const formSummarySchema = z.object({
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  layoutMode: layoutModeSchema,
  requireGoogleLogin: z.boolean(),
  status: formStatusSchema,
  closesAt: z.number().nullable(),
  fieldCount: z.number(),
  submissionCount: z.number(),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type FormSummary = z.infer<typeof formSummarySchema>;

export const formDetailSchema = z.object({
  id: z.string(),
  ownerId: z.string(),
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  layoutMode: layoutModeSchema,
  theme: formThemeSchema,
  settings: formSettingsSchema,
  requireGoogleLogin: z.boolean(),
  status: formStatusSchema,
  closesAt: z.number().nullable(),
  fields: z.array(formFieldSchema),
  submissionCount: z.number(),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type FormDetail = z.infer<typeof formDetailSchema>;
