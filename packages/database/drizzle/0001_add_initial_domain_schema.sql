CREATE TABLE "areas" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"is_protected" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "areas_name_length_check" CHECK (char_length(btrim("areas"."name")) >= 1 AND char_length("areas"."name") <= 100 AND "areas"."name" = btrim("areas"."name"))
);
--> statement-breakpoint
CREATE TABLE "creation_receipts" (
	"user_id" uuid NOT NULL,
	"idempotency_key" text NOT NULL,
	"request_hash" text NOT NULL,
	"response_status" integer NOT NULL,
	"response_body" jsonb NOT NULL,
	"location" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "creation_receipts_user_id_idempotency_key_pk" PRIMARY KEY("user_id","idempotency_key"),
	CONSTRAINT "creation_receipts_idempotency_key_length_check" CHECK (char_length("creation_receipts"."idempotency_key") >= 1 AND char_length("creation_receipts"."idempotency_key") <= 255)
);
--> statement-breakpoint
CREATE TABLE "entries" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"type" text DEFAULT 'task' NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"area_id" uuid NOT NULL,
	"date_value" date,
	"date_precision" text,
	"time" time(0),
	"deadline" date,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "entries_title_length_check" CHECK (char_length(btrim("entries"."title")) >= 1 AND char_length("entries"."title") <= 500 AND "entries"."title" = btrim("entries"."title")),
	CONSTRAINT "entries_body_length_check" CHECK (char_length("entries"."body") <= 50000),
	CONSTRAINT "entries_type_check" CHECK ("entries"."type" IN ('task', 'event', 'note')),
	CONSTRAINT "entries_status_check" CHECK ("entries"."status" IN ('open', 'waiting', 'someday', 'done', 'dropped')),
	CONSTRAINT "entries_date_precision_pair_check" CHECK (("entries"."date_value" IS NULL) = ("entries"."date_precision" IS NULL)),
	CONSTRAINT "entries_date_precision_value_check" CHECK ("entries"."date_precision" IS NULL OR "entries"."date_precision" IN ('day', 'month')),
	CONSTRAINT "entries_month_precision_day_one_check" CHECK ("entries"."date_precision" IS DISTINCT FROM 'month' OR EXTRACT(DAY FROM "entries"."date_value") = 1),
	CONSTRAINT "entries_time_requires_day_date_check" CHECK ("entries"."time" IS NULL OR "entries"."date_precision" = 'day')
);
--> statement-breakpoint
CREATE TABLE "entry_tags" (
	"entry_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "entry_tags_entry_id_tag_id_pk" PRIMARY KEY("entry_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tags_name_length_check" CHECK (char_length(btrim("tags"."name")) >= 1 AND char_length("tags"."name") <= 100 AND "tags"."name" = btrim("tags"."name"))
);
--> statement-breakpoint
ALTER TABLE "areas" ADD CONSTRAINT "areas_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "creation_receipts" ADD CONSTRAINT "creation_receipts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_area_id_areas_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."areas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entry_tags" ADD CONSTRAINT "entry_tags_entry_id_entries_id_fk" FOREIGN KEY ("entry_id") REFERENCES "public"."entries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entry_tags" ADD CONSTRAINT "entry_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tags" ADD CONSTRAINT "tags_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "areas_user_lower_name_uidx" ON "areas" USING btree ("user_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "areas_user_protected_uidx" ON "areas" USING btree ("user_id") WHERE "areas"."is_protected" = true;--> statement-breakpoint
CREATE INDEX "entries_user_status_date_idx" ON "entries" USING btree ("user_id","status","date_value");--> statement-breakpoint
CREATE INDEX "entries_user_deadline_idx" ON "entries" USING btree ("user_id","deadline") WHERE "entries"."deadline" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "entries_user_area_idx" ON "entries" USING btree ("user_id","area_id");--> statement-breakpoint
CREATE INDEX "entries_user_updated_idx" ON "entries" USING btree ("user_id","updated_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "entries_user_created_idx" ON "entries" USING btree ("user_id","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "entry_tags_tag_entry_idx" ON "entry_tags" USING btree ("tag_id","entry_id");--> statement-breakpoint
CREATE UNIQUE INDEX "tags_user_lower_name_uidx" ON "tags" USING btree ("user_id",lower("name"));