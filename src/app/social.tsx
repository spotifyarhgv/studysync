import { unsubscribeDevice } from "./client";
import { useState } from "react";
import {
  Check,
  Send,
  Copy,
  UsersRound,
  Plus,
  Play,
  Shield,
  Settings,
  Flame,
  Download,
  Medal,
  Bell,
} from "lucide-react";
import { Avatar } from "./workspace";
import type { Props } from "./focus";
import { clock, local, day, fa, elapsed, timer, colors } from "@/model";
import { motion } from "motion/react";
export function RoomForm({
  ctx,
  close,
  slot,
  friend,
}: {
  ctx: Props;
  close: () => void;
  slot?: number;
  friend?: string;
}) {
  const { now, data: d, run, go, busy } = ctx,
    z = d.me.zone;
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          v = await run("create", {
            title: f.get("title"),
            duration: Number(f.get("duration")),
            start: local(String(f.get("date")), String(f.get("time")), z),
          });
        if (v) {
          if (friend)
            await run("invite", { id: friend, room: v.id }, "دعوت ارسال شد.");
          close();
          go("rooms/" + v.id);
        }
      }}
    >
      <input
        name="title"
        required
        maxLength={80}
        placeholder="نام جلسه یا درس"
      />
      <div className="pair">
        <label>
          تاریخ میلادی
          <input
            type="date"
            name="date"
            required
            defaultValue={day(slot || now, z)}
          />
        </label>
        <label>
          شروع
          <input
            type="time"
            name="time"
            required
            defaultValue={clock(slot || now, z)}
          />
        </label>
      </div>
      <label>
        مدت تمرکز (دقیقه)
        <input
          name="duration"
          type="number"
          required
          min={1}
          max={240}
          defaultValue={slot ? 30 : d.me.minutes}
        />
      </label>
      <p>ورود با لینک دعوت · اعتبار لینک ۷ روز</p>
      <button disabled={busy} className="primary">
        {friend ? "ساخت و ارسال دعوت" : "ساخت جلسه"}
      </button>
    </form>
  );
}
export function RoomPage({
  ctx,
  page,
  detail,
  open,
}: {
  ctx: Props;
  page: string;
  detail: string;
  open: (s: string) => void;
}) {
  const { data: d, go, now, toast, run, busy } = ctx,
    r = d.rooms.find((r) => r.id === detail),
    [leaving, leave] = useState(false),
    [inviting, invite] = useState(false);
  if (page === "invite")
    return (
      <section className="card stack">
        <h2>به جلسه مطالعه دعوت شدی.</h2>
        <p>با پیوستن نام و آواتارت برای اعضا نمایش داده می‌شه.</p>
        <button
          className="primary"
          onClick={() =>
            run("join", { code: detail }).then((v) => v && go("rooms/" + v.id))
          }
        >
          پیوستن به اتاق
        </button>
      </section>
    );
  if (!r)
    return (
      <section className="card stack">
        <div className="heading">
          <h2>
            <UsersRound />
            جلسه‌های من
          </h2>
          <button className="primary" onClick={() => open("create")}>
            <Plus />
            اتاق جدید
          </button>
        </div>
        {!d.rooms.length && (
          <p className="empty">اولین جلسه گروهی رو بساز و دوستات رو دعوت کن.</p>
        )}
        {d.rooms.map((x) => (
          <button
            className="heading"
            key={x.id}
            onClick={() => go("rooms/" + x.id)}
          >
            {x.title}
            <span>
              {fa(x.people.length)} نفر ·{" "}
              {x.session
                ? "در حال مطالعه"
                : new Date(x.start).toLocaleDateString("fa-IR", {
                    timeZone: d.me.zone,
                  }) +
                  " " +
                  fa(clock(x.start, d.me.zone))}
            </span>
          </button>
        ))}
      </section>
    );
  const host = r.host === d.me.id,
    s = r.session,
    room = r.id,
    action = (a: string) => run(a, { room, id: s?.id }),
    link = location.origin + "/invite/" + r.code;
  return (
    <div className="bento">
      <div className="stack">
        <section className="card roomHero stack">
          <h2>{r.title}</h2>
          <p>
            {new Date(r.start).toLocaleDateString("fa-IR", {
              timeZone: d.me.zone,
            })}{" "}
            · {fa(clock(r.start, d.me.zone))}
          </p>
          <strong dir="ltr">
            {s && s.start > now ? (
              <motion.span
                key={Math.ceil((s.start - now) / 1000)}
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                {Math.ceil((s.start - now) / 1000)}
              </motion.span>
            ) : (
              timer(s ? s.duration - elapsed(s, now) : r.duration * 60000)
            )}
          </strong>
          {host ? (
            <div className="row">
              <button
                disabled={busy}
                className="primary"
                onClick={() =>
                  action(!s ? "start" : s.pause ? "resume" : "pause")
                }
              >
                {!s ? "شروع جلسه" : s.pause ? "ادامه" : "مکث"}
              </button>
              {s && <button onClick={() => action("stop")}>پایان جلسه</button>}
            </div>
          ) : (
            <p>
              {s ? (s.pause ? "مکث" : "در حال مطالعه") : "منتظر شروع میزبان"}
            </p>
          )}
        </section>
        <section className="card stack">
          <div className="heading">
            <h2>شرکت‌کننده‌ها</h2>
            {host ? (
              <button onClick={() => invite(!inviting)}>دعوت</button>
            ) : (
              <button onClick={() => action("ready")}>تغییر آمادگی</button>
            )}
          </div>
          {inviting && host && (
            <>
              <input
                dir="ltr"
                readOnly
                value={link}
                onFocus={(e) => e.target.select()}
              />
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    toast("لینک کپی شد.");
                  } catch {
                    toast("لینک رو دستی کپی کن.");
                  }
                }}
              >
                <Copy />
                کپی لینک
              </button>
              {d.friends.map((f) => (
                <button
                  key={f.id}
                  onClick={() =>
                    run("invite", { room, id: f.id }, "دعوت ارسال شد.")
                  }
                >
                  دعوت {f.name}
                </button>
              ))}
            </>
          )}
          {r.people.map((p) => (
            <div className="row" key={p.id}>
              <Avatar p={p} />
              {p.name}
              <p>
                {p.id === r.host ? "میزبان" : p.ready ? "آماده" : "در انتظار"}
              </p>
            </div>
          ))}
          {r.start > now && (
            <label>
              یادآوری جلسه
              <select
                value={r.reminder}
                onChange={(e) =>
                  run(
                    "remind",
                    { room, reminder: +e.target.value },
                    "یادآوری تنظیم شد.",
                  )
                }
              >
                {[-1, 0, 5, 10, 15, 30, 60].map((i) => (
                  <option key={i} value={i}>
                    {i < 0 ? "خاموش" : !i ? "زمان شروع" : fa(i) + " دقیقه قبل"}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            className="danger"
            onClick={() =>
              leaving
                ? action("leave").then((v) => v && go("rooms"))
                : leave(true)
            }
          >
            {leaving ? "تأیید " : ""}
            {host ? "حذف اتاق و تاریخچه گروهی" : "خروج از اتاق"}
          </button>
        </section>
      </div>
      <section className="card stack">
        <h2>گفتگو</h2>
        <div className="chat">
          {d.messages
            .filter((m) => m.room === room)
            .map((m, i) => (
              <p key={i}>
                <b>
                  {r.people.find((p) => p.id === m.user)?.name || "عضو سابق"} ·{" "}
                  {fa(clock(m.time, d.me.zone))}
                </b>
                <br />
                {m.text}
              </p>
            ))}
        </div>
        <form
          className="row"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            if (
              await run("chat", { room, text: new FormData(form).get("text") })
            )
              form.reset();
          }}
        >
          <input
            name="text"
            placeholder="پیام تو..."
            maxLength={500}
            required
          />
          <button aria-label="ارسال" className="primary">
            <Send />
          </button>
        </form>
      </section>
    </div>
  );
}
export function Account({
  ctx,
  page,
  theme,
  open,
  goal,
}: {
  ctx: Props;
  page: string;
  theme: (v: string) => void;
  open: (s: string) => void;
  goal: number;
}) {
  const { data: d, run, go, toast } = ctx,
    m = d.me,
    [avatar, set] = useState(m.avatar),
    goals = page === "goals";
  async function push() {
    try {
      if (!("Notification" in window) || !("serviceWorker" in navigator))
        return toast("این مرورگر اعلان رو پشتیبانی نمی‌کنه.");
      if ((await Notification.requestPermission()) !== "granted")
        return toast("مجوز اعلان داده نشد.");
      localStorage.deviceAlerts = m.id;
      const key = process.env.NEXT_PUBLIC_VAPID_KEY;
      if (!key) return toast("اعلان فقط هنگام باز بودن برنامه فعاله.");
      const sw = await navigator.serviceWorker.ready;
      const sub = await sw.pushManager.subscribe({
        applicationServerKey: key,
        userVisibleOnly: true,
      });
      await run("subscribe", { data: sub.toJSON() }, "اعلان فعال شد.");
    } catch {
      toast("فعال‌سازی اعلان ممکن نشد.");
    }
  }
  return (
    <div className="bento">
      <form
        className="card stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = Object.fromEntries(new FormData(e.currentTarget));
          const v = await run(
            "profile",
            {
              ...m,
              ...f,
              avatar,
              goal: +f.goal,
              minutes: goals ? m.minutes : +f.minutes,
              autoBreak: goals ? m.autoBreak : !!f.autoBreak,
              availability: goals ? m.availability : !!f.availability,
              visible: goals ? m.visible : !!f.visible,
              notify: goals ? m.notify : !!f.notify,
            },
            "ذخیره شد.",
          );
          if (v && page === "onboarding") go("dashboard");
        }}
      >
        {!goals && (
          <>
            <h2>حساب کاربری</h2>
            <div className="row avatars">
              {Array.from({ length: 9 }, (_, i) => (
                <button
                  type="button"
                  aria-label={"تصویر " + i}
                  className={avatar === i ? "selected" : ""}
                  key={i}
                  onClick={() => set(i)}
                >
                  <Avatar p={{ ...m, avatar: i }} />
                </button>
              ))}
            </div>
            <label>
              نام
              <input
                required
                name="name"
                defaultValue={m.name}
                maxLength={35}
              />
            </label>
            {!m.demo && (
              <label>
                نام کاربری
                <input
                  dir="ltr"
                  name="username"
                  required
                  defaultValue={m.username}
                  pattern="[a-z0-9_]{3,24}"
                />
              </label>
            )}
            <label>
              منطقه زمانی
              <select name="zone" dir="ltr" defaultValue={m.zone}>
                {[
                  ...new Set([
                    m.zone,
                    "UTC",
                    "Asia/Tehran",
                    ...Intl.supportedValuesOf("timeZone"),
                  ]),
                ].map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </select>
            </label>
            <label>
              تمرکز پیش‌فرض (دقیقه)
              <input
                type="number"
                min="1"
                max="240"
                name="minutes"
                defaultValue={m.minutes}
              />
            </label>
          </>
        )}
        <label>
          هدف روزانه (دقیقه)
          <input
            name="goal"
            type="number"
            required
            min="1"
            max="1440"
            defaultValue={m.goal}
          />
        </label>
        {!goals && (
          <>
            <label>
              <input
                type="checkbox"
                name="autoBreak"
                defaultChecked={m.autoBreak}
              />
              استراحت خودکار بعد از تمرکز
            </label>
            <h2>
              <Shield />
              حریم خصوصی
            </h2>
            <label>
              <input
                type="checkbox"
                name="availability"
                defaultChecked={m.availability}
              />
              پیشنهاد زمان آزاد مشترک به دوستان، بدون نمایش برنامه
            </label>
            <label>
              <input
                type="checkbox"
                name="visible"
                defaultChecked={m.visible}
              />
              نمایش وضعیت و درس جاری به دوستان و حضور به اعضای اتاق
            </label>
            <label>
              <input type="checkbox" name="notify" defaultChecked={m.notify} />
              اعلان شروع مطالعه دوستان
            </label>
          </>
        )}
        <button className="primary">
          {page === "onboarding" ? "ورود به خانه" : "ذخیره تغییرات"}
        </button>
      </form>
      {goals ? (
        <section className="card stack">
          <h2>
            <Medal />
            دستاوردها
          </h2>
          {["اولین قدم", "تکمیل هدف امروز", "۱۰ ساعت تمرکز"].map((t, i) => (
            <div className="row" key={t}>
              <span className="tile">
                {[
                  d.history.length > 0,
                  goal >= 100,
                  d.history.reduce((n, s) => n + s.spent, 0) >= 36000000,
                ][i] ? (
                  <Check />
                ) : (
                  <Flame />
                )}
              </span>
              {t}
            </div>
          ))}
        </section>
      ) : (
        <section className="card stack">
          <h2>
            <Settings />
            ظاهر
          </h2>
          <div className="row">
            {["dark", "light", "system"].map((v, i) => (
              <button key={v} onClick={() => theme(v)}>
                {["تاریک", "روشن", "سیستم"][i]}
              </button>
            ))}
          </div>
          <div className="row">
            {["#8b7cff", ...colors.slice(1)].map((v) => (
              <button
                title={v}
                key={v}
                style={{ background: v, width: 38 }}
                onClick={() => {
                  localStorage.accent = v;
                  document.documentElement.style.setProperty("--accent", v);
                }}
              />
            ))}
          </div>
          <button onClick={() => go("subjects")}>درس‌های من</button>
          <button onClick={() => open("sound")}>صداهای محیط</button>
          <button onClick={push}>
            <Bell />
            فعال‌سازی اعلان مرورگر
          </button>
          <button
            onClick={async () => {
              try {
                await unsubscribeDevice();
                toast("اعلان این دستگاه غیرفعال شد.");
              } catch {
                toast("لغو اعلان کامل نشد؛ مجوز مرورگر رو بررسی کن.");
              }
            }}
          >
            لغو اعلان این دستگاه
          </button>
          <button
            onClick={() => {
              const link = document.createElement("a");
              link.href = URL.createObjectURL(
                new Blob([JSON.stringify(d, null, 2)], {
                  type: "application/json",
                }),
              );
              link.download = "studysync.json";
              link.click();
              setTimeout(() => URL.revokeObjectURL(link.href), 2000);
            }}
          >
            <Download />
            دریافت داده‌های داشبورد
          </button>
          <button onClick={() => run("logout")}>خروج از حساب</button>
          <button className="danger" onClick={() => open("delete")}>
            حذف حساب
          </button>
        </section>
      )}
    </div>
  );
}
