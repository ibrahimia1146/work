CREATE TABLE `rooms` (
	`id` int AUTO_INCREMENT NOT NULL,
	`branchId` int NOT NULL,
	`name` varchar(180) NOT NULL,
	`roomNumber` varchar(80),
	`capacity` int NOT NULL DEFAULT 1,
	`status` enum('available','inactive') NOT NULL DEFAULT 'available',
	`description` text,
	`equipment` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `rooms_id` PRIMARY KEY(`id`),
	CONSTRAINT `branch_room_name_unique` UNIQUE(`branchId`,`name`)
);
--> statement-breakpoint
ALTER TABLE `rooms` ADD CONSTRAINT `rooms_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `room_branch_status_idx` ON `rooms` (`branchId`,`status`);