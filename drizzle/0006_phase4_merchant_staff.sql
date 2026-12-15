CREATE TYPE "public"."staff_role" AS ENUM('manager', 'orders', 'catalog');--> statement-breakpoint
CREATE TABLE "merchant_staff" (
	"store_id" uuid NOT NULL,
	"merchant_user_id" uuid NOT NULL,
	"role" "staff_role" NOT NULL,
	"invited_by_merchant_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "merchant_staff_pkey" PRIMARY KEY("store_id","merchant_user_id")
);
--> statement-breakpoint
ALTER TABLE "merchant_staff" ADD CONSTRAINT "merchant_staff_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "merchant_staff" ADD CONSTRAINT "merchant_staff_user_fk" FOREIGN KEY ("store_id","merchant_user_id") REFERENCES "public"."merchant_users"("store_id","id") ON DELETE cascade ON UPDATE no action;