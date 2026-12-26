CREATE TABLE `abuse_reports` (
	`id` text PRIMARY KEY NOT NULL,
	`form_id` text NOT NULL,
	`reporter_ip_hash` text,
	`reason` text NOT NULL,
	`details` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`created_at` integer NOT NULL,
	`reviewed_at` integer,
	FOREIGN KEY (`form_id`) REFERENCES `forms`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_abuse_reports_form_created` ON `abuse_reports` (`form_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_abuse_reports_form_ip_created` ON `abuse_reports` (`form_id`,`reporter_ip_hash`,`created_at`);