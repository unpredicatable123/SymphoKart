CREATE TYPE "public"."domain_status" AS ENUM('pending', 'verified', 'active');--> statement-breakpoint
CREATE TABLE "store_domains" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"hostname" text NOT NULL,
	"verification_token" text NOT NULL,
	"status" "domain_status" DEFAULT 'pending' NOT NULL,
	"dns_ok" boolean DEFAULT false NOT NULL,
	"last_checked_at" timestamp with time zone,
	"last_problem" text,
	"verified_at" timestamp with time zone,
	"active_at" timestamp with time zone,
	"added_by_merchant_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_domains_store_key" UNIQUE("store_id"),
	CONSTRAINT "store_domains_store_id_key" UNIQUE("store_id","id")
);
--> statement-breakpoint
ALTER TABLE "store_domains" ADD CONSTRAINT "store_domains_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "store_domains_verified_hostname_key" ON "store_domains" USING btree ("hostname") WHERE "store_domains"."verified_at" is not null;--> statement-breakpoint
CREATE INDEX "store_domains_hostname_idx" ON "store_domains" USING btree ("hostname");