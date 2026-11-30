CREATE TABLE `alert_dispatches` (
	`key` text PRIMARY KEY NOT NULL,
	`severity` text NOT NULL,
	`dispatched_at` integer NOT NULL
);
