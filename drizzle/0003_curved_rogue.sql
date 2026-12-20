CREATE TABLE `site_gallery` (
	`id` int AUTO_INCREMENT NOT NULL,
	`src` varchar(500) NOT NULL,
	`title` varchar(160) NOT NULL,
	`description` text NOT NULL,
	`sortOrder` int NOT NULL DEFAULT 0,
	`active` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `site_gallery_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `site_metrics` (
	`id` int AUTO_INCREMENT NOT NULL,
	`day` varchar(10) NOT NULL,
	`pageViews` int NOT NULL DEFAULT 0,
	`whatsappClicks` int NOT NULL DEFAULT 0,
	`quoteRequests` int NOT NULL DEFAULT 0,
	`galleryViews` int NOT NULL DEFAULT 0,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `site_metrics_id` PRIMARY KEY(`id`),
	CONSTRAINT `site_metrics_day_unique` UNIQUE(`day`)
);
