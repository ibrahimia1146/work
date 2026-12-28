CREATE TABLE `auditLogs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`actorUserId` int,
	`actorName` varchar(255),
	`action` varchar(120) NOT NULL,
	`entityType` varchar(80) NOT NULL,
	`entityId` varchar(120),
	`details` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `auditLogs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `employees` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`username` varchar(120) NOT NULL,
	`phone` varchar(30),
	`passwordHash` text NOT NULL,
	`role` enum('staff','manager','admin') NOT NULL DEFAULT 'staff',
	`permissions` text NOT NULL,
	`status` enum('active','disabled','suspended') NOT NULL DEFAULT 'active',
	`createdBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `employees_id` PRIMARY KEY(`id`),
	CONSTRAINT `employees_userId_unique` UNIQUE(`userId`),
	CONSTRAINT `employees_username_unique` UNIQUE(`username`)
);
--> statement-breakpoint
ALTER TABLE `students` MODIFY COLUMN `grade` varchar(100);--> statement-breakpoint
ALTER TABLE `students` ADD `educationalStage` varchar(50);--> statement-breakpoint
ALTER TABLE `students` ADD `educationSystem` varchar(100);--> statement-breakpoint
ALTER TABLE `students` ADD `academicTrack` varchar(100);--> statement-breakpoint
ALTER TABLE `students` ADD `idScanData` text;--> statement-breakpoint
ALTER TABLE `students` ADD `registrationStatus` enum('active','inactive') DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD `accountStatus` enum('active','disabled','suspended') DEFAULT 'active' NOT NULL;