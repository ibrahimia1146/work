CREATE TABLE `attendanceDevices` (
	`id` int AUTO_INCREMENT NOT NULL,
	`branchId` int,
	`name` varchar(180) NOT NULL,
	`deviceKey` varchar(180) NOT NULL,
	`deviceType` enum('camera','usb','tablet','other') NOT NULL DEFAULT 'camera',
	`status` enum('active','disabled','maintenance') NOT NULL DEFAULT 'active',
	`lastSeenAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `attendanceDevices_id` PRIMARY KEY(`id`),
	CONSTRAINT `attendanceDevices_deviceKey_unique` UNIQUE(`deviceKey`)
);
--> statement-breakpoint
ALTER TABLE `attendanceDevices` ADD CONSTRAINT `attendanceDevices_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE no action ON UPDATE no action;