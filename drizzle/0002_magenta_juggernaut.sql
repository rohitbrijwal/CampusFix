CREATE TABLE `chat_links` (
	`owner` text PRIMARY KEY NOT NULL,
	`code` text,
	`sender` text,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `chat_links_code_unique` ON `chat_links` (`code`);--> statement-breakpoint
CREATE UNIQUE INDEX `chat_links_sender_unique` ON `chat_links` (`sender`);