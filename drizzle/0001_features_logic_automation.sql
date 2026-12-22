CREATE TABLE `file_uploads` (
	`id` text PRIMARY KEY NOT NULL,
	`form_id` text NOT NULL,
	`submission_id` text,
	`field_id` text NOT NULL,
	`file_name` text NOT NULL,
	`content_type` text DEFAULT '' NOT NULL,
	`size_bytes` integer DEFAULT 0 NOT NULL,
	`storage_key` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`form_id`) REFERENCES `forms`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`submission_id`) REFERENCES `submissions`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_file_uploads_form` ON `file_uploads` (`form_id`);--> statement-breakpoint
CREATE INDEX `idx_file_uploads_submission` ON `file_uploads` (`submission_id`);--> statement-breakpoint
CREATE TABLE `funnel_events` (
	`id` text PRIMARY KEY NOT NULL,
	`form_id` text NOT NULL,
	`session_key` text NOT NULL,
	`event` text NOT NULL,
	`field_id` text,
	`ip_hash` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`form_id`) REFERENCES `forms`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_funnel_events_form_created` ON `funnel_events` (`form_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_funnel_events_form_event` ON `funnel_events` (`form_id`,`event`);--> statement-breakpoint
ALTER TABLE `fields` ADD `logic_json` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `fields` ADD `pipe_from` text;--> statement-breakpoint
ALTER TABLE `forms` ADD `webhook_json` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `forms` ADD `email_json` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `forms` ADD `ai_json` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `forms` ADD `ai_summary` text;--> statement-breakpoint
ALTER TABLE `forms` ADD `ai_summary_generated_at` integer;