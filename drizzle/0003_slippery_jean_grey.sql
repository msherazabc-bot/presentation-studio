CREATE TABLE `stripe_customers` (
	`owner` text PRIMARY KEY NOT NULL,
	`customer_id` text,
	`customer_token` text NOT NULL,
	`checkout_token` text NOT NULL,
	`checkout_session` text,
	`price_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`checkout_started_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `stripe_customers_customer_id_unique` ON `stripe_customers` (`customer_id`);