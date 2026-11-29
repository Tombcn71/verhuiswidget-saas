ALTER TABLE "companies" ADD COLUMN "invoice_seq" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "invoice_number" text;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN "invoiced_at" timestamp with time zone;