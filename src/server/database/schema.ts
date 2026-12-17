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
      ],
    }).notNull(),
    label: text("label").notNull(),
    description: text("description").notNull().default(""),
    placeholder: text("placeholder").notNull().default(""),
    optionsJson: text("options_json").notNull().default("{}"),
    validationJson: text("validation_json").notNull().default("{}"),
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

export type UserRow = typeof users.$inferSelect;
export type SessionRow = typeof sessions.$inferSelect;
export type FormRow = typeof forms.$inferSelect;
export type FieldRow = typeof fields.$inferSelect;
export type SubmissionRow = typeof submissions.$inferSelect;
