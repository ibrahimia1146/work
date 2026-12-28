CREATE TABLE `attendanceNotifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`type` enum('attendance','absence','late','schedule_change','room_change','branch_change','cancellation') NOT NULL,
	`studentId` varchar(50),
	`lessonId` int,
	`message` varchar(500) NOT NULL,
	`status` enum('pending','sent','failed') NOT NULL DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `attendanceNotifications_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `attendanceSessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`lessonId` int NOT NULL,
	`startedBy` int NOT NULL,
	`startedAt` timestamp NOT NULL DEFAULT (now()),
	`endedAt` timestamp,
	`status` enum('open','closed') NOT NULL DEFAULT 'open',
	`location` varchar(255),
	`deviceInfo` text,
	`finalTotal` int,
	`finalPresent` int,
	`finalLate` int,
	`finalAbsent` int,
	`finalExcused` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `attendanceSessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `centerEntries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`studentId` varchar(50) NOT NULL,
	`branchId` int NOT NULL,
	`checkInTime` timestamp NOT NULL DEFAULT (now()),
	`checkOutTime` timestamp,
	`scannedBy` int NOT NULL,
	`method` enum('camera','usb','manual') NOT NULL DEFAULT 'manual',
	`date` date NOT NULL,
	`deviceInfo` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `centerEntries_id` PRIMARY KEY(`id`),
	CONSTRAINT `center_entry_student_branch_date_unique` UNIQUE(`studentId`,`branchId`,`date`)
);
--> statement-breakpoint
CREATE TABLE `qrScanLogs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`studentId` varchar(50),
	`scannedBy` int NOT NULL,
	`sessionId` int,
	`branchId` int,
	`roomId` int,
	`scanType` enum('attendance','center_check_in','center_check_out','lookup') NOT NULL,
	`result` enum('success','rejected','duplicate') NOT NULL,
	`failureReason` varchar(180),
	`timestamp` timestamp NOT NULL DEFAULT (now()),
	`deviceInfo` text,
	CONSTRAINT `qrScanLogs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `studentQrTokens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`studentId` varchar(50) NOT NULL,
	`tokenHash` varchar(128) NOT NULL,
	`tokenLast4` varchar(8) NOT NULL,
	`status` enum('active','revoked','inactive') NOT NULL DEFAULT 'active',
	`issuedAt` timestamp NOT NULL DEFAULT (now()),
	`expiresAt` timestamp,
	`revokedAt` timestamp,
	`regeneratedFrom` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `studentQrTokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `studentQrTokens_tokenHash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
ALTER TABLE `attendance` MODIFY COLUMN `status` enum('present','absent','late','excused') NOT NULL DEFAULT 'present';--> statement-breakpoint
ALTER TABLE `attendanceSessions` ADD CONSTRAINT `attendanceSessions_lessonId_lessons_id_fk` FOREIGN KEY (`lessonId`) REFERENCES `lessons`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `centerEntries` ADD CONSTRAINT `centerEntries_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `attendance_notification_created_idx` ON `attendanceNotifications` (`createdAt`,`status`);--> statement-breakpoint
CREATE INDEX `attendance_session_lesson_status_idx` ON `attendanceSessions` (`lessonId`,`status`);--> statement-breakpoint
CREATE INDEX `attendance_session_started_idx` ON `attendanceSessions` (`startedAt`);--> statement-breakpoint
CREATE INDEX `center_entry_branch_date_idx` ON `centerEntries` (`branchId`,`date`);--> statement-breakpoint
CREATE INDEX `qr_scan_timestamp_idx` ON `qrScanLogs` (`timestamp`);--> statement-breakpoint
CREATE INDEX `qr_scan_student_idx` ON `qrScanLogs` (`studentId`);--> statement-breakpoint
CREATE INDEX `student_qr_student_status_idx` ON `studentQrTokens` (`studentId`,`status`);