CREATE TABLE `platformModules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`moduleKey` varchar(120) NOT NULL,
	`name` varchar(180) NOT NULL,
	`description` text,
	`enabled` boolean NOT NULL DEFAULT false,
	`archived` boolean NOT NULL DEFAULT false,
	`createdBy` int NOT NULL,
	`updatedBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `platformModules_id` PRIMARY KEY(`id`),
	CONSTRAINT `platformModules_moduleKey_unique` UNIQUE(`moduleKey`)
);
