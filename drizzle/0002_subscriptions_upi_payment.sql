CREATE TYPE "public"."subscription_status" AS ENUM('awaiting_payment', 'active', 'expired');--> statement-breakpoint
ALTER TYPE "public"."store_status" ADD VALUE 'awaiting_payment';--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"months" integer NOT NULL,
	"price_paise" integer NOT NULL,
	"gst_paise" integer NOT NULL,
	"total_paise" integer NOT NULL,
	"status" "subscription_status" DEFAULT 'awaiting_payment' NOT NULL,
	"payment_reference" text NOT NULL,
	"upi_transaction_id" text,
	"paid_at" timestamp with time zone,
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"confirmed_by_platform_user_id" uuid,
	"created_by_platform_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscriptions_payment_reference_key" UNIQUE("payment_reference"),
	CONSTRAINT "subscriptions_upi_transaction_id_key" UNIQUE("upi_transaction_id")
);
--> statement-breakpoint
ALTER TABLE "merchant_users" ADD COLUMN "phone" text;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_confirmed_by_platform_user_id_platform_users_id_fk" FOREIGN KEY ("confirmed_by_platform_user_id") REFERENCES "public"."platform_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_created_by_platform_user_id_platform_users_id_fk" FOREIGN KEY ("created_by_platform_user_id") REFERENCES "public"."platform_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "subscriptions_store_idx" ON "subscriptions" USING btree ("store_id","created_at");