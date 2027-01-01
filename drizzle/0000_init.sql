CREATE TABLE `component_usages` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`product_id` integer NOT NULL,
	`component_id` integer NOT NULL,
	`quantity` real NOT NULL,
	`unit` text NOT NULL,
	`unit_price` integer NOT NULL,
	`cost` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`component_id`) REFERENCES `components`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "component_usages_quantity_check" CHECK("component_usages"."quantity" > 0),
	CONSTRAINT "component_usages_whole_pieces_check" CHECK("component_usages"."unit" <> 'pcs' or "component_usages"."quantity" = round("component_usages"."quantity")),
	CONSTRAINT "component_usages_unit_check" CHECK("component_usages"."unit" in ('pcs', 'm', 'cm', 'g', 'kg', 'ml')),
	CONSTRAINT "component_usages_unit_price_check" CHECK("component_usages"."unit_price" >= 0),
	CONSTRAINT "component_usages_cost_check" CHECK("component_usages"."cost" >= 0)
);
--> statement-breakpoint
CREATE INDEX `component_usages_product_id_idx` ON `component_usages` (`product_id`);--> statement-breakpoint
CREATE INDEX `component_usages_component_id_idx` ON `component_usages` (`component_id`);--> statement-breakpoint
CREATE TABLE `components` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`specs` text,
	`unit` text NOT NULL,
	`unit_price` integer NOT NULL,
	`price_updated_at` integer NOT NULL,
	`supplier` text,
	`url` text,
	`image_key` text,
	`notes` text,
	`archived_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "components_category_check" CHECK("components"."category" in ('led_strip', 'power_supply', 'controller', 'cable', 'connector', 'mounting', 'other')),
	CONSTRAINT "components_unit_check" CHECK("components"."unit" in ('pcs', 'm', 'cm', 'g', 'kg', 'ml')),
	CONSTRAINT "components_specs_check" CHECK("components"."specs" is null or json_valid("components"."specs")),
	CONSTRAINT "components_unit_price_check" CHECK("components"."unit_price" >= 0)
);
--> statement-breakpoint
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
	`product_id` integer NOT NULL,
	`filament_id` integer NOT NULL,
	`image_key` text NOT NULL,
	`quantity` integer DEFAULT 1 NOT NULL,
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
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`filament_id`) REFERENCES `filaments`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "prints_quantity_check" CHECK("prints"."quantity" > 0),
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
	`image_key` text NOT NULL,
	`project_file_key` text,
	`project_file_name` text,
	`project_file_format` text,
	`project_file_size` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "products_project_file_check" CHECK(("products"."project_file_key" is null) = ("products"."project_file_name" is null) and ("products"."project_file_key" is null) = ("products"."project_file_format" is null) and ("products"."project_file_key" is null) = ("products"."project_file_size" is null)),
	CONSTRAINT "products_project_file_size_check" CHECK("products"."project_file_size" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `products_slug_unique` ON `products` (`slug`);