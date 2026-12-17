ALTER TABLE "support_tickets" ADD COLUMN "merchant_seen_at" timestamp with time zone;--> statement-breakpoint
-- Tickets that already exist count as seen, so no old resolution shows as new in Help.
UPDATE "support_tickets" SET "merchant_seen_at" = now();
