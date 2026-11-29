CREATE TABLE `billing_receipts` (
	`event_key` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`subscription_id` text NOT NULL,
	`revision` integer NOT NULL,
	`applied_at` text NOT NULL
);
--> statement-breakpoint
ALTER TABLE `subscription_accounts` ADD `last_billing_event` text;