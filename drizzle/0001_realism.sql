ALTER TABLE `jobs` ADD `rate_override_cents` integer;--> statement-breakpoint
ALTER TABLE `jobs` ADD `flat_fee_cents` integer;--> statement-breakpoint
ALTER TABLE `jobs` ADD `unpaid_break_min` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `jobs` ADD `overrun_told_at` text;--> statement-breakpoint
ALTER TABLE `jobs` ADD `portal_entered_on` text;