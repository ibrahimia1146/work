ALTER TABLE `lessons` ADD `dayOfWeek` int;--> statement-breakpoint
CREATE INDEX `lesson_weekday_idx` ON `lessons` (`dayOfWeek`,`status`);