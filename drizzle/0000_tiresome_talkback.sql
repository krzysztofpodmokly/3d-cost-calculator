CREATE TABLE `filaments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`manufacturer` text NOT NULL,
	`name` text NOT NULL,
	`material` text NOT NULL,
	`color_name` text NOT NULL,
	`color_hex` text,
	`spool_weight` real NOT NULL,
	`spool_price` integer NOT NULL,
	`url` text,
	`price_updated_at` integer NOT NULL,
	`archived_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "filaments_material_check" CHECK("filaments"."material" in ('PLA', 'PETG', 'ABS', 'ASA', 'TPU', 'Other')),
	CONSTRAINT "filaments_spool_weight_check" CHECK("filaments"."spool_weight" > 0),
	CONSTRAINT "filaments_spool_price_check" CHECK("filaments"."spool_price" >= 0)
);
--> statement-breakpoint
CREATE TABLE `prints` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`product_id` integer,
	`filament_id` integer NOT NULL,
	`filament_used` real NOT NULL,
	`duration` integer NOT NULL,
	`printed_at` integer NOT NULL,
	`notes` text,
	`price` integer NOT NULL,
	`price_basis` real NOT NULL,
	`price_overridden` integer DEFAULT false NOT NULL,
	`cost` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`filament_id`) REFERENCES `filaments`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "prints_filament_used_check" CHECK("prints"."filament_used" > 0),
	CONSTRAINT "prints_duration_check" CHECK("prints"."duration" >= 0),
	CONSTRAINT "prints_price_check" CHECK("prints"."price" >= 0),
	CONSTRAINT "prints_price_basis_check" CHECK("prints"."price_basis" > 0),
	CONSTRAINT "prints_cost_check" CHECK("prints"."cost" >= 0)
);
--> statement-breakpoint
CREATE INDEX `prints_product_id_idx` ON `prints` (`product_id`);--> statement-breakpoint
CREATE INDEX `prints_filament_id_idx` ON `prints` (`filament_id`);--> statement-breakpoint
CREATE TABLE `products` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`description` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `products_slug_unique` ON `products` (`slug`);