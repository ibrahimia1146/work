CREATE TABLE `attendance` (
	`id` int AUTO_INCREMENT NOT NULL,
	`studentId` varchar(50) NOT NULL,
	`date` date NOT NULL,
	`time` timestamp NOT NULL DEFAULT (now()),
	`status` enum('present','absent','late') DEFAULT 'present',
	`device` varchar(100),
	`operator` varchar(255),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `attendance_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `exams` (
	`id` int AUTO_INCREMENT NOT NULL,
	`studentId` varchar(50) NOT NULL,
	`examName` varchar(255) NOT NULL,
	`subject` varchar(100),
	`score` decimal(5,2),
	`maxScore` decimal(5,2) DEFAULT '100',
	`percentage` decimal(5,2),
	`examDate` date,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `exams_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `homework` (
	`id` int AUTO_INCREMENT NOT NULL,
	`studentId` varchar(50) NOT NULL,
	`subject` varchar(100),
	`homeworkName` varchar(255) NOT NULL,
	`submitted` boolean DEFAULT false,
	`submissionDate` timestamp,
	`grade` int,
	`status` enum('pending','submitted','late','missing') DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `homework_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `payments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`studentId` varchar(50) NOT NULL,
	`amount` decimal(10,2) NOT NULL,
	`paymentMethod` varchar(50),
	`reference` varchar(100),
	`paymentDate` timestamp NOT NULL DEFAULT (now()),
	`status` enum('pending','completed','failed') DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `payments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `scanLogs` (
	`id` int AUTO_INCREMENT NOT NULL,
	`studentId` varchar(50) NOT NULL,
	`studentName` varchar(255),
	`scanTime` timestamp NOT NULL DEFAULT (now()),
	`deviceName` varchar(100),
	`browser` varchar(100),
	`operatingSystem` varchar(100),
	`ipAddress` varchar(50),
	`location` varchar(255),
	`attendanceStatus` varchar(50),
	`subscriptionStatus` varchar(50),
	`examAverage` decimal(5,2),
	`homeworkStatus` varchar(50),
	`operator` varchar(255),
	`scannerType` varchar(50),
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `scanLogs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `students` (
	`id` int AUTO_INCREMENT NOT NULL,
	`studentId` varchar(50) NOT NULL,
	`fullName` varchar(255) NOT NULL,
	`phone` varchar(20),
	`parentPhone` varchar(20),
	`email` varchar(255),
	`grade` varchar(50),
	`class` varchar(50),
	`group` varchar(50),
	`teacher` varchar(255),
	`birthDate` date,
	`address` text,
	`profilePhoto` text,
	`subscriptionStatus` enum('active','expiring_soon','expired') DEFAULT 'active',
	`subscriptionExpiry` date,
	`remainingBalance` decimal(10,2) DEFAULT '0',
	`joinedAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `students_id` PRIMARY KEY(`id`),
	CONSTRAINT `students_studentId_unique` UNIQUE(`studentId`)
);
