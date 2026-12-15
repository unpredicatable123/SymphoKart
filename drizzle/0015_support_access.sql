CREATE TYPE "public"."support_request_status" AS ENUM('pending', 'approved', 'declined', 'cancelled', 'ended');--> statement-breakpoint
CREATE TABLE "support_access_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"platform_user_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"duration_hours" smallint NOT NULL,
	"status" "support_request_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	"decided_by_merchant_user_id" uuid,
	"decline_reason" text,
	"expires_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	CONSTRAINT "support_access_requests_duration_check" CHECK ("support_access_requests"."duration_hours" between 1 and 72)
);
--> statement-breakpoint
CREATE TABLE "support_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"request_id" uuid NOT NULL,
	"store_id" uuid NOT NULL,
	"platform_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"claimed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "support_access_requests" ADD CONSTRAINT "support_access_requests_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_access_requests" ADD CONSTRAINT "support_access_requests_platform_user_id_platform_users_id_fk" FOREIGN KEY ("platform_user_id") REFERENCES "public"."platform_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_sessions" ADD CONSTRAINT "support_sessions_request_id_support_access_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."support_access_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_sessions" ADD CONSTRAINT "support_sessions_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_sessions" ADD CONSTRAINT "support_sessions_platform_user_id_platform_users_id_fk" FOREIGN KEY ("platform_user_id") REFERENCES "public"."platform_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "support_access_requests_store_idx" ON "support_access_requests" USING btree ("store_id","created_at");--> statement-breakpoint
CREATE INDEX "support_access_requests_created_idx" ON "support_access_requests" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "support_sessions_request_idx" ON "support_sessions" USING btree ("request_id");