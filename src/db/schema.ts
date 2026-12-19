import {
  pgTable as table,
  text,
  integer,
  boolean,
  bigint,
  uniqueIndex,
  index,
  primaryKey,
  jsonb,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
const id = () =>
  text()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());
const ms = () => bigint({ mode: "number" });
const time = () =>
  ms()
    .notNull()
    .$defaultFn(() => Date.now());
const flag = () => boolean().notNull().default(false);
const str = () => text().notNull().default("");
export const users = table("profiles", {
  id: id(),
  email: text().unique(),
  password: str(),
  username: text().notNull().unique(),
  name: text().notNull(),
  avatar: integer().notNull().default(0),
  zone: text().notNull().default("Asia/Tehran"),
  goal: integer().notNull().default(240),
  minutes: integer().notNull().default(25),
  visible: flag(),
  availability: flag(),
  autoBreak: flag(),
  notify: flag(),
  demo: flag(),
  seen: time(),
  created: time(),
}).enableRLS();
const uid = () =>
  text()
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });
export const logins = table("logins", {
  id: id(),
  user: uid(),
  expires: time(),
}).enableRLS();
export const subjects = table(
  "subjects",
  { id: id(), user: uid(), title: text().notNull() },
  (t) => [uniqueIndex().on(t.user, t.title)],
).enableRLS();
export const items = table(
  "schedules",
  {
    id: id(),
    user: uid(),
    title: text().notNull(),
    subject: str(),
    color: str(),
    notes: str(),
    task: flag(),
    doing: flag(),
    priority: integer().notNull(),
    time: time(),
    duration: integer().notNull(),
    done: flag(),
    reminder: integer().notNull(),
    sent: flag(),
  },
  (t) => [index().on(t.user, t.time)],
).enableRLS();
export const links = table(
  "friendships",
  { id: id(), user: uid(), target: uid(), status: text().notNull() },
  (t) => [
    uniqueIndex("pair").on(
      sql`least(${t.user},${t.target})`,
      sql`greatest(${t.user},${t.target})`,
    ),
  ],
).enableRLS();
export const rooms = table("study_rooms", {
  id: id(),
  host: uid(),
  title: text().notNull(),
  duration: integer().notNull(),
  start: time(),
  code: text().notNull().unique(),
  expires: time(),
}).enableRLS();
const rid = () => text().references(() => rooms.id, { onDelete: "cascade" });
export const members = table(
  "room_members",
  {
    user: uid(),
    room: rid().notNull(),
    ready: flag(),
    reminder: integer().notNull().default(10),
    sent: flag(),
    joined: time(),
  },
  (t) => [primaryKey({ columns: [t.user, t.room] })],
).enableRLS();
export const messages = table(
  "room_messages",
  {
    id: id(),
    room: rid().notNull(),
    user: uid(),
    text: text().notNull(),
    time: time(),
  },
  (t) => [index().on(t.room, t.time)],
).enableRLS();
export const sessions = table(
  "study_sessions",
  {
    id: id(),
    user: uid(),
    room: rid(),
    title: text().notNull(),
    start: time(),
    pause: ms(),
    paused: ms().notNull().default(0),
    duration: ms().notNull(),
    end: ms(),
    spent: ms().notNull().default(0),
  },
  (t) => [
    uniqueIndex("active_personal")
      .on(t.user)
      .where(sql`${t.end} is null and ${t.room} is null`),
    uniqueIndex("active_shared")
      .on(t.room)
      .where(sql`${t.end} is null`),
    index().on(t.user, t.start),
  ],
).enableRLS();
export const notices = table(
  "notifications",
  {
    id: id(),
    user: uid(),
    time: time(),
    text: text().notNull(),
    read: flag(),
    link: str(),
  },
  (t) => [index().on(t.user, t.time)],
).enableRLS();
export const pushes = table("push_subscriptions", {
  id: text().primaryKey(),
  user: uid(),
  data: jsonb().notNull(),
}).enableRLS();
export const signals = table("sync_signals", {
  user: uid().primaryKey(),
  time: time(),
}).enableRLS();
