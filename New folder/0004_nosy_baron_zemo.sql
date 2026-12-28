ALTER TABLE `attendance` MODIFY COLUMN `status` enum('present','absent','late') NOT NULL DEFAULT 'present';--> statement-breakpoint
ALTER TABLE `attendance` ADD `studentName` varchar(255) NOT NULL;--> statement-breakpoint
ALTER TABLE `attendance` ADD `day` varchar(40) NOT NULL;--> statement-breakpoint
ALTER TABLE `attendance` ADD `checkInTime` timestamp DEFAULT (now()) NOT NULL;--> statement-breakpoint
ALTER TABLE `attendance` ADD `updatedAt` timestamp DEFAULT (now()) NOT NULL ON UPDATE CURRENT_TIMESTAMP;--> statement-breakpoint
ALTER TABLE `attendance` ADD CONSTRAINT `attendance_student_date_unique` UNIQUE(`studentId`,`date`);