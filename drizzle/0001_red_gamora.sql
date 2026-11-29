CREATE TABLE `subscription_accounts` (
	`owner` text PRIMARY KEY NOT NULL,
	`subscription_id` text NOT NULL,
	`revision` integer NOT NULL,
	`paid_through` text NOT NULL,
	`cancel_at_period_end` integer NOT NULL,
	`billing_hold` integer DEFAULT 0 NOT NULL,
	`content_deleted` integer DEFAULT 0 NOT NULL,
	`deletion_claim` text,
	`updated_at` text NOT NULL
);
