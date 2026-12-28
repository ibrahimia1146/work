CREATE TABLE `absencePolicies` (
	`id` int AUTO_INCREMENT NOT NULL,
	`policyKey` varchar(120) NOT NULL,
	`lateThresholdMinutes` int NOT NULL DEFAULT 15,
	`autoMarkAbsent` boolean NOT NULL DEFAULT false,
	`active` boolean NOT NULL DEFAULT true,
	`updatedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `absencePolicies_id` PRIMARY KEY(`id`),
	CONSTRAINT `absencePolicies_policyKey_unique` UNIQUE(`policyKey`)
);
