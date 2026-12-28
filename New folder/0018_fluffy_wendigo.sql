CREATE TABLE `platformAuditLogs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`actorUserId` int NOT NULL,
	`actorName` varchar(255),
	`action` varchar(120) NOT NULL,
	`entityType` varchar(120) NOT NULL,
	`entityId` varchar(120),
	`beforeSnapshot` text,
	`afterSnapshot` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `platformAuditLogs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `platform_audit_created_idx` ON `platformAuditLogs` (`createdAt`);--> statement-breakpoint
CREATE INDEX `platform_audit_actor_idx` ON `platformAuditLogs` (`actorUserId`);