CREATE TABLE "onboardings" (
	"slug" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"status" text DEFAULT 'concept' NOT NULL,
	"company_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
