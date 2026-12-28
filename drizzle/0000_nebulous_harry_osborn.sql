CREATE TABLE `reports` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`title` text NOT NULL,
	`place` text NOT NULL,
	`area` text NOT NULL,
	`category` text NOT NULL,
	`priority` text NOT NULL,
	`details` text NOT NULL,
	`team` text NOT NULL,
	`status` text NOT NULL,
	`photo` text,
	`history` text NOT NULL,
	`created` integer NOT NULL,
	`updated` integer NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `report_owner` ON `reports` (`owner`,`updated`);--> statement-breakpoint
CREATE INDEX `by_updated` ON `reports` (`updated`);