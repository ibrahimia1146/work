CREATE TABLE `platformFeatureDependencies` (
	`id` int AUTO_INCREMENT NOT NULL,
	`featureId` int NOT NULL,
	`requiresFeatureId` int NOT NULL,
	`createdBy` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `platformFeatureDependencies_id` PRIMARY KEY(`id`),
	CONSTRAINT `platform_feature_dependency_unique` UNIQUE(`featureId`,`requiresFeatureId`)
);
--> statement-breakpoint
ALTER TABLE `platformFeatureAccess` ADD `enabled` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `platformFeatureAccess` ADD `startsAt` timestamp;--> statement-breakpoint
ALTER TABLE `platformFeatureAccess` ADD `expiresAt` timestamp;--> statement-breakpoint
ALTER TABLE `platformFeatures` ADD `category` varchar(60) DEFAULT 'system' NOT NULL;--> statement-breakpoint
ALTER TABLE `platformFeatures` ADD `startsAt` timestamp;--> statement-breakpoint
ALTER TABLE `platformFeatures` ADD `expiresAt` timestamp;--> statement-breakpoint
ALTER TABLE `platformFeatureDependencies` ADD CONSTRAINT `platformFeatureDependencies_featureId_platformFeatures_id_fk` FOREIGN KEY (`featureId`) REFERENCES `platformFeatures`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `platformFeatureDependencies` ADD CONSTRAINT `pfd_requires_feature_fk` FOREIGN KEY (`requiresFeatureId`) REFERENCES `platformFeatures`(`id`) ON DELETE cascade ON UPDATE no action;