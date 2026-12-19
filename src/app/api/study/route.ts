import { db } from "@/db";
import {
  users,
  links,
  items,
  members,
  messages,
  rooms,
  sessions,
  notices,
  subjects,
  pushes,
} from "@/db/schema";
import {
  auth,
  complete,
  digest,
  fail,
  notify,
  signal,
  sweep,
  transaction,
  subscribe,
  type User,
} from "@/db/service";
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  isNotNull,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { z } from "zod";
import { clock } from "@/model";
import { createClient } from "@supabase/supabase-js";
const response = (x: unknown, status = 200) => Response.json(x, { status });
const profile = {
  id: users.id,
  name: users.name,
  avatar: users.avatar,
  username: users.username,
  availability: users.availability,
  seen: users.seen,
  visible: users.visible,
};
const person = (p: Pick<User, keyof typeof profile>) => ({
  id: p.id,
  name: p.name,
  avatar: p.avatar,
  username: p.username,
  online: p.visible && Date.now() - p.seen < 65000,
});
const relations = (u: string) => or(eq(links.user, u), eq(links.target, u));
const mine = async (u: string) => db.select().from(links).where(relations(u));
const other = (u: string, r: typeof links.$inferSelect) =>
  r.user === u ? r.target : r.user;
async function snapshot(me: User) {
  const u = me.id,
    now = Date.now();
  if (now - me.seen > 24000)
    await db.update(users).set({ seen: now }).where(eq(users.id, u));
  await sweep(u);
  const rel = await mine(u),
    ids = rel.filter((r) => r.status === "friend").map((r) => other(u, r)),
    requests = rel
      .filter((r) => r.status === "pending" && r.target === u)
      .map((r) => r.user);
  const roomList = await db
    .select({ r: rooms })
    .from(rooms)
    .innerJoin(members, eq(members.room, rooms.id))
    .where(eq(members.user, u));
  const rr = roomList.map((x) => x.r.id);
  const [people, participants, active, history, plans, alerts, chat, subs] =
    await Promise.all([
      db
        .select(profile)
        .from(users)
        .where(inArray(users.id, [...ids, ...requests])),
      db
        .select({ p: profile, m: members })
        .from(members)
        .innerJoin(users, eq(users.id, members.user))
        .where(inArray(members.room, rr)),
      db
        .select()
        .from(sessions)
        .where(
          and(
            isNull(sessions.end),
            or(inArray(sessions.user, [u, ...ids]), inArray(sessions.room, rr)),
          ),
        ),
      db
        .select()
        .from(sessions)
        .where(
          and(
            eq(sessions.user, u),
            isNotNull(sessions.end),
            sql`${sessions.spent}>0`,
          ),
        )
        .orderBy(desc(sessions.end))
        .limit(1500),
      db.select().from(items).where(eq(items.user, u)).orderBy(asc(items.time)),
      db
        .select()
        .from(notices)
        .where(eq(notices.user, u))
        .orderBy(desc(notices.time))
        .limit(100),
      db
        .select()
        .from(messages)
        .where(inArray(messages.room, rr))
        .orderBy(desc(messages.time))
        .limit(150),
      db.select().from(subjects).where(eq(subjects.user, u)),
    ]);
  const { email, password, ...safe } = me;
  void email;
  void password;
  return {
    me: safe,
    now: Date.now(),
    items: plans,
    history,
    session: active.find((s) => s.user === u && !s.room),
    friends: people
      .filter((p) => ids.includes(p.id))
      .map((p) => ({
        ...person(p),
        availability: p.availability,
        session: p.visible
          ? active.find((s) => s.user === p.id && !s.room)
          : undefined,
      })),
    requests: people.filter((p) => requests.includes(p.id)).map(person),
    sent: rel
      .filter((r) => r.status === "pending" && r.user === u)
      .map((r) => r.target),
    rooms: roomList.map(({ r }) => ({
      ...r,
      reminder:
        participants.find((x) => x.m.room === r.id && x.m.user === u)?.m
          .reminder ?? -1,
      code: r.host === u ? r.code : "",
      session: active.find((s) => s.room === r.id),
      people: participants
        .filter((x) => x.m.room === r.id)
        .map((x) => ({ ...person(x.p), ready: x.m.ready })),
    })),
    messages: chat.reverse(),
    notices: alerts,
    subjects: subs.map((s) => s.title),
  };
}
const rates = new Map<string, number[]>();
export async function POST(req: Request) {
  try {
    const origin = req.headers.get("origin");
    if (
      (origin &&
        new URL(origin).host !== req.headers.get("host") &&
        new URL(origin).host !== req.headers.get("x-forwarded-host")) ||
      !req.headers.get("content-type")?.includes("application/json")
    )
      return response({}, 403);
    const body = await req.text();
    if (body.length > 16000) return response({}, 413);
    const b = JSON.parse(body),
      a = z.string().parse(b.action),
      now = Date.now();
    if (["login", "register", "demo"].includes(a)) {
      const k =
          req.headers.get("x-real-ip") ||
          req.headers.get("x-forwarded-for") ||
          "local",
        times = (rates.get(k) || []).filter((t) => now - t < 60000);
      if (times.length >= 20) fail("یک دقیقه دیگه امتحان کن.");
      rates.set(k, [...times, now]);
    }
    const me = await auth(b, req.headers.get("authorization"));
    if (a === "logout") return response({ ok: true });
    if (!me) return response({ error: "لطفاً وارد حساب شو." }, 401);
    const u = me.id;
    if (["state", "register", "login", "demo"].includes(a))
      return response(await snapshot(me));
    const text = (v: unknown, max = 80) =>
        z.string().trim().min(1).max(max).parse(v),
      num = (v: unknown, max = 1440, min = 0) =>
        z.number().int().min(min).max(max).parse(v),
      id = z
        .string()
        .max(100)
        .parse(b.id ?? ""),
      room = z
        .string()
        .max(100)
        .parse(b.room ?? ""),
      locked = "دسترسی به این بخش نداری.";
    if (
      ["request", "invite", "chat", "create", "free", "item", "start"].includes(
        a,
      )
    ) {
      const key = "actions:" + u,
        previous = (rates.get(key) || []).filter((t) => now - t < 60000);
      if (previous.length >= 45) fail("کمی صبر کن و دوباره امتحان کن.");
      rates.set(key, [...previous, now]);
    }
    if (
      a === "deleteAccount" &&
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      !me.demo
    ) {
      const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!key) fail("کلید مدیریت حساب تنظیم نشده.");
      const { error } = await createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        key,
      ).auth.admin.deleteUser(u);
      if (error) fail("حذف حساب انجام نشد.");
    }
    const result = await transaction(async (tx) => {
      if (a === "free") {
        const [rel] = await tx
          .select()
          .from(links)
          .where(and(relations(u), relations(id), eq(links.status, "friend")));
        const [peer] = await tx.select().from(users).where(eq(users.id, id));
        if (!rel || !peer?.availability || id === u) fail(locked);
        const plans = await tx
          .select({ time: items.time, duration: items.duration })
          .from(items)
          .where(
            and(
              inArray(items.user, [u, id]),
              eq(items.done, false),
              sql`${items.time} between ${now - 86400000} and ${now + 4 * 86400000}`,
            ),
          );
        const groups = await tx
          .select({ time: rooms.start, duration: rooms.duration })
          .from(rooms)
          .innerJoin(members, eq(rooms.id, members.room))
          .where(inArray(members.user, [u, id]));
        for (
          let t = Math.ceil(now / 1800000) * 1800000;
          t < now + 3 * 86400000;
          t += 1800000
        ) {
          if (
            ![me.zone, peer.zone].every((z) => {
              const h = +clock(t, z).slice(0, 2);
              return h >= 8 && h < 21;
            })
          )
            continue;
          if (
            ![...plans, ...groups].some(
              (x) => x.time < t + 1800000 && x.time + x.duration * 60000 > t,
            )
          )
            return { time: t };
        }
        fail("در سه روز آینده زمان مشترکی پیدا نشد.");
      } else if (a === "profile") {
        const zone = text(b.zone);
        new Intl.DateTimeFormat("fa", { timeZone: zone });
        await tx
          .update(users)
          .set({
            name: text(b.name, 35),
            username: me.demo
              ? me.username
              : z
                  .string()
                  .regex(/^[a-z0-9_]{3,24}$/)
                  .parse(b.username),
            zone,
            avatar: num(b.avatar, 8),
            goal: num(b.goal, 1440, 1),
            minutes: num(b.minutes, 240, 1),
            availability: b.availability === true,
            autoBreak: b.autoBreak === true,
            visible: b.visible === true,
            notify: b.notify === true,
          })
          .where(eq(users.id, u));
      } else if (a === "deleteAccount") {
        await tx.delete(users).where(eq(users.id, u));
        return;
      } else if (a === "unsubscribe") {
        await tx
          .delete(pushes)
          .where(
            and(
              eq(pushes.user, u),
              eq(pushes.id, digest(text(b.endpoint, 4000))),
            ),
          );
      } else if (a === "subscribe") {
        const sub = z
          .object({
            endpoint: z
              .string()
              .url()
              .regex(
                /^https:\/\/(fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com)\//,
              ),
            keys: z.object({ p256dh: z.string(), auth: z.string() }),
          })
          .parse(b.data);
        await tx
          .insert(pushes)
          .values({ id: digest(sub.endpoint), user: u, data: sub })
          .onConflictDoNothing();
      } else if (a === "read")
        await tx.update(notices).set({ read: true }).where(eq(notices.user, u));
      else if (a === "subject")
        await tx.insert(subjects).values({ user: u, title: text(b.title) });
      else if (
        a === "stage" ||
        a === "item" ||
        a === "done" ||
        a === "remove"
      ) {
        const owned = and(eq(items.id, id), eq(items.user, u));
        if (a === "stage")
          await tx
            .update(items)
            .set({ doing: b.stage === 1, done: b.stage === 2 })
            .where(owned);
        else if (a === "remove") await tx.delete(items).where(owned);
        else if (a === "done")
          await tx
            .update(items)
            .set({ done: sql`not ${items.done}` })
            .where(owned);
        else {
          const data = {
            title: text(b.title),
            subject: text(b.subject),
            notes: z.string().max(500).parse(b.notes),
            color: z
              .string()
              .regex(/^#[\da-f]{6}$/i)
              .parse(b.color),
            task: b.task === true,
            time: num(b.time, 4102444800000),
            duration: num(b.duration, 720, 1),
            priority: num(b.priority, 3),
            reminder: num(b.reminder, 60, -1),
            sent: false,
          };
          if (id) await tx.update(items).set(data).where(owned);
          else await tx.insert(items).values({ ...data, user: u });
        }
      } else if (["request", "accept", "unfriend", "block"].includes(a)) {
        if (me.demo) fail("برای ارتباط با دوستان حساب بساز.");
        const [p] = await tx
          .select()
          .from(users)
          .where(
            and(
              a === "request"
                ? eq(users.username, text(b.username).toLowerCase())
                : eq(users.id, id),
              ne(users.id, u),
              eq(users.demo, false),
            ),
          );
        if (!p) fail("کاربری با این نام پیدا نشد.");
        const pair = and(relations(u), relations(p.id));
        const [r] = await tx.select().from(links).where(pair).for("update");
        if (r?.status === "block") fail(locked);
        if (a === "request") {
          if (r) fail("این ارتباط قبلاً ثبت شده.");
          await tx
            .insert(links)
            .values({ user: u, target: p.id, status: "pending" });
          await notify(
            tx,
            p.id,
            me.name + " درخواست دوستی فرستاد.",
            "/friends",
          );
        }
        if (a === "accept" && r?.target === u && r.status === "pending") {
          await tx.update(links).set({ status: "friend" }).where(pair);
          await notify(
            tx,
            p.id,
            me.name + " درخواست دوستی رو پذیرفت.",
            "/friends",
          );
        }
        if (a === "unfriend" || a === "block") {
          await tx.delete(links).where(pair);
          if (a === "block") {
            await tx
              .insert(links)
              .values({ user: u, target: p.id, status: "block" });
            const shared = await tx
              .select({ room: members.room })
              .from(members)
              .where(eq(members.user, u));
            for (const x of shared) {
              const [r] = await tx
                .select()
                .from(rooms)
                .where(eq(rooms.id, x.room));
              const [both] = await tx
                .select()
                .from(members)
                .where(and(eq(members.user, p.id), eq(members.room, x.room)));
              if (both)
                await tx
                  .delete(members)
                  .where(
                    and(
                      eq(members.room, x.room),
                      eq(members.user, r.host === u ? p.id : u),
                    ),
                  );
            }
          }
          await signal(tx, p.id);
        }
      } else if (a === "create") {
        const [r] = await tx
          .insert(rooms)
          .values({
            host: u,
            title: text(b.title),
            duration: num(b.duration, 240, 1),
            start: num(b.start, 4102444800000),
            code: crypto.randomUUID(),
            expires: now + 604800000,
          })
          .returning();
        await tx.insert(members).values({ room: r.id, user: u, ready: true });
        return { id: r.id };
      } else if (a === "join") {
        const [r] = await tx
          .select()
          .from(rooms)
          .where(eq(rooms.code, text(b.code)))
          .for("update");
        if (!r || r.expires < now) fail("دعوت‌نامه نامعتبر یا منقضی شده.");
        const peers = await tx
          .select()
          .from(members)
          .where(eq(members.room, r.id));
        const blocked = await tx
          .select()
          .from(links)
          .where(and(relations(u), eq(links.status, "block")));
        if (peers.some((p) => blocked.some((l) => other(u, l) === p.user)))
          fail(locked);
        if (!peers.some((p) => p.user === u)) {
          await tx.insert(members).values({ room: r.id, user: u });
          await notify(
            tx,
            r.host,
            me.name + " وارد اتاق شد.",
            "/rooms/" + r.id,
          );
        }
        return { id: r.id };
      } else {
        let host = u,
          title = "",
          duration = 0;
        const peers = room
          ? await tx.select().from(members).where(eq(members.room, room))
          : [];
        if (room) {
          if (!peers.some((p) => p.user === u)) fail(locked);
          const [r] = await tx
            .select()
            .from(rooms)
            .where(eq(rooms.id, room))
            .for("update");
          host = r.host;
          title = r.title;
          duration = r.duration;
          if (a === "remind")
            await tx
              .update(members)
              .set({ reminder: num(b.reminder, 60, -1), sent: false })
              .where(and(eq(members.user, u), eq(members.room, room)));
          else if (a === "chat")
            await tx
              .insert(messages)
              .values({ user: u, room, text: text(b.text, 500) });
          else if (a === "ready" || a === "leave") {
            const where = and(eq(members.room, room), eq(members.user, u));
            if (a === "ready")
              await tx
                .update(members)
                .set({ ready: sql`not ${members.ready}` })
                .where(where);
            else if (host === u)
              await tx.delete(rooms).where(eq(rooms.id, room));
            else await tx.delete(members).where(where);
          } else if (host !== u) fail(locked);
          if (a === "invite") {
            const [friend] = await tx
              .select()
              .from(links)
              .where(
                and(relations(u), relations(id), eq(links.status, "friend")),
              );
            if (!friend || id === u) fail(locked);
            await notify(
              tx,
              id,
              me.name + " تو رو به «" + title + "» دعوت کرد.",
              "/invite/" + r.code,
            );
          }
          for (const p of peers) await signal(tx, p.user);
        } else if (
          !["start", "pause", "resume", "stop", "reset", "extend"].includes(a)
        )
          fail(locked);
        if (
          ["start", "pause", "resume", "stop", "reset", "extend"].includes(a)
        ) {
          const [s] = await tx
            .select()
            .from(sessions)
            .where(
              and(
                eq(sessions.user, u),
                room ? eq(sessions.room, room) : isNull(sessions.room),
                isNull(sessions.end),
              ),
            )
            .for("update");
          if (a === "start") {
            if (s) fail("زمان‌سنج در حال اجراست.");
            const mins = room ? duration : num(b.duration, 240);
            await tx.insert(sessions).values({
              user: u,
              room: room || null,
              title: room ? title : text(b.title),
              duration: mins * 60000,
              start: now + (room ? 3000 : 0),
            });
          } else if (s && s.id === id) {
            const where = eq(sessions.id, s.id);
            if (
              a === "stop" ||
              a === "reset" ||
              (s.duration > 0 &&
                s.duration <= now - s.start - s.paused &&
                !s.pause)
            )
              await complete(tx, s, now, a === "reset");
            else if (a === "pause" && !s.pause && s.start <= now)
              await tx.update(sessions).set({ pause: now }).where(where);
            else if (a === "resume" && s.pause)
              await tx
                .update(sessions)
                .set({ pause: null, paused: s.paused + now - s.pause })
                .where(where);
            else if (a === "extend" && s.duration)
              await tx
                .update(sessions)
                .set({ duration: s.duration + 300000 })
                .where(where);
          }
          if (!room && me.visible) {
            for (const l of await tx
              .select()
              .from(links)
              .where(and(relations(u), eq(links.status, "friend")))) {
              const target = other(u, l);
              const [p] = await tx
                .select()
                .from(users)
                .where(eq(users.id, target));
              if (a === "start" && p.notify)
                await notify(
                  tx,
                  target,
                  me.name + " مطالعه‌ی " + b.title + " رو شروع کرد.",
                  "/friends",
                );
              else await signal(tx, target);
            }
          }
        }
      }
      if (a !== "deleteAccount") await signal(tx, u);
    });
    return response(result || { ok: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    const duplicate =
      (e as { cause?: { code?: string } })?.cause?.code === "23505";
    if (!duplicate && !msg.startsWith("fa:") && !(e instanceof z.ZodError))
      console.error("study error", msg.slice(0, 90));
    return response(
      {
        error: duplicate
          ? "این مورد قبلاً ثبت شده."
          : msg.startsWith("fa:")
            ? msg.slice(3)
            : "اطلاعات رو بررسی کن و دوباره تلاش کن.",
      },
      400,
    );
  }
}

// Cookie-authenticated single-process fallback. Serverless deployments use Supabase instead.
export async function GET(req: Request) {
  if (process.env.VERCEL || process.env.NEXT_PUBLIC_SUPABASE_URL)
    return new Response(null, { status: 204 });
  const me = await auth({ action: "state" }, null);
  if (!me || me.demo) return new Response(null, { status: 204 });
  let dispose = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      let closed = false;
      const write = (text: string) => {
        if (!closed) controller.enqueue(encoder.encode(text));
      };
      const off = subscribe(me.id, () => write("data: refresh\n\n"));
      const pulse = setInterval(() => write(": alive\n\n"), 15000);
      const stop = setTimeout(() => {
        dispose();
        controller.close();
      }, 240000);
      dispose = () => {
        closed = true;
        off();
        clearInterval(pulse);
        clearTimeout(stop);
        req.signal.removeEventListener("abort", dispose);
      };
      req.signal.addEventListener("abort", dispose, { once: true });
      write("retry: 2500\n\n");
    },
    cancel() {
      dispose();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
