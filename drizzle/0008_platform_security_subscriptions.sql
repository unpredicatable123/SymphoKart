CREATE TYPE "public"."platform_attempt_kind" AS ENUM('password', 'two_step', 'reset_request');--> statement-breakpoint
CREATE TYPE "public"."subscription_status" AS ENUM('awaiting_payment', 'active', 'expired');--> statement-breakpoint
ALTER TYPE "public"."store_status" ADD VALUE 'awaiting_payment';--> statement-breakpoint
CREATE TABLE "platform_auth_attempts" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"kind" "platform_attempt_kind" NOT NULL,
	"email" text NOT NULL,
	"ip" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platform_backup_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"code_hash" text NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_backup_codes_user_code_key" UNIQUE("user_id","code_hash")
);
--> statement-breakpoint
CREATE TABLE "platform_password_resets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"ip" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_password_resets_token_hash_key" UNIQUE("token_hash")
);
--> statement-breakpoint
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
ALTER TABLE "platform_sessions" ADD COLUMN "last_used_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "platform_sessions" ADD COLUMN "user_agent" text;--> statement-breakpoint
ALTER TABLE "platform_sessions" ADD COLUMN "ip" text;--> statement-breakpoint
ALTER TABLE "platform_users" ADD COLUMN "totp_secret" text;--> statement-breakpoint
ALTER TABLE "platform_users" ADD COLUMN "totp_enabled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "platform_users" ADD COLUMN "totp_last_step" integer;--> statement-breakpoint
ALTER TABLE "platform_backup_codes" ADD CONSTRAINT "platform_backup_codes_user_id_platform_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."platform_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platform_password_resets" ADD CONSTRAINT "platform_password_resets_user_id_platform_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."platform_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_confirmed_by_platform_user_id_platform_users_id_fk" FOREIGN KEY ("confirmed_by_platform_user_id") REFERENCES "public"."platform_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_created_by_platform_user_id_platform_users_id_fk" FOREIGN KEY ("created_by_platform_user_id") REFERENCES "public"."platform_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "platform_auth_attempts_email_idx" ON "platform_auth_attempts" USING btree ("kind","email","created_at");--> statement-breakpoint
CREATE INDEX "platform_auth_attempts_ip_idx" ON "platform_auth_attempts" USING btree ("kind","ip","created_at");--> statement-breakpoint
CREATE INDEX "platform_auth_attempts_created_idx" ON "platform_auth_attempts" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "platform_password_resets_user_idx" ON "platform_password_resets" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "subscriptions_store_idx" ON "subscriptions" USING btree ("store_id","created_at");