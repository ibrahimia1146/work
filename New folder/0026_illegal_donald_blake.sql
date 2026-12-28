CREATE TABLE `subscriptionSelections` (
	`id` int AUTO_INCREMENT NOT NULL,
	`subscriptionId` int NOT NULL,
	`teacherId` int NOT NULL,
	`courseId` int NOT NULL,
	`scheduleId` int,
	CONSTRAINT `subscriptionSelections_id` PRIMARY KEY(`id`),
	CONSTRAINT `subscription_teacher_course_unique` UNIQUE(`subscriptionId`,`teacherId`,`courseId`)
);
--> statement-breakpoint
ALTER TABLE `subscriptionSelections` ADD CONSTRAINT `subscriptionSelections_subscriptionId_studentSubscriptions_id_fk` FOREIGN KEY (`subscriptionId`) REFERENCES `studentSubscriptions`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `subscriptionSelections` ADD CONSTRAINT `subscriptionSelections_teacherId_teachers_id_fk` FOREIGN KEY (`teacherId`) REFERENCES `teachers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `subscriptionSelections` ADD CONSTRAINT `subscriptionSelections_courseId_courses_id_fk` FOREIGN KEY (`courseId`) REFERENCES `courses`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `subscriptionSelections` ADD CONSTRAINT `subscriptionSelections_scheduleId_teacherSchedules_id_fk` FOREIGN KEY (`scheduleId`) REFERENCES `teacherSchedules`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `subscription_selection_subscription_idx` ON `subscriptionSelections` (`subscriptionId`);