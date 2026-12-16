ALTER TABLE "plans" DROP CONSTRAINT "plans_months_check";--> statement-breakpoint
ALTER TABLE "plans" ADD COLUMN "gst_rate_bp" integer DEFAULT 1800 NOT NULL;--> statement-breakpoint
ALTER TABLE "plans" ADD COLUMN "discount_bp" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "subscription_invoices" ADD COLUMN "discount_paise" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "discount_paise" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD COLUMN "gst_rate_bp" integer DEFAULT 1800 NOT NULL;--> statement-breakpoint
ALTER TABLE "plans" ADD CONSTRAINT "plans_gst_rate_check" CHECK ("plans"."gst_rate_bp" between 0 and 2800);--> statement-breakpoint
ALTER TABLE "plans" ADD CONSTRAINT "plans_discount_check" CHECK ("plans"."discount_bp" between 0 and 9000);--> statement-breakpoint
ALTER TABLE "plans" ADD CONSTRAINT "plans_months_check" CHECK ("plans"."months" between 1 and 60);