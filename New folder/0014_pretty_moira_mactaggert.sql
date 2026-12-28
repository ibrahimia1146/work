ALTER TABLE `lessons` ADD `roomId` int;--> statement-breakpoint
ALTER TABLE `lessons` ADD CONSTRAINT `lessons_roomId_rooms_id_fk` FOREIGN KEY (`roomId`) REFERENCES `rooms`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `lesson_room_date_idx` ON `lessons` (`roomId`,`lessonDate`);