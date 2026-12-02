CREATE TABLE `agencies` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`color` text NOT NULL,
	`billing_email` text,
	`billing_address` text,
	`contact_name` text,
	`contact_phone` text,
	`is_portal` integer DEFAULT false NOT NULL,
	`archived_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	`is_sample` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ceu_entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`provider` text,
	`date` text NOT NULL,
	`ceus_tenths` integer NOT NULL,
	`category` text NOT NULL,
	`note` text,
	`is_sample` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `expenses` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`job_id` integer NOT NULL,
	`kind` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`reimbursable` integer DEFAULT false NOT NULL,
	`note` text,
	FOREIGN KEY (`job_id`) REFERENCES `jobs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `expenses_job` ON `expenses` (`job_id`);--> statement-breakpoint
CREATE TABLE `holidays` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`date` text NOT NULL,
	`name` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `holidays_date` ON `holidays` (`date`);--> statement-breakpoint
CREATE TABLE `invoice_lines` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`invoice_id` integer NOT NULL,
	`job_id` integer,
	`group` text NOT NULL,
	`description` text,
	`minutes` integer,
	`rate_cents` integer,
	`miles_tenths` integer,
	`expense_kind` text,
	`amount_cents` integer NOT NULL,
	`tags` text DEFAULT '[]' NOT NULL,
	`note` text,
	`sort` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`job_id`) REFERENCES `jobs`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `invoice_lines_invoice` ON `invoice_lines` (`invoice_id`);--> statement-breakpoint
CREATE TABLE `invoices` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`agency_id` integer NOT NULL,
	`kind` text NOT NULL,
	`period_start` text NOT NULL,
	`period_end` text NOT NULL,
	`number` text,
	`revision` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`issued_on` text,
	`due_on` text,
	`submitted_on` text,
	`portal_ref` text,
	`total_cents` integer DEFAULT 0 NOT NULL,
	`note` text,
	`explanation` text,
	`include_explanation` integer DEFAULT true NOT NULL,
	`closed_short_cents` integer,
	`pdf_path` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	`is_sample` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`agency_id`) REFERENCES `agencies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `invoices_agency_period` ON `invoices` (`agency_id`,`period_start`);--> statement-breakpoint
CREATE TABLE `jobs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`agency_id` integer,
	`w2_id` integer,
	`job_no` text,
	`type` text NOT NULL,
	`booked_start` text NOT NULL,
	`booked_end` text NOT NULL,
	`offered_at` text,
	`location` text,
	`note` text,
	`team` integer DEFAULT false NOT NULL,
	`status` text DEFAULT 'upcoming' NOT NULL,
	`actual_start` text,
	`actual_end` text,
	`cancel_notice_at` text,
	`miles_tenths` integer DEFAULT 0 NOT NULL,
	`travel_min` integer DEFAULT 0 NOT NULL,
	`surcharge_overrides` text DEFAULT '{}' NOT NULL,
	`rule_snapshot` text,
	`billing` text,
	`wage_cents` integer,
	`total_cents` integer DEFAULT 0 NOT NULL,
	`invoice_id` integer,
	`closed_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	`is_sample` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`agency_id`) REFERENCES `agencies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`w2_id`) REFERENCES `w2_sources`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `jobs_booked_start` ON `jobs` (`booked_start`);--> statement-breakpoint
CREATE INDEX `jobs_agency` ON `jobs` (`agency_id`);--> statement-breakpoint
CREATE INDEX `jobs_w2` ON `jobs` (`w2_id`);--> statement-breakpoint
CREATE INDEX `jobs_invoice` ON `jobs` (`invoice_id`);--> statement-breakpoint
CREATE TABLE `payments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`invoice_id` integer NOT NULL,
	`received_on` text NOT NULL,
	`amount_cents` integer NOT NULL,
	`method` text NOT NULL,
	`reference` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	FOREIGN KEY (`invoice_id`) REFERENCES `invoices`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `payments_invoice` ON `payments` (`invoice_id`);--> statement-breakpoint
CREATE INDEX `payments_received` ON `payments` (`received_on`);--> statement-breakpoint
CREATE TABLE `rate_profiles` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`agency_id` integer NOT NULL,
	`rules` text NOT NULL,
	`updated_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	FOREIGN KEY (`agency_id`) REFERENCES `agencies`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rate_profiles_agency` ON `rate_profiles` (`agency_id`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `w2_sources` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`color` text NOT NULL,
	`wage_cents` integer NOT NULL,
	`note` text,
	`archived_at` text,
	`created_at` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')) NOT NULL,
	`is_sample` integer DEFAULT false NOT NULL
);
