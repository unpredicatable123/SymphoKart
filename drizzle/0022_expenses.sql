CREATE TABLE "expenses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_id" uuid NOT NULL,
	"category" text NOT NULL,
	"amount_paise" integer NOT NULL,
	"spent_on" date NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"order_id" uuid,
	"return_id" uuid,
	"variant_id" uuid,
	"quantity" integer,
	"item_label" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "expenses_amount_check" CHECK ("expenses"."amount_paise" > 0),
	CONSTRAINT "expenses_quantity_check" CHECK ("expenses"."quantity" is null or "expenses"."quantity" > 0),
	CONSTRAINT "expenses_return_order_check" CHECK ("expenses"."return_id" is null or "expenses"."order_id" is not null)
);
--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_store_id_stores_id_fk" FOREIGN KEY ("store_id") REFERENCES "public"."stores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_order_fk" FOREIGN KEY ("store_id","order_id") REFERENCES "public"."orders"("store_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_return_fk" FOREIGN KEY ("store_id","return_id") REFERENCES "public"."return_requests"("store_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "expenses_store_order_key" ON "expenses" USING btree ("store_id","order_id") WHERE "expenses"."return_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "expenses_store_return_key" ON "expenses" USING btree ("store_id","return_id");--> statement-breakpoint
CREATE INDEX "expenses_store_day_idx" ON "expenses" USING btree ("store_id","spent_on");