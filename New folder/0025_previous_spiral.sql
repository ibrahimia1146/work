CREATE TABLE `offerRules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`offerId` int NOT NULL,
	`branchId` int,
	`educationalStage` varchar(50),
	`grade` varchar(100),
	`educationSystem` varchar(100),
	`academicTrack` varchar(100),
	`section` varchar(100),
	`courseId` int,
	`groupName` varchar(100),
	`minTeachers` int,
	`maxTeachers` int,
	`oneTimePerStudent` boolean NOT NULL DEFAULT true,
	`stackable` boolean NOT NULL DEFAULT false,
	CONSTRAINT `offerRules_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `offers` MODIFY COLUMN `offerType` enum('percentage','fixed','lesson_count','teacher_tier','package_price') NOT NULL;--> statement-breakpoint
ALTER TABLE `offerTeacherTiers` ADD `priceMode` enum('discount','final_price') DEFAULT 'discount' NOT NULL;--> statement-breakpoint
ALTER TABLE `offers` ADD `description` text;--> statement-breakpoint
ALTER TABLE `offers` ADD `allowOncePerStudent` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `offers` ADD `stackable` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `offerRules` ADD CONSTRAINT `offerRules_offerId_offers_id_fk` FOREIGN KEY (`offerId`) REFERENCES `offers`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `offerRules` ADD CONSTRAINT `offerRules_branchId_branches_id_fk` FOREIGN KEY (`branchId`) REFERENCES `branches`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `offerRules` ADD CONSTRAINT `offerRules_courseId_courses_id_fk` FOREIGN KEY (`courseId`) REFERENCES `courses`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `offer_rules_offer_idx` ON `offerRules` (`offerId`);