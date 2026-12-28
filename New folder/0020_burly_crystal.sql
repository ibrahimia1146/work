CREATE TABLE `academicOptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`category` enum('stage','system','grade','track','section') NOT NULL,
	`parentKey` varchar(120),
	`optionKey` varchar(120) NOT NULL,
	`label` varchar(180) NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	`sortOrder` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `academicOptions_id` PRIMARY KEY(`id`),
	CONSTRAINT `academic_option_unique` UNIQUE(`category`,`parentKey`,`optionKey`)
);
--> statement-breakpoint
CREATE TABLE `duplicateRules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`policyKey` varchar(120) NOT NULL,
	`enforceAccountEmailUnique` boolean NOT NULL DEFAULT true,
	`enforceEmployeePhoneUnique` boolean NOT NULL DEFAULT false,
	`enforceTeacherEmailUnique` boolean NOT NULL DEFAULT false,
	`enforceTeacherPhoneUnique` boolean NOT NULL DEFAULT false,
	`updatedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `duplicateRules_id` PRIMARY KEY(`id`),
	CONSTRAINT `duplicateRules_policyKey_unique` UNIQUE(`policyKey`)
);
