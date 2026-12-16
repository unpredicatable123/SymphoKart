ALTER TABLE "store_profiles" ADD COLUMN "logo_key" text;--> statement-breakpoint
ALTER TABLE "store_profiles" ADD COLUMN "logo_with_name" boolean DEFAULT true NOT NULL;