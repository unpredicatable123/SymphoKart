-- Safe to run twice: databases that had it as 0020, before 0020_plan_gst_discount took that number, run it again.
CREATE TABLE IF NOT EXISTS "ai_usage" (
	"store_id" uuid NOT NULL,
	"month" text NOT NULL,
	"drafts" integer DEFAULT 0 NOT NULL,
	"input_tokens" integer DEFAULT 0 NOT NULL,
	"output_tokens" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_usage_pkey" PRIMARY KEY("store_id","month"),
	CONSTRAINT "ai_usage_drafts_check" CHECK ("ai_usage"."drafts" >= 0)
);
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "seo_title" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "seo_description" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_usage" DROP CONSTRAINT IF EXISTS "ai_usage_store_id_stores_id_fk";--> statement-breakpoint
ALTER TABLE "ai_usage" ADD CONSTRAINT "ai_usage_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "order_items_store_product_idx" ON "order_items" USING btree ("store_id","product_id");