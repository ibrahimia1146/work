CREATE TABLE `courses` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(150) NOT NULL,
	`code` varchar(80),
	`active` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `courses_id` PRIMARY KEY(`id`),
	CONSTRAINT `courses_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `featureFlags` (
	`id` int AUTO_INCREMENT NOT NULL,
	`featureKey` varchar(120) NOT NULL,
	`enabled` boolean NOT NULL DEFAULT true,
	`updatedBy` int,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `featureFlags_id` PRIMARY KEY(`id`),
	CONSTRAINT `featureFlags_featureKey_unique` UNIQUE(`featureKey`)
);
--> statement-breakpoint
CREATE TABLE `lessonStudents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`lessonId` int NOT NULL,
	`studentId` varchar(50) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `lessonStudents_id` PRIMARY KEY(`id`),
	CONSTRAINT `lesson_student_unique` UNIQUE(`lessonId`,`studentId`)
);
--> statement-breakpoint
CREATE TABLE `lessons` (
	`id` int AUTO_INCREMENT NOT NULL,
	`teacherId` int NOT NULL,
	`courseId` int NOT NULL,
	`lessonDate` date NOT NULL,
	`startTime` varchar(5) NOT NULL,
	`endTime` varchar(5) NOT NULL,
	`priceSnapshot` decimal(10,2) NOT NULL,
	`educationalStage` varchar(50) NOT NULL,
	`grade` varchar(100) NOT NULL,
	`educationSystem` varchar(100),
	`academicTrack` varchar(100),
	`section` varchar(100),
	`status` enum('scheduled','in_progress','completed','cancelled') NOT NULL DEFAULT 'scheduled',
	`cancellationReason` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lessons_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `offlineSyncQueue` (
	`id` int AUTO_INCREMENT NOT NULL,
	`idempotencyKey` varchar(180) NOT NULL,
	`payload` text NOT NULL,
	`status` enum('pending','synced','failed') NOT NULL DEFAULT 'pending',
	`attempts` int NOT NULL DEFAULT 0,
	`lastError` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `offlineSyncQueue_id` PRIMARY KEY(`id`),
	CONSTRAINT `offlineSyncQueue_idempotencyKey_unique` UNIQUE(`idempotencyKey`)
);
--> statement-breakpoint
CREATE TABLE `teacherAssignments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`teacherId` int NOT NULL,
	`courseId` int NOT NULL,
	`educationalStage` varchar(50) NOT NULL,
	`grade` varchar(100) NOT NULL,
	`educationSystem` varchar(100),
	`academicTrack` varchar(100),
	`section` varchar(100),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `teacherAssignments_id` PRIMARY KEY(`id`),
	CONSTRAINT `teacher_assignment_unique` UNIQUE(`teacherId`,`courseId`,`grade`,`section`)
);
--> statement-breakpoint
CREATE TABLE `teacherQuotas` (
	`id` int AUTO_INCREMENT NOT NULL,
	`teacherId` int NOT NULL,
	`month` varchar(7) NOT NULL,
	`monthlyLimit` int NOT NULL DEFAULT 0,
	`extraLessons` int NOT NULL DEFAULT 0,
	`usedLessons` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `teacherQuotas_id` PRIMARY KEY(`id`),
	CONSTRAINT `teacher_quota_month_unique` UNIQUE(`teacherId`,`month`)
);
--> statement-breakpoint
CREATE TABLE `teacherSchedules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`teacherId` int NOT NULL,
	`dayOfWeek` int NOT NULL,
	`startTime` varchar(5) NOT NULL,
	`endTime` varchar(5) NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `teacherSchedules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `teachers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`fullName` varchar(255) NOT NULL,
	`phone` varchar(20),
	`email` varchar(255),
	`username` varchar(120),
	`profilePhoto` text,
	`accountStatus` enum('active','disabled','suspended') NOT NULL DEFAULT 'active',
	`defaultLessonPrice` decimal(10,2) NOT NULL DEFAULT '0',
	`monthlyLessonLimit` int NOT NULL DEFAULT 0,
	`extraLessons` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `teachers_id` PRIMARY KEY(`id`),
	CONSTRAINT `teachers_username_unique` UNIQUE(`username`)
);
--> statement-breakpoint
ALTER TABLE `attendance` DROP INDEX `attendance_student_date_unique`;--> statement-breakpoint
ALTER TABLE `attendance` ADD `attendanceKey` varchar(180) NOT NULL;--> statement-breakpoint
ALTER TABLE `attendance` ADD `lessonId` int;--> statement-breakpoint
ALTER TABLE `attendance` ADD `teacherId` int;--> statement-breakpoint
ALTER TABLE `attendance` ADD `courseId` int;--> statement-breakpoint
ALTER TABLE `attendance` ADD `lateMinutes` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `attendance` ADD CONSTRAINT `attendance_key_unique` UNIQUE(`attendanceKey`);--> statement-breakpoint
ALTER TABLE `lessonStudents` ADD CONSTRAINT `lessonStudents_lessonId_lessons_id_fk` FOREIGN KEY (`lessonId`) REFERENCES `lessons`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lessons` ADD CONSTRAINT `lessons_teacherId_teachers_id_fk` FOREIGN KEY (`teacherId`) REFERENCES `teachers`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `lessons` ADD CONSTRAINT `lessons_courseId_courses_id_fk` FOREIGN KEY (`courseId`) REFERENCES `courses`(`id`) ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacherAssignments` ADD CONSTRAINT `teacherAssignments_teacherId_teachers_id_fk` FOREIGN KEY (`teacherId`) REFERENCES `teachers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacherAssignments` ADD CONSTRAINT `teacherAssignments_courseId_courses_id_fk` FOREIGN KEY (`courseId`) REFERENCES `courses`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacherQuotas` ADD CONSTRAINT `teacherQuotas_teacherId_teachers_id_fk` FOREIGN KEY (`teacherId`) REFERENCES `teachers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `teacherSchedules` ADD CONSTRAINT `teacherSchedules_teacherId_teachers_id_fk` FOREIGN KEY (`teacherId`) REFERENCES `teachers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `student_lesson_idx` ON `lessonStudents` (`studentId`);--> statement-breakpoint
CREATE INDEX `lesson_date_idx` ON `lessons` (`lessonDate`,`status`);--> statement-breakpoint
CREATE INDEX `lesson_teacher_date_idx` ON `lessons` (`teacherId`,`lessonDate`);--> statement-breakpoint
CREATE INDEX `teacher_schedule_idx` ON `teacherSchedules` (`teacherId`,`dayOfWeek`);--> statement-breakpoint
CREATE INDEX `attendance_date_idx` ON `attendance` (`date`);