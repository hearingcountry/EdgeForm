import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    googleSub: text("google_sub").unique(),
    email: text("email").notNull().unique(),
    name: text("name").notNull(),
    avatarUrl: text("avatar_url"),
    role: text("role", { enum: ["admin", "respondent"] })
      .notNull()
      .default("respondent"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [index("idx_users_role").on(table.role)]
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(), // SHA-256 hash of raw cookie token
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    index("idx_sessions_user_id").on(table.userId),
    index("idx_sessions_expires_at").on(table.expiresAt),
  ]
);

export const forms = sqliteTable(
  "forms",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    layoutMode: text("layout_mode", { enum: ["conversational", "classic"] })
      .notNull()
      .default("conversational"),
    themeJson: text("theme_json").notNull(),
    settingsJson: text("settings_json").notNull(),
    requireGoogleLogin: integer("require_google_login").notNull().default(0),
    status: text("status", { enum: ["draft", "published", "closed"] })
      .notNull()
      .default("draft"),
    closesAt: integer("closes_at"),
    /** Automation: outbound webhook configuration (JSON). */
    webhookJson: text("webhook_json").notNull().default("{}"),
    /** Automation: email notification configuration (JSON). */
    emailJson: text("email_json").notNull().default("{}"),
    /** Automation: AI configuration (JSON). */
    aiJson: text("ai_json").notNull().default("{}"),
    /** Cached AI summary of the latest response batch. */
    aiSummary: text("ai_summary"),
    aiSummaryGeneratedAt: integer("ai_summary_generated_at"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    index("idx_forms_owner_updated").on(table.ownerId, table.updatedAt),
    index("idx_forms_status").on(table.status),
  ]
);

export const fields = sqliteTable(
  "fields",
  {
    id: text("id").primaryKey(),
    formId: text("form_id")
      .notNull()
      .references(() => forms.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    type: text("type", {
      enum: [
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
      ],
    }).notNull(),
    label: text("label").notNull(),
    description: text("description").notNull().default(""),
    placeholder: text("placeholder").notNull().default(""),
    optionsJson: text("options_json").notNull().default("{}"),
    validationJson: text("validation_json").notNull().default("{}"),
    /** Conditional visibility rule (JSON). */
    logicJson: text("logic_json").notNull().default("{}"),
    /** Id of another question whose answer is piped into this question. */
    pipeFrom: text("pipe_from"),
    isRequired: integer("is_required").notNull().default(0),
    isArchived: integer("is_archived").notNull().default(0),
  },
  (table) => [
    index("idx_fields_form_order").on(
      table.formId,
      table.isArchived,
      table.position
    ),
  ]
);

export const submissions = sqliteTable(
  "submissions",
  {
    id: text("id").primaryKey(),
    formId: text("form_id")
      .notNull()
      .references(() => forms.id, { onDelete: "cascade" }),
    respondentUserId: text("respondent_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    respondentEmail: text("respondent_email"),
    respondentName: text("respondent_name"),
    /**
     * Enforces 1-account-1-submission (`email:<lowercase>`) when require_google_login=1
     * and soft IP deduplication (`ip:<hash>`) when publicLimitMode='ip_hash'.
     * NULL allows unlimited anonymous submissions (SQLite allows multiple NULLs in UNIQUE).
     */
    dedupeKey: text("dedupe_key"),
    ipHash: text("ip_hash"),
    answersJson: text("answers_json").notNull(),
    submittedAt: integer("submitted_at").notNull(),
      isRead: integer("is_read").notNull().default(0),
      isStarred: integer("is_starred").notNull().default(0),
      isDone: integer("is_done").notNull().default(0),
  },
  (table) => [
    uniqueIndex("uq_submissions_form_dedupe").on(table.formId, table.dedupeKey),
    index("idx_submissions_form_submitted").on(table.formId, table.submittedAt),
  ]
);

export const rateLimits = sqliteTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    resetAt: integer("reset_at").notNull(),
  },
  (table) => [index("idx_rate_limits_reset_at").on(table.resetAt)]
);

/**
 * Funnel telemetry: one row per meaningful visitor milestone for a form.
 * Powers the "opened -> started -> completed" funnel and the
 * "where did people drop off" question-level breakdown.
 */
export const funnelEvents = sqliteTable(
  "funnel_events",
  {
    id: text("id").primaryKey(),
    formId: text("form_id")
      .notNull()
      .references(() => forms.id, { onDelete: "cascade" }),
    /** Opaque per-visitor session key (hashed) used to dedupe milestones. */
    sessionKey: text("session_key").notNull(),
    /** opened | started | submitted | abandoned */
    event: text("event", {
      enum: ["opened", "started", "submitted", "abandoned"],
    }).notNull(),
    /** Field id the visitor was on when the milestone happened (if known). */
    fieldId: text("field_id"),
    ipHash: text("ip_hash"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    index("idx_funnel_events_form_created").on(table.formId, table.createdAt),
    index("idx_funnel_events_form_event").on(table.formId, table.event),
  ]
);

/**
 * Uploaded files referenced by a file_upload field answer. Binary payloads are
 * stored in R2 (or a D1 blob fallback) and referenced by `storageKey`.
 */
export const fileUploads = sqliteTable(
  "file_uploads",
  {
    id: text("id").primaryKey(),
    formId: text("form_id")
      .notNull()
      .references(() => forms.id, { onDelete: "cascade" }),
    submissionId: text("submission_id").references(() => submissions.id, {
      onDelete: "set null",
    }),
    fieldId: text("field_id").notNull(),
    fileName: text("file_name").notNull(),
    contentType: text("content_type").notNull().default(""),
    sizeBytes: integer("size_bytes").notNull().default(0),
    storageKey: text("storage_key").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    index("idx_file_uploads_form").on(table.formId),
    index("idx_file_uploads_submission").on(table.submissionId),
  ]
);

/**
 * Delivery log for outbound webhooks and email notifications. One row per
 * attempted delivery so the owner can inspect failures in the Responses page.
 */
export const automationDeliveries = sqliteTable(
  "automation_deliveries",
  {
    id: text("id").primaryKey(),
    formId: text("form_id")
      .notNull()
      .references(() => forms.id, { onDelete: "cascade" }),
    submissionId: text("submission_id").references(() => submissions.id, {
      onDelete: "set null",
    }),
    /** webhook | email */
    channel: text("channel", { enum: ["webhook", "email"] }).notNull(),
    event: text("event").notNull(),
    target: text("target").notNull(),
    status: text("status", { enum: ["pending", "delivered", "failed"] })
      .notNull()
      .default("pending"),
    statusCode: integer("status_code"),
    error: text("error"),
    attempts: integer("attempts").notNull().default(0),
    createdAt: integer("created_at").notNull(),
    deliveredAt: integer("delivered_at"),
  },
  (table) => [
    index("idx_automation_deliveries_form").on(table.formId, table.createdAt),
  ]
);

/**
 * Abuse reports filed through the public form page. `reporter_ip_hash` is the
 * same salted hash used for submissions and drives the per-IP rate limit.
 */
export const abuseReports = sqliteTable(
  "abuse_reports",
  {
    id: text("id").primaryKey(),
    formId: text("form_id")
      .notNull()
      .references(() => forms.id, { onDelete: "cascade" }),
    reporterIpHash: text("reporter_ip_hash"),
    reason: text("reason", {
      enum: ["spam", "scam", "harassment", "illegal", "other"],
    }).notNull(),
    details: text("details").notNull().default(""),
    status: text("status", { enum: ["open", "reviewed", "dismissed"] })
      .notNull()
      .default("open"),
    createdAt: integer("created_at").notNull(),
    reviewedAt: integer("reviewed_at"),
  },
  (table) => [
    index("idx_abuse_reports_form_created").on(table.formId, table.createdAt),
    index("idx_abuse_reports_form_ip_created").on(
      table.formId,
      table.reporterIpHash,
      table.createdAt
    ),
  ]
);

export type UserRow = typeof users.$inferSelect;
export type SessionRow = typeof sessions.$inferSelect;
export type FormRow = typeof forms.$inferSelect;
export type FieldRow = typeof fields.$inferSelect;
export type SubmissionRow = typeof submissions.$inferSelect;
export type FunnelEventRow = typeof funnelEvents.$inferSelect;
export type FileUploadRow = typeof fileUploads.$inferSelect;
export type AutomationDeliveryRow = typeof automationDeliveries.$inferSelect;
export type AbuseReportRow = typeof abuseReports.$inferSelect;
