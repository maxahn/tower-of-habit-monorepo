ALTER TABLE "towers" ADD COLUMN "shield_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "memberships" DROP COLUMN "voluntary_absence_days_used";--> statement-breakpoint
ALTER TABLE "towers" ADD CONSTRAINT "towers_shield_count_range" CHECK ("towers"."shield_count" >= 0 AND "towers"."shield_count" <= 3);