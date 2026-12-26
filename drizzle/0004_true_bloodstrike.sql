ALTER TABLE `submissions` ADD `is_read` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `submissions` ADD `is_starred` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `submissions` ADD `is_done` integer DEFAULT 0 NOT NULL;