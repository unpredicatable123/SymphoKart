CREATE TABLE "billing_settings" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"legal_name" text DEFAULT '' NOT NULL,
	"gstin" text DEFAULT '' NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"city" text DEFAULT '' NOT NULL,
	"pincode" text DEFAULT '' NOT NULL,
	"state_code" text DEFAULT '' NOT NULL,
	"sac_code" text DEFAULT '' NOT NULL,
	"upi_id" text DEFAULT '' NOT NULL,
	"upi_name" text DEFAULT '' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by_platform_user_id" uuid,
	CONSTRAINT "billing_settings_single_row" CHECK ("billing_settings"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"months" integer NOT NULL,
	"price_paise" integer NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plans_name_key" UNIQUE("name"),
	CONSTRAINT "plans_months_check" CHECK ("plans"."months" between 1 and 36),
	CONSTRAINT "plans_price_check" CHECK ("plans"."price_paise" > 0)
);
--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "plan_id" uuid;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "plan_name" text;--> statement-breakpoint
ALTER TABLE "billing_settings" ADD CONSTRAINT "billing_settings_updated_by_platform_user_id_platform_users_id_fk" FOREIGN KEY ("updated_by_platform_user_id") REFERENCES "public"."platform_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
-- The four plans that were fixed in code until now (prices in paise, before GST).
INSERT INTO "plans" ("name", "months", "price_paise") VALUES
	('1 month', 1, 500000),
	('3 months', 3, 1350000),
	('6 months', 6, 2500000),
	('1 year', 12, 5000000)
ON CONFLICT ("name") DO NOTHING;--> statement-breakpoint
-- Link subscriptions created before this migration to their plan.
UPDATE "subscriptions" s SET "plan_id" = p."id", "plan_name" = p."name"
FROM "plans" p WHERE s."plan_id" IS NULL AND p."months" = s."months";--> statement-breakpoint
INSERT INTO "billing_settings" ("id", "upi_name") VALUES (1, 'SymphoKart') ON CONFLICT ("id") DO NOTHING;
