import { db } from "@/db";
import {
  users,
  logins,
  items,
  sessions,
  notices,
  pushes,
  signals,
  members,
  subjects,
  rooms,
} from "./schema";
import { and, eq, gt, isNull, sql, or, inArray } from "drizzle-orm";
import { createHash, scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { colors, day, local, elapsed } from "@/model";
import { createClient } from "@supabase/supabase-js";
import * as webpush from "web-push";
import { z } from "zod";
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type User = typeof users.$inferSelect;
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export function fail(msg: string): never {
  throw new Error("fa:" + msg);
}
const derive = async (p: string, salt: string) =>
  (await promisify(scrypt)(p, salt, 64)) as Buffer;
const supa = process.env.NEXT_PUBLIC_SUPABASE_URL;
export async function auth(
  b: Record<string, unknown>,
  authorization: string | null,
) {
  const jar = await cookies(),
    key = digest(jar.get("study")?.value || ""),
    now = Date.now();
  if (b.action === "logout") {
    await db.delete(logins).where(eq(logins.id, key));
    jar.delete("study");
    return;
  }
  let u: User | undefined;
  if (supa && authorization?.startsWith("Bearer ")) {
    const {
      data: { user },
    } = await createClient(
      supa,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    ).auth.getUser(authorization.slice(7));
    if (!user?.email) return;
    await db
      .insert(users)
      .values({
        id: user.id,
        email: user.email,
        name: user.user_metadata.name?.toString().slice(0, 35) || "دانشجو",
        username: "s" + user.id.slice(0, 12),
      })
      .onConflictDoNothing();
    return (await db.select().from(users).where(eq(users.id, user.id)))[0];
  }
  if (b.action === "register" || b.action === "login") {
    if (supa) fail("ورود از طریق سوپابیس انجام می‌شه.");
    const email = z.string().email().max(180).parse(b.email).toLowerCase(),
      pw = z.string().min(8).max(128).parse(b.password);
    if (b.action === "register") {
      const salt = randomBytes(20).toString("hex"),
        password = salt + ":" + (await derive(pw, salt)).toString("hex");
      [u] = await db
        .insert(users)
        .values({
          email,
          password,
          name: z.string().trim().min(1).max(35).parse(b.name),
          username: z
            .string()
            .regex(/^[a-z0-9_]{3,24}$/)
            .parse(b.username),
        })
        .returning();
    } else {
      [u] = await db.select().from(users).where(eq(users.email, email));
      const [s, h] = (u?.password || "x:").split(":");
      const result = await derive(pw, s);
      if (!h || !timingSafeEqual(result, Buffer.from(h, "hex")))
        fail("ایمیل یا رمز عبور درست نیست.");
    }
  } else {
    const [row] = await db
      .select({ u: users })
      .from(logins)
      .innerJoin(users, eq(users.id, logins.user))
      .where(and(eq(logins.id, key), gt(logins.expires, now)));
    if (row || b.action !== "demo" || process.env.DISABLE_DEMO === "true")
      return row?.u;
    u = await db.transaction(async (tx) => {
      const [me] = await tx
        .insert(users)
        .values({
          demo: true,
          name: "امیر رضایی",
          username: "demo_" + crypto.randomUUID(),
        })
        .returning();
      const user = me.id;
      const names = ["ریاضی", "فیزیک", "زبان انگلیسی", "شیمی", "زیست‌شناسی"];
      await tx.insert(subjects).values(names.map((title) => ({ user, title })));
      await tx.insert(items).values(
        [
          "حل تمرین‌های مشتق",
          "مرور قوانین نیوتن",
          "مطالعه واژگان زبان",
          "تست شیمی آلی",
          "مرور فصل دوم",
        ].map((title, i) => ({
          user,
          title,
          subject: names[i],
          color: colors[i],
          time: local(
            day(now, me.zone),
            ["08:00", "10:30", "14:00", "16:30", "19:00"][i],
            me.zone,
          ),
          duration: [90, 60, 45, 60, 30][i],
          priority: 2,
          task: true,
          done: i < 2,
          reminder: -1,
        })),
      );
      await tx.insert(sessions).values(
        [45, 50, 30, 25, 200, 105, 170, 135, 215, 90, 130].map((m, i) => ({
          user,
          title: names[i % 5],
          start: now - Math.max(i - 3, 0) * 86400000 - (i + 1) * 3600000,
          end:
            now - Math.max(i - 3, 0) * 86400000 - (i + 1) * 3600000 + m * 60000,
          spent: m * 60000,
          duration: m * 60000,
        })),
      );
      return me;
    });
  }
  if (!u) return;
  const token = randomBytes(32).toString("hex");
  await db
    .insert(logins)
    .values({ id: digest(token), user: u.id, expires: now + 2592000000 });
  const secure =
    process.env.NODE_ENV === "production" && process.env.COOKIE_HTTP !== "true";
  jar.set("study", token, {
    httpOnly: true,
    sameSite: secure ? "none" : "lax",
    partitioned: secure,
    secure,
    maxAge: 2592000,
    path: "/",
  });
  return u;
}
// Only invalidate after commit. The local event carries no identity or study data.
const changed = new WeakMap<Tx, Set<string>>();
const listeners = new Map<string, Set<() => void>>();
export function subscribe(user: string, callback: () => void) {
  const group = listeners.get(user) || new Set<() => void>();
  group.add(callback);
  listeners.set(user, group);
  return () => {
    group.delete(callback);
    if (!group.size) listeners.delete(user);
  };
}
export async function transaction<T>(work: (tx: Tx) => Promise<T>) {
  const affected = new Set<string>();
  const result = await db.transaction((tx) => {
    changed.set(tx, affected);
    return work(tx);
  });
  for (const user of affected) listeners.get(user)?.forEach((send) => send());
  return result;
}
export async function signal(tx: Tx, user: string) {
  changed.get(tx)?.add(user);
  await tx
    .insert(signals)
    .values({ user })
    .onConflictDoUpdate({ target: signals.user, set: { time: Date.now() } });
}
export async function notify(tx: Tx, user: string, text: string, link = "") {
  const [n] = await tx.insert(notices).values({ user, text, link }).returning();
  await signal(tx, user);
  return n;
}
export async function complete(
  tx: Tx,
  s: typeof sessions.$inferSelect,
  now: number,
  reset = false,
) {
  const spent = reset ? 0 : elapsed(s, now);
  const [closed] = await tx
    .update(sessions)
    .set({ end: now, spent })
    .where(and(eq(sessions.id, s.id), isNull(sessions.end)))
    .returning();
  if (!closed) return;
  if (s.room) {
    for (const m of await tx
      .select()
      .from(members)
      .where(eq(members.room, s.room))) {
      if (m.user !== s.user && spent > 0)
        await tx.insert(sessions).values({
          user: m.user,
          title: s.title,
          start: Math.max(m.joined, s.start),
          duration: s.duration,
          spent: Math.max(0, Math.min(spent, now - m.joined)),
          end: now,
        });
      await signal(tx, m.user);
    }
  }
  if (spent)
    return notify(
      tx,
      s.user,
      s.title === "استراحت"
        ? "استراحت تموم شد. آماده‌ای؟"
        : "جلسه «" + s.title + "» تموم شد. وقت یه استراحته!",
      "/focus",
    );
}
export async function sweep(user?: string) {
  const now = Date.now();
  const alerts = await transaction(async (tx) => {
    const due = await tx
      .update(items)
      .set({ sent: true })
      .where(
        and(
          user ? eq(items.user, user) : undefined,
          eq(items.done, false),
          eq(items.sent, false),
          sql`${items.reminder}>=0 and ${items.time}-${items.reminder}*60000<=${now}`,
        ),
      )
      .returning();
    const result = [];
    const reminders = await tx
      .select({ room: rooms, m: members })
      .from(members)
      .innerJoin(rooms, eq(rooms.id, members.room))
      .where(
        and(
          user ? eq(members.user, user) : undefined,
          eq(members.sent, false),
          sql`${members.reminder}>=0 and ${rooms.start}-${members.reminder}*60000<=${now}`,
        ),
      );
    for (const { room, m } of reminders) {
      const [claim] = await tx
        .update(members)
        .set({ sent: true })
        .where(
          and(
            eq(members.user, m.user),
            eq(members.room, m.room),
            eq(members.sent, false),
          ),
        )
        .returning();
      if (claim && room.start > now && room.start > m.joined)
        result.push(
          await notify(
            tx,
            m.user,
            "جلسه «" + room.title + "» به‌زودی شروع می‌شه.",
            "/rooms/" + room.id,
          ),
        );
      else if (
        claim &&
        room.start <= now &&
        room.start > now - 60000 &&
        room.start > m.joined
      )
        result.push(
          await notify(
            tx,
            m.user,
            "وقت شروع «" + room.title + "» است.",
            "/rooms/" + room.id,
          ),
        );
    }
    for (const i of due)
      if (i.time > now - 3600000)
        result.push(
          await notify(tx, i.user, "یادآوری: " + i.title, "/planner"),
        );
    for (const s of await tx
      .select()
      .from(sessions)
      .where(
        and(
          user
            ? or(
                eq(sessions.user, user),
                inArray(
                  sessions.room,
                  tx
                    .select({ id: members.room })
                    .from(members)
                    .where(eq(members.user, user)),
                ),
              )
            : undefined,
          isNull(sessions.end),
          isNull(sessions.pause),
          sql`${sessions.duration}>0 and ${sessions.start}+${sessions.duration}+${sessions.paused}<=${now}`,
        ),
      )) {
      const n = await complete(tx, s, s.start + s.duration + s.paused);
      if (n) {
        result.push(n);
        if (!s.room && s.title !== "استراحت") {
          const [p] = await tx
            .select({ auto: users.autoBreak })
            .from(users)
            .where(eq(users.id, s.user));
          const start = s.start + s.duration + s.paused,
            duration =
              s.duration >= 5400000
                ? 900000
                : s.duration >= 3000000
                  ? 600000
                  : 300000;
          if (p.auto && start + duration > now)
            await tx
              .insert(sessions)
              .values({ user: s.user, title: "استراحت", duration, start })
              .onConflictDoNothing();
        }
      }
    }
    return result;
  });
  const {
    VAPID_PRIVATE_KEY: priv,
    NEXT_PUBLIC_VAPID_KEY: pub,
    VAPID_CONTACT: contact,
  } = process.env;
  if (priv && pub && contact) {
    webpush.setVapidDetails(contact, pub, priv);
    for (const n of alerts)
      for (const sub of await db
        .select()
        .from(pushes)
        .where(eq(pushes.user, n.user)))
        try {
          await webpush.sendNotification(
            sub.data as webpush.PushSubscription,
            JSON.stringify(n),
            { timeout: 4000 },
          );
        } catch (e) {
          if ((e as { statusCode: number }).statusCode === 410)
            await db.delete(pushes).where(eq(pushes.id, sub.id));
        }
  }
}
