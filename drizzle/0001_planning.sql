ALTER TABLE "schedules" ADD COLUMN "doing" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "room_members" ADD COLUMN "reminder" integer DEFAULT 10 NOT NULL;--> statement-breakpoint
ALTER TABLE "room_members" ADD COLUMN "sent" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "availability" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "autoBreak" boolean DEFAULT false NOT NULL;