CREATE TABLE `platformFeatureAccess` (
	`id` int AUTO_INCREMENT NOT NULL,
	`featureId` int NOT NULL,
	`subjectType` enum('user','employee','organization') NOT NULL,
	`subjectId` varchar(120) NOT NULL,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `platformFeatureAccess_id` PRIMARY KEY(`id`),
	CONSTRAINT `platform_feature_access_unique` UNIQUE(`featureId`,`subjectType`,`subjectId`)
);
--> statement-breakpoint
CREATE TABLE `platformFeatures` (
	`id` int AUTO_INCREMENT NOT NULL,
	`featureKey` varchar(120) NOT NULL,
	`name` varchar(180) NOT NULL,
	`description` text,
	`visibility` enum('platform_owner','super_admin','general_admin','selected_employees','selected_organizations','everyone_permissions') NOT NULL DEFAULT 'platform_owner',
	`enabled` boolean NOT NULL DEFAULT false,
	`archived` boolean NOT NULL DEFAULT false,
	`createdBy` int NOT NULL,
	`updatedBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `platformFeatures_id` PRIMARY KEY(`id`),
	CONSTRAINT `platformFeatures_featureKey_unique` UNIQUE(`featureKey`)
);
--> statement-breakpoint
ALTER TABLE `users` MODIFY COLUMN `role` enum('user','admin','platform_owner') NOT NULL DEFAULT 'user';--> statement-breakpoint
ALTER TABLE `platformFeatureAccess` ADD CONSTRAINT `platformFeatureAccess_featureId_platformFeatures_id_fk` FOREIGN KEY (`featureId`) REFERENCES `platformFeatures`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `platform_feature_visibility_idx` ON `platformFeatures` (`visibility`,`enabled`,`archived`);