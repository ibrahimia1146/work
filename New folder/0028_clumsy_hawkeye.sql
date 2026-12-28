CREATE TABLE `activeSessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employeeId` int NOT NULL,
	`sessionTokenHash` varchar(128) NOT NULL,
	`ipAddress` varchar(80),
	`userAgent` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`lastSeenAt` timestamp NOT NULL DEFAULT (now()),
	`expiresAt` timestamp NOT NULL,
	`revokedAt` timestamp,
	CONSTRAINT `activeSessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `activeSessions_sessionTokenHash_unique` UNIQUE(`sessionTokenHash`)
);
--> statement-breakpoint
CREATE TABLE `loginHistory` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employeeId` int NOT NULL,
	`status` enum('success','failed','logout','revoked') NOT NULL,
	`ipAddress` varchar(80),
	`userAgent` text,
	`reason` varchar(180),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `loginHistory_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `attendance` ADD `checkOutTime` timestamp;--> statement-breakpoint
ALTER TABLE `attendance` ADD `groupName` varchar(120);--> statement-breakpoint
ALTER TABLE `attendance` ADD `roomId` int;--> statement-breakpoint
ALTER TABLE `attendance` ADD `scheduledStartTime` varchar(5);--> statement-breakpoint
ALTER TABLE `attendance` ADD `scheduledEndTime` varchar(5);--> statement-breakpoint
ALTER TABLE `attendance` ADD `subscriptionStatus` enum('active','expiring_soon','expired');--> statement-breakpoint
ALTER TABLE `activeSessions` ADD CONSTRAINT `activeSessions_employeeId_employees_id_fk` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `loginHistory` ADD CONSTRAINT `loginHistory_employeeId_employees_id_fk` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `active_sessions_employee_idx` ON `activeSessions` (`employeeId`,`revokedAt`,`expiresAt`);--> statement-breakpoint
CREATE INDEX `login_history_employee_idx` ON `loginHistory` (`employeeId`,`createdAt`);--> statement-breakpoint
ALTER TABLE `attendance` ADD CONSTRAINT `attendance_roomId_rooms_id_fk` FOREIGN KEY (`roomId`) REFERENCES `rooms`(`id`) ON DELETE set null ON UPDATE no action;