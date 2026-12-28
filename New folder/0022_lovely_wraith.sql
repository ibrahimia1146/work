CREATE TABLE `employeeBranches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`employeeId` int NOT NULL,
	`branchId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `employeeBranches_id` PRIMARY KEY(`id`),
	CONSTRAINT `employee_branch_unique` UNIQUE(`employeeId`,`branchId`)
);
--> statement-breakpoint
ALTER TABLE `employees` MODIFY COLUMN `status` enum('active','inactive','disabled','suspended','locked') NOT NULL DEFAULT 'active';--> statement-breakpoint
ALTER TABLE `employees` ADD `mustChangePassword` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `employees` ADD `failedLoginAttempts` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `employees` ADD `lockedUntil` timestamp;--> statement-breakpoint
ALTER TABLE `employees` ADD `passwordChangedAt` timestamp;--> statement-breakpoint
ALTER TABLE `employees` ADD `lastLoginAt` timestamp;--> statement-breakpoint
ALTER TABLE `employees` ADD `sessionVersion` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_email_unique` UNIQUE(`email`);--> statement-breakpoint
ALTER TABLE `employeeBranches` ADD CONSTRAINT `employeeBranches_employeeId_employees_id_fk` FOREIGN KEY (`employeeId`) REFERENCES `employees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `employeeBranches` ADD CONSTRAINT `employeeBranches_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE cascade ON UPDATE no action;