ALTER TABLE `lessons` ADD `branchId` int;--> statement-breakpoint
ALTER TABLE `lessons` ADD CONSTRAINT `lessons_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `lesson_branch_date_idx` ON `lessons` (`branchId`,`lessonDate`);