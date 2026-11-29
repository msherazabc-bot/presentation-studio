CREATE TABLE `free_ai_approvals` (
	`owner` text PRIMARY KEY NOT NULL,
	`approved` integer NOT NULL,
	`revision` integer NOT NULL,
	`updated_by` text NOT NULL,
	`updated_at` text NOT NULL
);
