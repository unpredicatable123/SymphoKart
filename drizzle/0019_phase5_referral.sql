CREATE TYPE "public"."offer_source" AS ENUM('merchant', 'referral_friend', 'referral_reward');--> statement-breakpoint
CREATE TABLE "referral_settings" (
	"store_id" uuid PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"friend_paise" integer NOT NULL,
	"reward_paise" integer NOT NULL,
	"min_subtotal_paise" integer NOT NULL,
	"reward_days" integer DEFAULT 90 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "referrals" (
	"store_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"referrer_id" uuid NOT NULL,
	"reward_offer_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "referrals_store_id_order_id_pk" PRIMARY KEY("store_id","order_id")
);
--> statement-breakpoint
ALTER TABLE "offers" ADD COLUMN "source" "offer_source" DEFAULT 'merchant' NOT NULL;--> statement-breakpoint
ALTER TABLE "offers" ADD COLUMN "customer_user_id" uuid;--> statement-breakpoint
ALTER TABLE "referral_settings" ADD CONSTRAINT "referral_settings_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_order_fk" FOREIGN KEY ("store_id","order_id") REFERENCES "public"."orders"("store_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "referrals" ADD CONSTRAINT "referrals_referrer_fk" FOREIGN KEY ("store_id","referrer_id") REFERENCES "public"."customer_users"("store_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "referrals_store_referrer_idx" ON "referrals" USING btree ("store_id","referrer_id");--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_customer_fk" FOREIGN KEY ("store_id","customer_user_id") REFERENCES "public"."customer_users"("store_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "offers_referral_friend_key" ON "offers" USING btree ("store_id","customer_user_id") WHERE "offers"."source" = 'referral_friend';--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_source_check" CHECK (("offers"."source" = 'merchant') = ("offers"."customer_user_id" is null));