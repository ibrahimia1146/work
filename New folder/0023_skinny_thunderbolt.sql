CREATE TABLE `offerTeacherTiers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`offerId` int NOT NULL,
	`minTeachers` int NOT NULL,
	`maxTeachers` int,
	`discountType` enum('percentage','fixed') NOT NULL,
	`value` decimal(10,2) NOT NULL,
	CONSTRAINT `offerTeacherTiers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `offerUsage` (
	`id` int AUTO_INCREMENT NOT NULL,
	`offerId` int NOT NULL,
	`studentId` varchar(50) NOT NULL,
	`subscriptionId` int,
	`usageKey` varchar(180) NOT NULL,
	`usedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `offerUsage_id` PRIMARY KEY(`id`),
	CONSTRAINT `offerUsage_usageKey_unique` UNIQUE(`usageKey`)
);
--> statement-breakpoint
CREATE TABLE `offers` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(180) NOT NULL,
	`code` varchar(80) NOT NULL,
	`offerType` enum('percentage','fixed','lesson_count','teacher_tier') NOT NULL,
	`targetType` enum('all','organization','branch','student') NOT NULL DEFAULT 'all',
	`targetId` int,
	`percentage` decimal(5,2),
	`fixedAmount` decimal(10,2),
	`lessonLimit` int,
	`validFrom` timestamp,
	`validUntil` timestamp,
	`priority` int NOT NULL DEFAULT 0,
	`maxUses` int,
	`usedCount` int NOT NULL DEFAULT 0,
	`active` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `offers_id` PRIMARY KEY(`id`),
	CONSTRAINT `offers_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
ALTER TABLE `payments` ADD `offerId` int;--> statement-breakpoint
ALTER TABLE `studentSubscriptions` ADD `offerId` int;--> statement-breakpoint
ALTER TABLE `studentSubscriptions` ADD `grossAmount` decimal(10,2);--> statement-breakpoint
ALTER TABLE `studentSubscriptions` ADD `discountAmount` decimal(10,2);--> statement-breakpoint
ALTER TABLE `studentSubscriptions` ADD `finalAmount` decimal(10,2);--> statement-breakpoint
ALTER TABLE `studentSubscriptions` ADD `pricingSnapshot` text;--> statement-breakpoint
ALTER TABLE `offerTeacherTiers` ADD CONSTRAINT `offerTeacherTiers_offerId_offers_id_fk` FOREIGN KEY (`offerId`) REFERENCES `offers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `offerUsage` ADD CONSTRAINT `offerUsage_offerId_offers_id_fk` FOREIGN KEY (`offerId`) REFERENCES `offers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `offer_tier_offer_idx` ON `offerTeacherTiers` (`offerId`);--> statement-breakpoint
CREATE INDEX `offer_usage_student_idx` ON `offerUsage` (`offerId`,`studentId`);--> statement-breakpoint
CREATE INDEX `offers_active_priority_idx` ON `offers` (`active`,`priority`);--> statement-breakpoint
CREATE INDEX `offers_validity_idx` ON `offers` (`validFrom`,`validUntil`);--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_offerId_offers_id_fk` FOREIGN KEY (`offerId`) REFERENCES `offers`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `studentSubscriptions` ADD CONSTRAINT `studentSubscriptions_offerId_offers_id_fk` FOREIGN KEY (`offerId`) REFERENCES `offers`(`id`) ON DELETE set null ON UPDATE no action;