CREATE TYPE "public"."offer_kind" AS ENUM('percent', 'amount', 'free_shipping');--> statement-breakpoint
CREATE TYPE "public"."offer_scope" AS ENUM('all', 'products', 'categories');--> statement-breakpoint
CREATE TABLE "offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"name" text NOT NULL,
	"code" text,
	"kind" "offer_kind" NOT NULL,
	"percent_bp" integer,
	"amount_paise" integer,
	"max_discount_paise" integer,
	"min_subtotal_paise" integer DEFAULT 0 NOT NULL,
	"applies_to" "offer_scope" DEFAULT 'all' NOT NULL,
	"product_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"category_ids" uuid[] DEFAULT '{}'::uuid[] NOT NULL,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"usage_limit" integer,
	"per_customer_limit" integer,
	"first_order_only" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "offers_store_id_key" UNIQUE("store_id","id"),
	CONSTRAINT "offers_value_check" CHECK (("offers"."kind" = 'percent' and "offers"."percent_bp" between 1 and 9000)
				or ("offers"."kind" = 'amount' and "offers"."amount_paise" > 0)
				or "offers"."kind" = 'free_shipping')
);
--> statement-breakpoint
ALTER TABLE "carts" ADD COLUMN "coupon_code" text;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "discount_paise" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "discount_paise" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "offer_id" uuid;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "offer_code" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "offer_label" text;--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "offers_store_code_key" ON "offers" USING btree ("store_id","code") WHERE "offers"."code" is not null;--> statement-breakpoint
CREATE INDEX "offers_store_active_idx" ON "offers" USING btree ("store_id","active");--> statement-breakpoint
CREATE INDEX "orders_store_offer_idx" ON "orders" USING btree ("store_id","offer_id");