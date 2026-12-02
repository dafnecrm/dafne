CREATE SCHEMA "core";
--> statement-breakpoint
CREATE TABLE "core"."activity" (
	"id" serial PRIMARY KEY,
	"name" varchar(255) NOT NULL,
	"type" text NOT NULL,
	"due_date" timestamp(3) with time zone,
	"status" text DEFAULT 'open' NOT NULL,
	"completed_at" timestamp(3) with time zone,
	"completed_by_id" varchar(36),
	"notes" text,
	"assigned_to_id" varchar(36),
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "core"."assistant_agent" (
	"id" serial PRIMARY KEY,
	"name" varchar(100) NOT NULL UNIQUE,
	"description" text,
	"system_prompt" text NOT NULL,
	"tools" jsonb DEFAULT '[]' NOT NULL,
	"default_model_id" integer,
	"allow_model_override" boolean DEFAULT true NOT NULL,
	"audience" text DEFAULT 'everyone' NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "core"."assistant_agent_group" (
	"agent_id" integer,
	"group_id" integer,
	CONSTRAINT "assistant_agent_group_pkey" PRIMARY KEY("agent_id","group_id")
);
--> statement-breakpoint
CREATE TABLE "core"."assistant_action" (
	"id" serial PRIMARY KEY,
	"conversation_id" integer NOT NULL,
	"tool_call_id" varchar(100) NOT NULL,
	"kind" varchar(100) NOT NULL,
	"payload" jsonb NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"result" jsonb,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp(3) with time zone
);
--> statement-breakpoint
CREATE TABLE "core"."assistant_conversation" (
	"id" serial PRIMARY KEY,
	"user_id" varchar(36) NOT NULL,
	"agent_id" integer NOT NULL,
	"model_id" integer,
	"title" varchar(200),
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."assistant_message" (
	"id" serial PRIMARY KEY,
	"conversation_id" integer NOT NULL,
	"role" text NOT NULL,
	"content" jsonb NOT NULL,
	"note" boolean DEFAULT false NOT NULL,
	"model_id" integer,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."assistant_model" (
	"id" serial PRIMARY KEY,
	"provider_id" integer NOT NULL,
	"model_id" varchar(200) NOT NULL,
	"label" varchar(200) NOT NULL,
	"supports_tools" boolean DEFAULT true NOT NULL,
	"options" jsonb,
	"enabled" boolean DEFAULT false NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "core"."assistant_provider" (
	"id" serial PRIMARY KEY,
	"name" varchar(100) NOT NULL UNIQUE,
	"kind" text NOT NULL,
	"base_url" varchar(500),
	"api_key_env" varchar(100),
	"enabled" boolean DEFAULT false NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "core"."country" (
	"id" varchar(2) PRIMARY KEY,
	"name" varchar(255) NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "core"."customer" (
	"id" serial PRIMARY KEY,
	"type" text NOT NULL,
	"name" varchar(255) NOT NULL,
	"birth_date" date,
	"fiscal_code" varchar(16),
	"vat_number" varchar(13),
	"email" varchar(255) NOT NULL,
	"phone" varchar(32),
	"notes" text,
	"language" text,
	"payment_term_id" varchar(5),
	"sales_rep_id" varchar(36),
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "core"."customer_address" (
	"id" serial PRIMARY KEY,
	"customer_id" integer NOT NULL,
	"position" integer NOT NULL,
	"type" text NOT NULL,
	"street" varchar(255) NOT NULL,
	"city" varchar(100) NOT NULL,
	"postal_code" varchar(20),
	"region" varchar(100),
	"country_code" varchar(2) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "core"."document_template" (
	"id" serial PRIMARY KEY,
	"name" varchar(120) NOT NULL,
	"resource" varchar(60) NOT NULL,
	"language" text DEFAULT 'en' NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"file_name" varchar(255),
	"size" integer,
	"content" bytea,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "core"."payment_term" (
	"id" varchar(5) PRIMARY KEY,
	"description" varchar(255) NOT NULL,
	"days" integer NOT NULL,
	"active" boolean DEFAULT true,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "core"."payment_term_translation" (
	"payment_term_id" varchar(5),
	"language" text,
	"description" varchar(255) NOT NULL,
	CONSTRAINT "payment_term_translation_pkey" PRIMARY KEY("payment_term_id","language")
);
--> statement-breakpoint
CREATE TABLE "core"."product" (
	"id" serial PRIMARY KEY,
	"name" varchar(255) NOT NULL,
	"description" text,
	"price" numeric(10,2) NOT NULL,
	"uom_id" varchar(10) NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "core"."product_translation" (
	"product_id" integer,
	"language" text,
	"name" varchar(255) NOT NULL,
	"description" text,
	CONSTRAINT "product_translation_pkey" PRIMARY KEY("product_id","language")
);
--> statement-breakpoint
CREATE TABLE "core"."product_uom" (
	"product_id" integer,
	"uom_id" varchar(10),
	CONSTRAINT "product_uom_pkey" PRIMARY KEY("product_id","uom_id")
);
--> statement-breakpoint
CREATE TABLE "core"."sales_order_type" (
	"id" varchar(5) PRIMARY KEY,
	"description" varchar(255) NOT NULL,
	"active" boolean DEFAULT true,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "core"."sales_order_type_translation" (
	"sales_order_type_id" varchar(5),
	"language" text,
	"description" varchar(255) NOT NULL,
	CONSTRAINT "sales_order_type_translation_pkey" PRIMARY KEY("sales_order_type_id","language")
);
--> statement-breakpoint
CREATE TABLE "core"."uom_conversion" (
	"id" serial PRIMARY KEY,
	"from_uom_id" varchar(10) NOT NULL,
	"to_uom_id" varchar(10) NOT NULL,
	"factor" numeric(20,10) NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36),
	CONSTRAINT "uom_conversion_factor_positive" CHECK ("factor" > 0),
	CONSTRAINT "uom_conversion_distinct" CHECK ("from_uom_id" <> "to_uom_id")
);
--> statement-breakpoint
CREATE TABLE "core"."uom" (
	"id" varchar(10) PRIMARY KEY,
	"name" varchar(100) NOT NULL,
	"description" text,
	"kind" text NOT NULL,
	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp(3) with time zone,
	"created_by_id" varchar(36),
	"updated_by_id" varchar(36)
);
--> statement-breakpoint
CREATE TABLE "core"."uom_translation" (
	"uom_id" varchar(10),
	"language" text,
	"name" varchar(100) NOT NULL,
	"description" text,
	CONSTRAINT "uom_translation_pkey" PRIMARY KEY("uom_id","language")
);
--> statement-breakpoint
CREATE INDEX "activity_deletedAt_idx" ON "core"."activity" ("deleted_at");--> statement-breakpoint
CREATE INDEX "activity_name_idx" ON "core"."activity" ("name");--> statement-breakpoint
CREATE INDEX "activity_completedById_idx" ON "core"."activity" ("completed_by_id");--> statement-breakpoint
CREATE INDEX "activity_assignedToId_idx" ON "core"."activity" ("assigned_to_id");--> statement-breakpoint
CREATE INDEX "assistant_agent_deletedAt_idx" ON "core"."assistant_agent" ("deleted_at");--> statement-breakpoint
CREATE INDEX "assistant_agent_defaultModelId_idx" ON "core"."assistant_agent" ("default_model_id");--> statement-breakpoint
CREATE INDEX "assistant_agent_group_groupId_idx" ON "core"."assistant_agent_group" ("group_id");--> statement-breakpoint
CREATE INDEX "assistant_action_conversationId_idx" ON "core"."assistant_action" ("conversation_id");--> statement-breakpoint
CREATE INDEX "assistant_conversation_userId_idx" ON "core"."assistant_conversation" ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "assistant_message_conversationId_idx" ON "core"."assistant_message" ("conversation_id","id");--> statement-breakpoint
CREATE INDEX "assistant_model_deletedAt_idx" ON "core"."assistant_model" ("deleted_at");--> statement-breakpoint
CREATE INDEX "assistant_model_providerId_idx" ON "core"."assistant_model" ("provider_id");--> statement-breakpoint
CREATE INDEX "assistant_provider_deletedAt_idx" ON "core"."assistant_provider" ("deleted_at");--> statement-breakpoint
CREATE INDEX "country_deletedAt_idx" ON "core"."country" ("deleted_at");--> statement-breakpoint
CREATE INDEX "country_name_idx" ON "core"."country" ("name");--> statement-breakpoint
CREATE INDEX "customer_deletedAt_idx" ON "core"."customer" ("deleted_at");--> statement-breakpoint
CREATE INDEX "customer_name_idx" ON "core"."customer" ("name");--> statement-breakpoint
CREATE INDEX "customer_salesRepId_idx" ON "core"."customer" ("sales_rep_id");--> statement-breakpoint
CREATE UNIQUE INDEX "customer_email_unique_idx" ON "core"."customer" ("email");--> statement-breakpoint
CREATE INDEX "customer_address_customerId_idx" ON "core"."customer_address" ("customer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "customer_address_customerId_type_idx" ON "core"."customer_address" ("customer_id","type");--> statement-breakpoint
CREATE INDEX "document_template_deletedAt_idx" ON "core"."document_template" ("deleted_at");--> statement-breakpoint
CREATE INDEX "document_template_resource_idx" ON "core"."document_template" ("resource","language");--> statement-breakpoint
CREATE UNIQUE INDEX "document_template_default_uq" ON "core"."document_template" ("resource","language") WHERE "is_default" and "deleted_at" is null;--> statement-breakpoint
CREATE INDEX "payment_term_deletedAt_idx" ON "core"."payment_term" ("deleted_at");--> statement-breakpoint
CREATE INDEX "product_deletedAt_idx" ON "core"."product" ("deleted_at");--> statement-breakpoint
CREATE INDEX "product_name_idx" ON "core"."product" ("name");--> statement-breakpoint
CREATE INDEX "product_uomId_idx" ON "core"."product" ("uom_id");--> statement-breakpoint
CREATE INDEX "product_uom_uomId_idx" ON "core"."product_uom" ("uom_id");--> statement-breakpoint
CREATE INDEX "sales_order_type_deletedAt_idx" ON "core"."sales_order_type" ("deleted_at");--> statement-breakpoint
CREATE INDEX "uom_conversion_deletedAt_idx" ON "core"."uom_conversion" ("deleted_at");--> statement-breakpoint
CREATE INDEX "uom_conversion_fromUomId_idx" ON "core"."uom_conversion" ("from_uom_id");--> statement-breakpoint
CREATE INDEX "uom_conversion_toUomId_idx" ON "core"."uom_conversion" ("to_uom_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uom_conversion_pair_idx" ON "core"."uom_conversion" (least("from_uom_id", "to_uom_id"),greatest("from_uom_id", "to_uom_id")) WHERE "deleted_at" is null;--> statement-breakpoint
CREATE INDEX "uom_deletedAt_idx" ON "core"."uom" ("deleted_at");--> statement-breakpoint
ALTER TABLE "core"."activity" ADD CONSTRAINT "activity_completed_by_id_user_id_fkey" FOREIGN KEY ("completed_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."activity" ADD CONSTRAINT "activity_assigned_to_id_user_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."activity" ADD CONSTRAINT "activity_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."activity" ADD CONSTRAINT "activity_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."assistant_agent" ADD CONSTRAINT "assistant_agent_default_model_id_assistant_model_id_fkey" FOREIGN KEY ("default_model_id") REFERENCES "core"."assistant_model"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."assistant_agent" ADD CONSTRAINT "assistant_agent_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."assistant_agent" ADD CONSTRAINT "assistant_agent_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."assistant_agent_group" ADD CONSTRAINT "assistant_agent_group_agent_id_assistant_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "core"."assistant_agent"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."assistant_agent_group" ADD CONSTRAINT "assistant_agent_group_group_id_user_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "auth"."user_group"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."assistant_action" ADD CONSTRAINT "assistant_action_conversation_id_assistant_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "core"."assistant_conversation"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."assistant_conversation" ADD CONSTRAINT "assistant_conversation_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."user"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."assistant_conversation" ADD CONSTRAINT "assistant_conversation_agent_id_assistant_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "core"."assistant_agent"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."assistant_conversation" ADD CONSTRAINT "assistant_conversation_model_id_assistant_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "core"."assistant_model"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."assistant_message" ADD CONSTRAINT "assistant_message_wmFaFM0VgVln_fkey" FOREIGN KEY ("conversation_id") REFERENCES "core"."assistant_conversation"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."assistant_message" ADD CONSTRAINT "assistant_message_model_id_assistant_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "core"."assistant_model"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."assistant_model" ADD CONSTRAINT "assistant_model_provider_id_assistant_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "core"."assistant_provider"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."assistant_model" ADD CONSTRAINT "assistant_model_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."assistant_model" ADD CONSTRAINT "assistant_model_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."assistant_provider" ADD CONSTRAINT "assistant_provider_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."assistant_provider" ADD CONSTRAINT "assistant_provider_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."country" ADD CONSTRAINT "country_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."country" ADD CONSTRAINT "country_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."customer" ADD CONSTRAINT "customer_payment_term_id_payment_term_id_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "core"."payment_term"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "core"."customer" ADD CONSTRAINT "customer_sales_rep_id_user_id_fkey" FOREIGN KEY ("sales_rep_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."customer" ADD CONSTRAINT "customer_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."customer" ADD CONSTRAINT "customer_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."customer_address" ADD CONSTRAINT "customer_address_customer_id_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "core"."customer"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."customer_address" ADD CONSTRAINT "customer_address_country_code_country_id_fkey" FOREIGN KEY ("country_code") REFERENCES "core"."country"("id");--> statement-breakpoint
ALTER TABLE "core"."document_template" ADD CONSTRAINT "document_template_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."document_template" ADD CONSTRAINT "document_template_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."payment_term" ADD CONSTRAINT "payment_term_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."payment_term" ADD CONSTRAINT "payment_term_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."payment_term_translation" ADD CONSTRAINT "payment_term_translation_payment_term_id_payment_term_id_fkey" FOREIGN KEY ("payment_term_id") REFERENCES "core"."payment_term"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."product" ADD CONSTRAINT "product_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "core"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "core"."product" ADD CONSTRAINT "product_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."product" ADD CONSTRAINT "product_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."product_translation" ADD CONSTRAINT "product_translation_product_id_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "core"."product"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."product_uom" ADD CONSTRAINT "product_uom_product_id_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "core"."product"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."product_uom" ADD CONSTRAINT "product_uom_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "core"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "core"."sales_order_type" ADD CONSTRAINT "sales_order_type_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."sales_order_type" ADD CONSTRAINT "sales_order_type_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."sales_order_type_translation" ADD CONSTRAINT "sales_order_type_translation_ch5k8L6cTUY6_fkey" FOREIGN KEY ("sales_order_type_id") REFERENCES "core"."sales_order_type"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "core"."uom_conversion" ADD CONSTRAINT "uom_conversion_from_uom_id_uom_id_fkey" FOREIGN KEY ("from_uom_id") REFERENCES "core"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "core"."uom_conversion" ADD CONSTRAINT "uom_conversion_to_uom_id_uom_id_fkey" FOREIGN KEY ("to_uom_id") REFERENCES "core"."uom"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "core"."uom_conversion" ADD CONSTRAINT "uom_conversion_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."uom_conversion" ADD CONSTRAINT "uom_conversion_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."uom" ADD CONSTRAINT "uom_created_by_id_user_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."uom" ADD CONSTRAINT "uom_updated_by_id_user_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "auth"."user"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "core"."uom_translation" ADD CONSTRAINT "uom_translation_uom_id_uom_id_fkey" FOREIGN KEY ("uom_id") REFERENCES "core"."uom"("id") ON DELETE CASCADE;--> statement-breakpoint
-- Seed: countries, the default sales order type, units and their conversions,
-- the assistant's providers, models and agent.
INSERT INTO core.country (id, name) VALUES
  ('AD', 'Andorra'),
  ('AE', 'United Arab Emirates'),
  ('AF', 'Afghanistan'),
  ('AG', 'Antigua & Barbuda'),
  ('AI', 'Anguilla'),
  ('AL', 'Albania'),
  ('AM', 'Armenia'),
  ('AO', 'Angola'),
  ('AQ', 'Antarctica'),
  ('AR', 'Argentina'),
  ('AS', 'American Samoa'),
  ('AT', 'Austria'),
  ('AU', 'Australia'),
  ('AW', 'Aruba'),
  ('AX', 'Åland Islands'),
  ('AZ', 'Azerbaijan'),
  ('BA', 'Bosnia & Herzegovina'),
  ('BB', 'Barbados'),
  ('BD', 'Bangladesh'),
  ('BE', 'Belgium'),
  ('BF', 'Burkina Faso'),
  ('BG', 'Bulgaria'),
  ('BH', 'Bahrain'),
  ('BI', 'Burundi'),
  ('BJ', 'Benin'),
  ('BL', 'St. Barthélemy'),
  ('BM', 'Bermuda'),
  ('BN', 'Brunei'),
  ('BO', 'Bolivia'),
  ('BQ', 'Caribbean Netherlands'),
  ('BR', 'Brazil'),
  ('BS', 'Bahamas'),
  ('BT', 'Bhutan'),
  ('BV', 'Bouvet Island'),
  ('BW', 'Botswana'),
  ('BY', 'Belarus'),
  ('BZ', 'Belize'),
  ('CA', 'Canada'),
  ('CC', 'Cocos (Keeling) Islands'),
  ('CD', 'Congo - Kinshasa'),
  ('CF', 'Central African Republic'),
  ('CG', 'Congo - Brazzaville'),
  ('CH', 'Switzerland'),
  ('CI', 'Côte d’Ivoire'),
  ('CK', 'Cook Islands'),
  ('CL', 'Chile'),
  ('CM', 'Cameroon'),
  ('CN', 'China'),
  ('CO', 'Colombia'),
  ('CR', 'Costa Rica'),
  ('CU', 'Cuba'),
  ('CV', 'Cape Verde'),
  ('CW', 'Curaçao'),
  ('CX', 'Christmas Island'),
  ('CY', 'Cyprus'),
  ('CZ', 'Czechia'),
  ('DE', 'Germany'),
  ('DJ', 'Djibouti'),
  ('DK', 'Denmark'),
  ('DM', 'Dominica'),
  ('DO', 'Dominican Republic'),
  ('DZ', 'Algeria'),
  ('EC', 'Ecuador'),
  ('EE', 'Estonia'),
  ('EG', 'Egypt'),
  ('EH', 'Western Sahara'),
  ('ER', 'Eritrea'),
  ('ES', 'Spain'),
  ('ET', 'Ethiopia'),
  ('FI', 'Finland'),
  ('FJ', 'Fiji'),
  ('FK', 'Falkland Islands'),
  ('FM', 'Micronesia'),
  ('FO', 'Faroe Islands'),
  ('FR', 'France'),
  ('GA', 'Gabon'),
  ('GB', 'United Kingdom'),
  ('GD', 'Grenada'),
  ('GE', 'Georgia'),
  ('GF', 'French Guiana'),
  ('GG', 'Guernsey'),
  ('GH', 'Ghana'),
  ('GI', 'Gibraltar'),
  ('GL', 'Greenland'),
  ('GM', 'Gambia'),
  ('GN', 'Guinea'),
  ('GP', 'Guadeloupe'),
  ('GQ', 'Equatorial Guinea'),
  ('GR', 'Greece'),
  ('GS', 'South Georgia & South Sandwich Islands'),
  ('GT', 'Guatemala'),
  ('GU', 'Guam'),
  ('GW', 'Guinea-Bissau'),
  ('GY', 'Guyana'),
  ('HK', 'Hong Kong SAR China'),
  ('HM', 'Heard & McDonald Islands'),
  ('HN', 'Honduras'),
  ('HR', 'Croatia'),
  ('HT', 'Haiti'),
  ('HU', 'Hungary'),
  ('ID', 'Indonesia'),
  ('IE', 'Ireland'),
  ('IL', 'Israel'),
  ('IM', 'Isle of Man'),
  ('IN', 'India'),
  ('IO', 'British Indian Ocean Territory'),
  ('IQ', 'Iraq'),
  ('IR', 'Iran'),
  ('IS', 'Iceland'),
  ('IT', 'Italy'),
  ('JE', 'Jersey'),
  ('JM', 'Jamaica'),
  ('JO', 'Jordan'),
  ('JP', 'Japan'),
  ('KE', 'Kenya'),
  ('KG', 'Kyrgyzstan'),
  ('KH', 'Cambodia'),
  ('KI', 'Kiribati'),
  ('KM', 'Comoros'),
  ('KN', 'St. Kitts & Nevis'),
  ('KP', 'North Korea'),
  ('KR', 'South Korea'),
  ('KW', 'Kuwait'),
  ('KY', 'Cayman Islands'),
  ('KZ', 'Kazakhstan'),
  ('LA', 'Laos'),
  ('LB', 'Lebanon'),
  ('LC', 'St. Lucia'),
  ('LI', 'Liechtenstein'),
  ('LK', 'Sri Lanka'),
  ('LR', 'Liberia'),
  ('LS', 'Lesotho'),
  ('LT', 'Lithuania'),
  ('LU', 'Luxembourg'),
  ('LV', 'Latvia'),
  ('LY', 'Libya'),
  ('MA', 'Morocco'),
  ('MC', 'Monaco'),
  ('MD', 'Moldova'),
  ('ME', 'Montenegro'),
  ('MF', 'St. Martin'),
  ('MG', 'Madagascar'),
  ('MH', 'Marshall Islands'),
  ('MK', 'North Macedonia'),
  ('ML', 'Mali'),
  ('MM', 'Myanmar (Burma)'),
  ('MN', 'Mongolia'),
  ('MO', 'Macao SAR China'),
  ('MP', 'Northern Mariana Islands'),
  ('MQ', 'Martinique'),
  ('MR', 'Mauritania'),
  ('MS', 'Montserrat'),
  ('MT', 'Malta'),
  ('MU', 'Mauritius'),
  ('MV', 'Maldives'),
  ('MW', 'Malawi'),
  ('MX', 'Mexico'),
  ('MY', 'Malaysia'),
  ('MZ', 'Mozambique'),
  ('NA', 'Namibia'),
  ('NC', 'New Caledonia'),
  ('NE', 'Niger'),
  ('NF', 'Norfolk Island'),
  ('NG', 'Nigeria'),
  ('NI', 'Nicaragua'),
  ('NL', 'Netherlands'),
  ('NO', 'Norway'),
  ('NP', 'Nepal'),
  ('NR', 'Nauru'),
  ('NU', 'Niue'),
  ('NZ', 'New Zealand'),
  ('OM', 'Oman'),
  ('PA', 'Panama'),
  ('PE', 'Peru'),
  ('PF', 'French Polynesia'),
  ('PG', 'Papua New Guinea'),
  ('PH', 'Philippines'),
  ('PK', 'Pakistan'),
  ('PL', 'Poland'),
  ('PM', 'St. Pierre & Miquelon'),
  ('PN', 'Pitcairn Islands'),
  ('PR', 'Puerto Rico'),
  ('PS', 'Palestinian Territories'),
  ('PT', 'Portugal'),
  ('PW', 'Palau'),
  ('PY', 'Paraguay'),
  ('QA', 'Qatar'),
  ('RE', 'Réunion'),
  ('RO', 'Romania'),
  ('RS', 'Serbia'),
  ('RU', 'Russia'),
  ('RW', 'Rwanda'),
  ('SA', 'Saudi Arabia'),
  ('SB', 'Solomon Islands'),
  ('SC', 'Seychelles'),
  ('SD', 'Sudan'),
  ('SE', 'Sweden'),
  ('SG', 'Singapore'),
  ('SH', 'St. Helena'),
  ('SI', 'Slovenia'),
  ('SJ', 'Svalbard & Jan Mayen'),
  ('SK', 'Slovakia'),
  ('SL', 'Sierra Leone'),
  ('SM', 'San Marino'),
  ('SN', 'Senegal'),
  ('SO', 'Somalia'),
  ('SR', 'Suriname'),
  ('SS', 'South Sudan'),
  ('ST', 'São Tomé & Príncipe'),
  ('SV', 'El Salvador'),
  ('SX', 'Sint Maarten'),
  ('SY', 'Syria'),
  ('SZ', 'Eswatini'),
  ('TC', 'Turks & Caicos Islands'),
  ('TD', 'Chad'),
  ('TF', 'French Southern Territories'),
  ('TG', 'Togo'),
  ('TH', 'Thailand'),
  ('TJ', 'Tajikistan'),
  ('TK', 'Tokelau'),
  ('TL', 'Timor-Leste'),
  ('TM', 'Turkmenistan'),
  ('TN', 'Tunisia'),
  ('TO', 'Tonga'),
  ('TR', 'Türkiye'),
  ('TT', 'Trinidad & Tobago'),
  ('TV', 'Tuvalu'),
  ('TW', 'Taiwan'),
  ('TZ', 'Tanzania'),
  ('UA', 'Ukraine'),
  ('UG', 'Uganda'),
  ('UM', 'U.S. Outlying Islands'),
  ('US', 'United States'),
  ('UY', 'Uruguay'),
  ('UZ', 'Uzbekistan'),
  ('VA', 'Vatican City'),
  ('VC', 'St. Vincent & Grenadines'),
  ('VE', 'Venezuela'),
  ('VG', 'British Virgin Islands'),
  ('VI', 'U.S. Virgin Islands'),
  ('VN', 'Vietnam'),
  ('VU', 'Vanuatu'),
  ('WF', 'Wallis & Futuna'),
  ('WS', 'Samoa'),
  ('YE', 'Yemen'),
  ('YT', 'Mayotte'),
  ('ZA', 'South Africa'),
  ('ZM', 'Zambia'),
  ('ZW', 'Zimbabwe');
--> statement-breakpoint
INSERT INTO core.sales_order_type (id, description, active) VALUES
  ('00001', 'Default sales order type', true);
--> statement-breakpoint
INSERT INTO core.uom (id, name, description, kind) VALUES
  ('mg', 'milligram', NULL, 'weight'),
  ('g', 'gram', NULL, 'weight'),
  ('kg', 'kilogram', NULL, 'weight'),
  ('t', 'tonne', NULL, 'weight'),
  ('oz', 'ounce', NULL, 'weight'),
  ('lb', 'pound', NULL, 'weight'),
  ('ml', 'millilitre', NULL, 'volume'),
  ('cl', 'centilitre', NULL, 'volume'),
  ('l', 'litre', NULL, 'volume'),
  ('m3', 'cubic metre', NULL, 'volume'),
  ('mm', 'millimetre', NULL, 'length'),
  ('cm', 'centimetre', NULL, 'length'),
  ('m', 'metre', NULL, 'length'),
  ('km', 'kilometre', NULL, 'length'),
  ('m2', 'square metre', NULL, 'area'),
  ('pc', 'piece', NULL, 'count'),
  ('dz', 'dozen', NULL, 'count'),
  ('box', 'box', NULL, 'count'),
  ('pack', 'pack', NULL, 'count'),
  ('min', 'minute', NULL, 'time'),
  ('h', 'hour', NULL, 'time'),
  ('d', 'day', NULL, 'time');
--> statement-breakpoint
INSERT INTO core.uom_conversion (from_uom_id, to_uom_id, factor, id) VALUES
  ('mg', 'g', 1000.0000000000, 1),
  ('g', 'kg', 1000.0000000000, 2),
  ('kg', 't', 1000.0000000000, 3),
  ('g', 'oz', 28.3495231250, 4),
  ('g', 'lb', 453.5923700000, 5),
  ('ml', 'cl', 10.0000000000, 6),
  ('ml', 'l', 1000.0000000000, 7),
  ('l', 'm3', 1000.0000000000, 8),
  ('mm', 'cm', 10.0000000000, 9),
  ('cm', 'm', 100.0000000000, 10),
  ('m', 'km', 1000.0000000000, 11),
  ('pc', 'dz', 12.0000000000, 12),
  ('min', 'h', 60.0000000000, 13),
  ('h', 'd', 24.0000000000, 14);
--> statement-breakpoint
INSERT INTO core.assistant_provider (id, name, kind, base_url, api_key_env, enabled) VALUES
  (1, 'Anthropic', 'anthropic', NULL, 'ANTHROPIC_API_KEY', false),
  (2, 'Ollama (locale)', 'openai-compatible', 'http://localhost:11434/v1', NULL, false);
--> statement-breakpoint
INSERT INTO core.assistant_model (id, provider_id, model_id, label, supports_tools, options, enabled) VALUES
  (1, 1, 'claude-opus-5-5', 'Claude Opus 5.5', true, '{"reasoning": "low"}', false),
  (2, 2, 'qwen3:8b', 'Qwen3 8B (locale)', true, '{"reasoning": "none"}', false);
--> statement-breakpoint
INSERT INTO core.assistant_agent (id, name, description, system_prompt, tools, default_model_id, allow_model_override, enabled, audience) VALUES
  (1, 'Assistente vendite', 'Cerca clienti, ordini, attività e prodotti; propone nuovi clienti e attività.', 'Aiuti i commerciali: rispondi a domande su clienti, ordini, attività e prodotti, e proponi le modifiche che ti chiedono.', '["search_customers", "get_customer", "list_sales_orders", "get_sales_order", "list_activities", "get_activity", "list_products", "get_product", "propose_create_customer", "propose_update_customer", "propose_create_activity", "propose_close_activity", "propose_change_sales_order_status", "propose_create_sales_order"]', 2, true, false, 'everyone');
--> statement-breakpoint
SELECT setval('core.uom_conversion_id_seq', (SELECT max(id) FROM core.uom_conversion));
--> statement-breakpoint
SELECT setval('core.assistant_provider_id_seq', (SELECT max(id) FROM core.assistant_provider));
--> statement-breakpoint
SELECT setval('core.assistant_model_id_seq', (SELECT max(id) FROM core.assistant_model));
--> statement-breakpoint
SELECT setval('core.assistant_agent_id_seq', (SELECT max(id) FROM core.assistant_agent));
