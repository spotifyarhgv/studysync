CREATE TABLE "schedules" (
	"id" text PRIMARY KEY NOT NULL,
	"user" text NOT NULL,
	"title" text NOT NULL,
	"subject" text DEFAULT '' NOT NULL,
	"color" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"task" boolean DEFAULT false NOT NULL,
	"priority" integer NOT NULL,
	"time" bigint NOT NULL,
	"duration" integer NOT NULL,
	"done" boolean DEFAULT false NOT NULL,
	"reminder" integer NOT NULL,
	"sent" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "schedules" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "friendships" (
	"id" text PRIMARY KEY NOT NULL,
	"user" text NOT NULL,
	"target" text NOT NULL,
	"status" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "friendships" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "logins" (
	"id" text PRIMARY KEY NOT NULL,
	"user" text NOT NULL,
	"expires" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "logins" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "room_members" (
	"user" text NOT NULL,
	"room" text NOT NULL,
	"ready" boolean DEFAULT false NOT NULL,
	"joined" bigint NOT NULL,
	CONSTRAINT "room_members_user_room_pk" PRIMARY KEY("user","room")
);
--> statement-breakpoint
ALTER TABLE "room_members" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "room_messages" (
	"id" text PRIMARY KEY NOT NULL,
	"room" text NOT NULL,
	"user" text NOT NULL,
	"text" text NOT NULL,
	"time" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "room_messages" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"user" text NOT NULL,
	"time" bigint NOT NULL,
	"text" text NOT NULL,
	"read" boolean DEFAULT false NOT NULL,
	"link" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "push_subscriptions" (
	"id" text PRIMARY KEY NOT NULL,
	"user" text NOT NULL,
	"data" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "push_subscriptions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "study_rooms" (
	"id" text PRIMARY KEY NOT NULL,
	"host" text NOT NULL,
	"title" text NOT NULL,
	"duration" integer NOT NULL,
	"start" bigint NOT NULL,
	"code" text NOT NULL,
	"expires" bigint NOT NULL,
	CONSTRAINT "study_rooms_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "study_rooms" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "study_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user" text NOT NULL,
	"room" text,
	"title" text NOT NULL,
	"start" bigint NOT NULL,
	"pause" bigint,
	"paused" bigint DEFAULT 0 NOT NULL,
	"duration" bigint NOT NULL,
	"end" bigint,
	"spent" bigint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "study_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sync_signals" (
	"user" text PRIMARY KEY NOT NULL,
	"time" bigint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "sync_signals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "subjects" (
	"id" text PRIMARY KEY NOT NULL,
	"user" text NOT NULL,
	"title" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "subjects" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text,
	"password" text DEFAULT '' NOT NULL,
	"username" text NOT NULL,
	"name" text NOT NULL,
	"avatar" integer DEFAULT 0 NOT NULL,
	"zone" text DEFAULT 'Asia/Tehran' NOT NULL,
	"goal" integer DEFAULT 240 NOT NULL,
	"minutes" integer DEFAULT 25 NOT NULL,
	"visible" boolean DEFAULT false NOT NULL,
	"notify" boolean DEFAULT false NOT NULL,
	"demo" boolean DEFAULT false NOT NULL,
	"seen" bigint NOT NULL,
	"created" bigint NOT NULL,
	CONSTRAINT "profiles_email_unique" UNIQUE("email"),
	CONSTRAINT "profiles_username_unique" UNIQUE("username")
);
--> statement-breakpoint
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "schedules" ADD CONSTRAINT "schedules_user_profiles_id_fk" FOREIGN KEY ("user") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_user_profiles_id_fk" FOREIGN KEY ("user") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friendships" ADD CONSTRAINT "friendships_target_profiles_id_fk" FOREIGN KEY ("target") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logins" ADD CONSTRAINT "logins_user_profiles_id_fk" FOREIGN KEY ("user") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_members" ADD CONSTRAINT "room_members_user_profiles_id_fk" FOREIGN KEY ("user") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_members" ADD CONSTRAINT "room_members_room_study_rooms_id_fk" FOREIGN KEY ("room") REFERENCES "public"."study_rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_messages" ADD CONSTRAINT "room_messages_room_study_rooms_id_fk" FOREIGN KEY ("room") REFERENCES "public"."study_rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_messages" ADD CONSTRAINT "room_messages_user_profiles_id_fk" FOREIGN KEY ("user") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_profiles_id_fk" FOREIGN KEY ("user") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_profiles_id_fk" FOREIGN KEY ("user") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_rooms" ADD CONSTRAINT "study_rooms_host_profiles_id_fk" FOREIGN KEY ("host") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_user_profiles_id_fk" FOREIGN KEY ("user") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_room_study_rooms_id_fk" FOREIGN KEY ("room") REFERENCES "public"."study_rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_signals" ADD CONSTRAINT "sync_signals_user_profiles_id_fk" FOREIGN KEY ("user") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_user_profiles_id_fk" FOREIGN KEY ("user") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "schedules_user_time_index" ON "schedules" USING btree ("user","time");--> statement-breakpoint
CREATE UNIQUE INDEX "pair" ON "friendships" USING btree (least("user","target"),greatest("user","target"));--> statement-breakpoint
CREATE INDEX "room_messages_room_time_index" ON "room_messages" USING btree ("room","time");--> statement-breakpoint
CREATE INDEX "notifications_user_time_index" ON "notifications" USING btree ("user","time");--> statement-breakpoint
CREATE UNIQUE INDEX "active_personal" ON "study_sessions" USING btree ("user") WHERE "study_sessions"."end" is null and "study_sessions"."room" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "active_shared" ON "study_sessions" USING btree ("room") WHERE "study_sessions"."end" is null;--> statement-breakpoint
CREATE INDEX "study_sessions_user_start_index" ON "study_sessions" USING btree ("user","start");--> statement-breakpoint
CREATE UNIQUE INDEX "subjects_user_title_index" ON "subjects" USING btree ("user","title");