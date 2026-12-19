import { useState } from "react";
import { toGregorian, toJalaali, jalaaliMonthLength } from "jalaali-js";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Play,
  Plus,
  BookOpen,
  Trash2,
  Copy,
} from "lucide-react";
import { motion } from "motion/react";
import { fa, clock, day, local, colors, type Item } from "@/model";
import type { Props } from "./focus";
const dateLabel = (t: number, zone: string) =>
  new Intl.DateTimeFormat("fa-IR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: zone,
  }).format(t);
function Month({
  value,
  zone,
  set,
  ctx,
}: {
  value: number;
  zone: string;
  set: (t: number) => void;
  ctx: Props;
}) {
  const [y, m, d] = day(value, zone).split("-").map(Number),
    { jy, jm, jd } = toJalaali(y, m, d);
  const get = (month: number, i: number) => {
    const { gy, gm, gd } = toGregorian(
      jy + Math.floor((month - 1) / 12),
      ((month + 11) % 12) + 1,
      i,
    );
    return Date.UTC(gy, gm - 1, gd, 12);
  };
  const change = (t: number) =>
    set(local(day(t, "UTC"), clock(value, zone), zone));
  return (
    <div className="stack">
      <div className="heading">
        <button
          type="button"
          aria-label="ماه قبل"
          onClick={() => change(get(jm - 1, 1))}
        >
          <ChevronRight />
        </button>
        {dateLabel(value, zone)}
        <button
          type="button"
          aria-label="ماه بعد"
          onClick={() => change(get(jm + 1, 1))}
        >
          <ChevronLeft />
        </button>
      </div>
      <div className="month">
        {"ش ی د س چ پ ج".split(" ").map((n) => (
          <span key={n}>{n}</span>
        ))}
        {Array.from(
          { length: (new Date(get(jm, 1)).getUTCDay() + 1) % 7 },
          (_, i) => (
            <span key={i} />
          ),
        )}
        {Array.from({ length: jalaaliMonthLength(jy, jm) }, (_, i) => {
          const date = get(jm, i + 1);
          return (
            <button
              type="button"
              className={
                (i + 1 === jd ? "primary " : "") +
                (ctx.data.items.some(
                  (x) => day(x.time, zone) === day(date, "UTC"),
                )
                  ? "marked"
                  : "")
              }
              key={"d" + i}
              onClick={() => change(date)}
            >
              {fa(i + 1)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
type Edit = (x?: Partial<Item>) => void;
export function Plans({
  ctx,
  items,
  editor,
  dates,
}: {
  ctx: Props;
  items: Item[];
  editor: Edit;
  dates?: boolean;
}) {
  const { run, data: d, now, go } = ctx,
    z = d.me.zone;
  return (
    <div className="plans">
      {!items.length && <p className="empty">هنوز برنامه‌ای نداری.</p>}
      {items.map((i) => (
        <motion.div
          layout
          className={
            "plan " +
            (i.done ? "done " : "") +
            (i.time <= now && i.time + i.duration * 60000 > now
              ? "current"
              : "")
          }
          key={i.id}
        >
          <button
            className="check"
            aria-label="تغییر وضعیت"
            onClick={() => run("done", { id: i.id })}
          >
            {i.done && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}>
                <Check />
              </motion.span>
            )}
          </button>
          <button className="item" onClick={() => editor(i)}>
            <b>{i.title}</b>
            {dates && <p>{dateLabel(i.time, z)}</p>}
          </button>
          <span className="tag" style={{ color: i.color }}>
            {i.subject}
          </span>
          <time dir="ltr">
            {fa(clock(i.time, z))} – {fa(clock(i.time + 60000 * i.duration, z))}
          </time>
          <button
            className="bare"
            title={i.done ? "ویرایش" : "شروع تمرکز"}
            onClick={() =>
              i.done
                ? editor(i)
                : run("start", {
                    title: i.title,
                    duration: Math.min(i.duration, 240),
                  }).then((v) => v && go("focus"))
            }
          >
            {i.done ? <ChevronLeft /> : <Play />}
          </button>
        </motion.div>
      ))}
    </div>
  );
}
export function Planner({
  ctx,
  editor,
  page,
}: {
  ctx: Props;
  editor: Edit;
  page: string;
}) {
  const [board, selectBoard] = useState(false);
  const { data: d, now } = ctx,
    [date, set] = useState(now),
    z = d.me.zone,
    [view, show] = useState(page === "tasks" ? 2 : 0),
    task = page === "tasks";
  const items = d.items.filter(
    (i) =>
      (!task || i.task) &&
      (view === 2 ||
        (day(i.time, z) >= day(date, z) &&
          day(i.time, z) <= day(date + (view ? 6 : 0) * 86400000, z))),
  );
  if (task && board) {
    const labels = ["برنامه‌ریزی شده", "در حال انجام", "تکمیل شده"];
    return (
      <div className="stack">
        <div className="row">
          <button onClick={() => selectBoard(false)}>نمایش فهرست</button>
          <button className="primary" onClick={() => editor({ task: true })}>
            افزودن وظیفه
          </button>
        </div>
        <div className="board">
          {labels.map((label, stage) => (
            <section
              className="card stack"
              key={label}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void ctx.run("stage", {
                  stage,
                  id: e.dataTransfer.getData("text/plain"),
                });
              }}
            >
              <h2>{label}</h2>
              {d.items
                .filter(
                  (i) => i.task && (i.done ? 2 : i.doing ? 1 : 0) === stage,
                )
                .map((i) => (
                  <motion.div
                    className="stack taskCard"
                    layoutId={i.id}
                    key={i.id}
                    draggable
                    onDragStartCapture={(e) =>
                      e.dataTransfer.setData("text/plain", i.id)
                    }
                  >
                    <button className="link" onClick={() => editor(i)}>
                      {i.title}
                    </button>
                    <p>
                      {i.subject} · {dateLabel(i.time, z)}
                    </p>
                    <select
                      aria-label="وضعیت وظیفه"
                      value={stage}
                      onChange={(e) =>
                        ctx.run("stage", { id: i.id, stage: +e.target.value })
                      }
                    >
                      {labels.map((l, j) => (
                        <option key={l} value={j}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </motion.div>
                ))}
            </section>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="bento">
      <section className="card stack">
        <div className="heading">
          <h2>{task ? "وظایف من" : dateLabel(date, z)}</h2>
          <button
            className="primary"
            onClick={() => editor({ task, time: date })}
          >
            <Plus />
            {task ? "افزودن وظیفه" : "افزودن برنامه"}
          </button>
        </div>
        <div className="row">
          {["روز", "۷ روز", "همه"].map((t, i) => (
            <button
              className={view === i ? "selected" : ""}
              key={t}
              onClick={() => show(i)}
            >
              {t}
            </button>
          ))}
          <button
            onClick={() => {
              set(now);
              show(0);
            }}
          >
            امروز
          </button>
          {task && (
            <button onClick={() => selectBoard(true)}>نمای کانبان</button>
          )}
        </div>
        <Plans ctx={ctx} items={items} editor={editor} dates={view !== 0} />
      </section>
      <section className="card">
        <Month
          {...{
            value: date,
            zone: z,
            set: (t) => {
              set(t);
              show(0);
            },
            ctx,
          }}
        />
      </section>
    </div>
  );
}
export function Editor({
  ctx,
  edit,
  close,
}: {
  ctx: Props;
  edit: Partial<Item>;
  close: () => void;
}) {
  const { run, data: d, now, busy } = ctx,
    z = d.me.zone,
    [time, set] = useState(edit.time || now),
    [calendar, toggle] = useState(false),
    [dur, length] = useState(edit.duration || 45),
    [remove, ask] = useState(false);
  const overlap = d.items.some(
    (x) =>
      x.id !== edit.id &&
      x.time < time + dur * 60000 &&
      x.time + x.duration * 60000 > time,
  );
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget));
        if (
          await run(
            "item",
            {
              ...edit,
              ...f,
              time: local(day(time, z), clock(time, z), z),
              duration: dur,
              task: !!f.task,
              priority: +f.priority,
              reminder: +f.reminder,
            },
            "برنامه ذخیره شد.",
          )
        )
          close();
      }}
    >
      <input
        name="title"
        required
        maxLength={80}
        placeholder="عنوان برنامه"
        defaultValue={edit.title}
      />
      <div className="row">
        <input
          name="subject"
          list="subjects"
          placeholder="درس"
          required
          defaultValue={edit.subject || d.subjects[0]}
        />
        <datalist id="subjects">
          {d.subjects.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </datalist>
        <input
          aria-label="رنگ"
          type="color"
          name="color"
          defaultValue={edit.color || colors[0]}
        />
      </div>
      <button type="button" onClick={() => toggle(!calendar)}>
        {dateLabel(time, z)}
      </button>
      {calendar && <Month {...{ value: time, zone: z, set, ctx }} />}
      <div className="pair">
        <label>
          شروع
          <input
            type="time"
            required
            value={clock(time, z)}
            onChange={(e) => {
              if (e.target.value) set(local(day(time, z), e.target.value, z));
            }}
          />
        </label>
        <label>
          مدت (دقیقه)
          <input
            type="number"
            min={1}
            max={720}
            value={dur}
            onChange={(e) => length(+e.target.value)}
          />
        </label>
      </div>
      {overlap && (
        <p className="warning">این زمان با برنامه دیگه‌ای تداخل داره.</p>
      )}
      <div className="pair">
        <label>
          اولویت
          <select name="priority" defaultValue={edit.priority || 2}>
            <option value="1">کم</option>
            <option value="2">معمولی</option>
            <option value="3">زیاد</option>
          </select>
        </label>
        <label>
          یادآوری
          <select name="reminder" defaultValue={edit.reminder ?? -1}>
            {[-1, 0, 5, 10, 15, 30, 60].map((t) => (
              <option value={t} key={t}>
                {t < 0 ? "خاموش" : t === 0 ? "زمان شروع" : fa(t) + " دقیقه قبل"}
              </option>
            ))}
          </select>
        </label>
      </div>
      <input
        name="notes"
        placeholder="یادداشت"
        maxLength={500}
        defaultValue={edit.notes}
      />
      <label>
        <input type="checkbox" name="task" defaultChecked={edit.task} /> در
        وظایف هم نمایش بده
      </label>
      <button className="primary" disabled={busy}>
        ذخیره
      </button>
      {edit.id && (
        <div className="row">
          <button
            type="button"
            className="danger"
            onClick={async () => {
              if (!remove) ask(true);
              else if (await run("remove", { id: edit.id })) close();
            }}
          >
            <Trash2 />
            {remove ? "تأیید حذف" : "حذف"}
          </button>
          <button
            type="button"
            onClick={async () => {
              if (
                await run(
                  "item",
                  { ...edit, id: "", time: time + 86400000 },
                  "برای فردا کپی شد.",
                )
              )
                close();
            }}
          >
            <Copy />
            کپی برای روز بعد
          </button>
        </div>
      )}
    </form>
  );
}
