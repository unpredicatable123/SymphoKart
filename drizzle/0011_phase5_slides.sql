CREATE TABLE "storefront_slides" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"image_key" text NOT NULL,
	"title" text,
	"subtitle" text,
	"button_label" text,
	"link" text DEFAULT 'all' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "storefront_slides_image_key_key" UNIQUE("image_key")
);
--> statement-breakpoint
ALTER TABLE "storefront_slides" ADD CONSTRAINT "storefront_slides_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "storefront_slides_store_idx" ON "storefront_slides" USING btree ("store_id","position");