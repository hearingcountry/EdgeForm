import { z } from "zod";

/**
 * Automation contracts shared by the server modules (integrations) and the
 * builder UI. Stored on the `forms` row as dedicated JSON columns so the
 * settings blob stays focused on respondent-facing behaviour.
 */

export const webhookEventSchema = z.enum([
  "submission.created",
  "funnel.completed",
]);
export type WebhookEvent = z.infer<typeof webhookEventSchema>;

export const webhookConfigSchema = z.object({
  enabled: z.boolean().default(false),
  url: z
    .string()
    .trim()
    .max(2048)
    .refine(
      (val) => {
        if (!val) return true;
        try {
          const parsed = new URL(val);
          return parsed.protocol === "https:" || parsed.protocol === "http:";
        } catch {
          return false;
        }
      },
      { message: "Webhook URL must start with https:// or http://" }
    )
    .default(""),
  events: z.array(webhookEventSchema).max(10).default(["submission.created"]),
  /** Optional shared secret used to sign the payload with an HMAC header. */
  secret: z.string().trim().max(200).default(""),
  timeoutMs: z.number().int().min(1000).max(30_000).default(8000),
});
export type WebhookConfig = z.infer<typeof webhookConfigSchema>;

export const emailProviderSchema = z.enum(["resend", "mailto", "webhook"]);
export type EmailProvider = z.infer<typeof emailProviderSchema>;

export const emailConfigSchema = z.object({
  enabled: z.boolean().default(false),
  recipientEmail: z.string().trim().max(200).default(""),
  subject: z.string().trim().max(200).default("New response for {formTitle}"),
  body: z.string().trim().max(4000).default(""),
  includeAnswers: z.boolean().default(true),
  provider: emailProviderSchema.default("resend"),
  /**
   * Optional target URL used when `provider` is "webhook": the same notification
   * payload is POSTed there. Ignored for the "resend" and "mailto" providers.
   */
  url: z
    .string()
    .trim()
    .max(2048)
    .refine(
      (val) => {
        if (!val) return true;
        try {
          const parsed = new URL(val);
          return parsed.protocol === "https:" || parsed.protocol === "http:";
        } catch {
          return false;
        }
      },
      { message: "Webhook URL must start with https:// or http://" }
    )
    .optional(),
});
export type EmailConfig = z.infer<typeof emailConfigSchema>;

export const aiProviderSchema = z.enum(["auto", "workers-ai", "openai", "off"]);
export type AiProvider = z.infer<typeof aiProviderSchema>;

export const aiConfigSchema = z.object({
  enabled: z.boolean().default(false),
  provider: aiProviderSchema.default("auto"),
  model: z.string().trim().max(120).default(""),
  summarizeAnswers: z.boolean().default(true),
  generateForms: z.boolean().default(true),
});
export type AiConfig = z.infer<typeof aiConfigSchema>;

export const DEFAULT_WEBHOOK_CONFIG: WebhookConfig = webhookConfigSchema.parse({});
export const DEFAULT_EMAIL_CONFIG: EmailConfig = emailConfigSchema.parse({});
export const DEFAULT_AI_CONFIG: AiConfig = aiConfigSchema.parse({});
