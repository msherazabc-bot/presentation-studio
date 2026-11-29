CREATE TABLE `credit_grants` (
	`grant_id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`credits` integer NOT NULL,
	`starts_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `credit_grants_owner` ON `credit_grants` (`owner`);--> statement-breakpoint
CREATE TABLE `credit_reservations` (
	`owner` text NOT NULL,
	`request_id` text NOT NULL,
	`grant_id` text NOT NULL,
	`operation` text NOT NULL,
	`quote_version` text NOT NULL,
	`credits` integer NOT NULL,
	`status` text NOT NULL,
	`created_at` integer NOT NULL,
	`settled_at` integer,
	PRIMARY KEY(`owner`, `request_id`)
);
--> statement-breakpoint
CREATE INDEX `credit_reservations_grant_status` ON `credit_reservations` (`grant_id`,`status`);--> statement-breakpoint
CREATE INDEX `credit_reservations_owner_status` ON `credit_reservations` (`owner`,`status`);