import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import {
  House,
  Timer,
  CalendarDays,
  CalendarRange,
  UsersRound,
  ContactRound,
  ListChecks,
  ChartNoAxesColumn,
  Target,
  Bell,
  Settings,
  BookOpen,
  UserRound,
  PanelRightClose,
  PanelRightOpen,
  Sun,
  Moon,
  ChevronsUpDown,
  Search,
  Plus,
  Clock3,
  CircleCheckBig,
  Flame,
  ChevronLeft,
  Radio,
  UserPlus,
  MoreHorizontal,
  Pause,
  Play,
  X,
  WifiOff,
  ArrowUpLeft,
  Headphones,
  Coffee,
  Ellipsis,
  Check,
  CalendarCheck2,
  Activity,
  LogIn,
} from "lucide-react";
import { motion, MotionConfig } from "motion/react";
import {
  day,
  fa,
  clock,
  timer,
  elapsed,
  colors,
  totals,
  type Person,
  type Session,
  type Item,
} from "@/model";
import { Focus, Sound, type Props } from "./focus";
import { Logo } from "./logo";
import { paths, titles } from "./client";
import { Planner, Editor, Plans } from "./planner";
import { Account, RoomPage, RoomForm } from "./social";
const Chart = dynamic(() => import("./chart"), { ssr: false });
const icons = [
  House,
  Timer,
  CalendarRange,
  CalendarDays,
  UsersRound,
  ContactRound,
  ListChecks,
  ChartNoAxesColumn,
  Target,
  Bell,
  Settings,
  BookOpen,
  UserRound,
];
export function Avatar({ p }: { p: Person }) {
  return (
    <span
      className="avatar"
      style={{ backgroundImage: `url(/a${p.avatar}.webp)` }}
    >
      {p.online !== undefined && (
        <i className={p.session ? "studying" : p.online ? "online" : ""} />
      )}
    </span>
  );
}
const samples: Person[] = [
  "سارا احمدی",
  "علی محمدی",
  "نیلوفر کریمی",
  "رضا حسینی",
].map((name, i) => ({
  id: "sample" + i,
  name,
  username: "",
  avatar: i + 1,
  online: true,
}));
function duration(ms: number) {
  const m = Math.floor(ms / 60000);
  return (
    <>
      {fa(Math.floor(m / 60))} <small>ساعت</small> {fa(m % 60)}{" "}
      <small>دقیقه</small>
    </>
  );
}
const modalNames: Record<string, string> = {
  search: "جستجو",
  create: "ساخت جلسه گروهی",
  subject: "افزودن درس",
  sound: "صداهای محیط",
  more: "بیشتر",
  reset: "بازنشانی تایمر",
  friend: "افزودن دوست",
  item: "برنامه مطالعه",
  task: "وظیفه",
  delete: "حذف حساب کاربری",
  profile: "حساب کاربری",
  radar: "رادار مطالعه",
  sample: "فعالیت نمونه",
};
export default function Workspace(ctx: Props) {
  const { data: d, now, go, path, run, toast, busy, offline } = ctx,
    { me, history, session: s } = d,
    zone = me.zone;
  const [small, collapse] = useState(false),
    [modal, open] = useState(""),
    [query, search] = useState(""),
    [edit, setEdit] = useState<Partial<Item>>({}),
    [light, setLight] = useState(false),
    [filter, setFilter] = useState("");
  const [slot, setSlot] = useState<number>();
  const dialog = useRef<HTMLDialogElement>(null);
  const [, route, detail] = path.split("/"),
    page = route || "dashboard",
    home = page === "dashboard",
    index = paths.indexOf(page),
    today = day(now, zone),
    parts = new Intl.DateTimeFormat("fa-IR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: zone,
    }).formatToParts(now),
    date = ["weekday", "day", "month", "year"]
      .map((k) => parts.find((p) => p.type === k)?.value)
      .join(" ");
  useEffect(() => {
    setLight(
      localStorage.theme === "light" ||
        (localStorage.theme === "system" &&
          matchMedia("(prefers-color-scheme:light)").matches),
    );
    document.documentElement.style.setProperty(
      "--accent",
      localStorage.accent || "#8b7cff",
    );
  }, []);
  useEffect(() => {
    open("");
    setFilter("");
  }, [path]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else {
      dialog.current?.close();
      setSlot(undefined);
    }
    search("");
  }, [modal]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open("search");
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const todayItems = d.items.filter((x) => day(x.time, zone) === today),
    done = todayItems.filter((i) => i.done).length,
    studies = history.filter((x) => x.title !== "استراحت"),
    daily = studies.filter((x) => day(x.end!, zone) === today),
    sum = (list: Session[]) => list.reduce((a, b) => a + b.spent, 0),
    total = sum(daily),
    goal = Math.min(100, Math.floor(total / (me.goal * 600)));
  const days = totals(studies, zone);
  let streak = 0;
  while (
    days.has(day(now - (streak + (days.has(today) ? 0 : 1)) * 86400000, zone))
  )
    streak++;
  const unread = d.notices.filter((n) => !n.read).length;
  const friends = me.demo ? samples : d.friends,
    online = friends.filter((p) => p.online || p.session),
    joined = d.rooms.find((r) => r.session),
    island = s || joined?.session;
  const editor = (item: Partial<Item> = {}) => {
    setEdit(item);
    open(item.task ? "task" : "item");
  };
  function nav(i: number, mobile = false) {
    const I = icons[i];
    return (
      <button
        key={i}
        title={titles[i]}
        className={index === i ? "active" : ""}
        onClick={() => {
          open("");
          go(paths[i]);
        }}
      >
        {index === i && !mobile && <motion.i layoutId="active" />}
        <I />
        <span>{titles[i]}</span>
        {i === 9 && !!unread && <em>{fa(unread)}</em>}
      </button>
    );
  }
  const theme = (v: string) => {
    localStorage.theme = v;
    setLight(
      v === "light" ||
        (v === "system" && matchMedia("(prefers-color-scheme:light)").matches),
    );
  };
  const stats = (
    <div className="stats">
      {[
        {
          label: "مطالعه امروز",
          value: duration(total),
          icon: Clock3,
          url: "analytics",
        },
        {
          label: "وظایف انجام‌شده",
          value: (
            <>
              {fa(done)} <small>از</small> {fa(todayItems.length)}
            </>
          ),
          icon: CircleCheckBig,
          url: "tasks",
        },
        {
          label: "هدف روزانه",
          value: (
            <>
              {fa(goal)}٪{" "}
              <span className="progress">
                <i style={{ width: goal + "%" }} />
              </span>
            </>
          ),
          icon: Target,
          url: "goals",
        },
        {
          label: "تداوم مطالعه",
          value: (
            <>
              {fa(streak)} <small>روز</small>
            </>
          ),
          icon: Flame,
          url: "analytics",
        },
      ].map(({ label, value, icon: I, url }, i) => (
        <button key={label} className="card stat" onClick={() => go(url)}>
          <span style={{ color: colors[i] }} className="tile">
            <I />
          </span>
          <div>
            <p>{label}</p>
            <strong>{value}</strong>
          </div>
        </button>
      ))}
    </div>
  );
  const list = (people: Person[]) => (
    <div className="people">
      {people.map((p, i) => {
        const active = me.demo ? i < 2 : !!p.session,
          pause = me.demo ? i === 2 : p.session?.pause;
        return (
          <motion.button
            layout
            key={p.id}
            onClick={() =>
              me.demo ? open("sample") : go("friends/" + p.username)
            }
          >
            <span
              className={
                "portrait " + (active ? "studying" : pause ? "break" : "")
              }
            >
              <Avatar p={p} />
            </span>
            <div>
              <b>{p.name}</b>
              <p>
                {me.demo
                  ? ["ریاضی گسسته", "فیزیک", "در حال استراحت", "آنلاین"][i]
                  : pause
                    ? "مکث"
                    : p.session?.title || (p.online ? "آنلاین" : "آفلاین")}
              </p>
            </div>
            {active ? (
              <span className="liveTime" dir="ltr">
                <Headphones />
                {me.demo
                  ? ["42:18", "18:05"][i]
                  : timer(elapsed(p.session!, now))}
              </span>
            ) : pause ? (
              <span className="breakTime">
                <Coffee />
                استراحت
              </span>
            ) : (
              <span className="available">{p.online ? "آزاد" : "آفلاین"}</span>
            )}
          </motion.button>
        );
      })}
      {!people.length && (
        <button className="empty" onClick={() => open("friend")}>
          <UserPlus />
          دعوت از یک دوست
        </button>
      )}
    </div>
  );
  const friendPanel = (
    <section className="card friends">
      <div className="heading">
        <h2>
          <UsersRound /> دوستان آنلاین{" "}
          <span className="count">{fa(online.length)}</span>
        </h2>
        <button
          className="bare"
          title="افزودن دوست"
          onClick={() => open("friend")}
        >
          <UserPlus />
        </button>
      </div>
      {list(online.slice(0, 4))}
      <button className="link allFriends" onClick={() => go("friends")}>
        مشاهده همه دوستان <ChevronLeft />
      </button>
    </section>
  );
  const chart = (
    <section className="card chart">
      <div className="heading">
        <h2>
          <ChartNoAxesColumn />
          فعالیت هفتگی
        </h2>
        <button className="link" onClick={() => go("analytics")}>
          گزارش‌ها <ChevronLeft />
        </button>
      </div>
      <Chart
        history={studies.filter((x) => !filter || x.title === filter)}
        now={now}
        zone={zone}
      />
    </section>
  );
  const smart = todayItems
    .filter((t) => !t.done)
    .sort((a, b) => b.priority - a.priority || a.time - b.time)[0];
  const upcoming = d.rooms
    .filter((r) => r.session || r.start >= now)
    .sort((a, b) => a.start - b.start)[0];
  const close = () => open("");
  const submit = async (a: string, b: object, m = "ذخیره شد.") => {
    const result = await run(a, b, m);
    if (result) close();
    return result;
  };
  return (
    <MotionConfig reducedMotion="user">
      <div
        className={
          "app " + (small ? "collapsed " : "") + (light ? "light" : "")
        }
      >
        <aside>
          <div className="brand">
            <Logo />
            <button
              className="bare"
              title="تغییر اندازه منو"
              onClick={() => collapse(!small)}
            >
              {small ? <PanelRightOpen /> : <PanelRightClose />}
            </button>
          </div>
          <nav>
            {icons.slice(0, 11).map((_, i) => (
              <div key={i}>
                {(i === 7 || i === 10) && <hr />}
                {nav(i)}
              </div>
            ))}
          </nav>
          <div className="foot">
            {me.demo && (
              <button className="demo" onClick={() => go("login")}>
                <LogIn />
                نسخه نمایشی · ورود
              </button>
            )}
            <button
              className="theme"
              onClick={() => theme(light ? "dark" : "light")}
            >
              {light ? <Sun /> : <Moon />}
              <span>{light ? "حالت روشن" : "حالت تاریک"}</span>
              <i />
            </button>
            <button className="profile" onClick={() => open("profile")}>
              <Avatar p={{ ...me, online: !offline }} />
              <div>
                <b>{me.name}</b>
                <p>{offline ? "آفلاین" : "آنلاین"}</p>
              </div>
              <ChevronsUpDown />
            </button>
          </div>
        </aside>
        <main>
          {me.demo && (
            <button className="mobileDemo" onClick={() => go("login")}>
              نسخه نمایشی · ورود
            </button>
          )}
          <header>
            <div>
              <h1>
                {home ? (
                  <>
                    سلام، {me.name.split(" ")[0]}{" "}
                    <svg className="wave" viewBox="0 0 36 36" aria-label="سلام">
                      <g transform="rotate(-27 18 18)">
                        <path
                          fill="#ffc450"
                          stroke="#ee952b"
                          strokeWidth="1"
                          d="M9 25L4 15C3 12 6 11 8 14L11 18V7C11 4 15 4 15 7V16V4C15 1 19 1 19 4V16V5C19 2 23 2 23 5V17V8C23 5 27 5 27 8V22C27 35 13 35 9 25Z"
                        />
                        <path
                          d="M11 18Q17 18 17 24"
                          fill="none"
                          stroke="#ec9326"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      </g>
                      <path
                        stroke="#ffc450"
                        fill="none"
                        strokeLinecap="round"
                        strokeWidth="1.8"
                        d="M26 3Q32 6 33 11M25 7L29 11M3 24L6 28M2 29L6 33"
                      />
                    </svg>
                  </>
                ) : page === "onboarding" ? (
                  "به استادی‌سینک خوش اومدی"
                ) : page === "invite" ? (
                  "دعوت به مطالعه"
                ) : (
                  titles[index] || "صفحه پیدا نشد"
                )}
              </h1>
              <p>
                <CalendarDays />
                {date}
                <i /> <time dir="ltr">{fa(clock(now, zone))}</time>
              </p>
            </div>
            <div className="actions">
              <button title="جستجو Ctrl+K" onClick={() => open("search")}>
                <Search />
              </button>
              <button title="اعلان‌ها" onClick={() => go("notifications")}>
                <Bell />
                {!!unread && <i />}
              </button>
              <button
                className="primary"
                onClick={() => open("create")}
                aria-label="ساخت جلسه"
              >
                <Plus />
                <span>ساخت جلسه</span>
              </button>
            </div>
          </header>
          {offline && (
            <p className="warning">
              <WifiOff />
              اتصال قطع شده؛ زمان‌سنج همچنان فعاله.
            </p>
          )}
          <motion.div
            key={path}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="content"
          >
            {(home || page === "focus") && (
              <div className={home ? "bento" : "stack"}>
                <Focus ctx={ctx} full={!home} open={open} />
                {home && friendPanel}
              </div>
            )}
            {(home || page === "analytics" || page === "goals") && stats}
            {upcoming && home && (
              <button
                className="card heading"
                onClick={() => go("rooms/" + upcoming.id)}
              >
                <UsersRound />
                {upcoming.title}
                <span>
                  {upcoming.session
                    ? "در حال برگزاری"
                    : fa(clock(upcoming.start, zone)) +
                      " · " +
                      fa(Math.ceil((upcoming.start - now) / 60000)) +
                      " دقیقه دیگه"}
                </span>
                <ChevronLeft />
              </button>
            )}
            {home && (
              <div className="bento">
                <section className="card schedule">
                  <div className="heading">
                    <h2>
                      <CalendarCheck2 />
                      برنامه امروز
                    </h2>
                    <button className="link" onClick={() => editor()}>
                      <Plus />
                      افزودن برنامه
                    </button>
                  </div>
                  <Plans ctx={ctx} items={todayItems} editor={editor} />
                </section>
                {chart}
              </div>
            )}
            {["tasks", "planner", "calendar"].includes(page) && (
              <Planner ctx={ctx} editor={editor} page={page} />
            )}
            {["settings", "profile", "goals", "onboarding"].includes(page) && (
              <Account {...{ ctx, theme, open, page, goal }} />
            )}
            {["rooms", "invite"].includes(page) && (
              <RoomPage {...{ ctx, open, detail, page }} />
            )}
            {page === "subjects" && (
              <section className="card stack">
                <button onClick={() => open("subject")}>
                  <Plus />
                  افزودن درس
                </button>
                {d.subjects.map((t) => (
                  <button
                    key={t}
                    onClick={() =>
                      run("start", { title: t, duration: me.minutes }).then(
                        (v) => v && go("focus"),
                      )
                    }
                  >
                    {t}
                    <Play />
                  </button>
                ))}
              </section>
            )}
            {page === "friends" && (
              <div className="bento">
                <section className="card stack">
                  <div className="heading">
                    <h2>دوستان من</h2>
                    <button className="primary" onClick={() => open("friend")}>
                      <UserPlus />
                      افزودن دوست
                    </button>
                  </div>
                  {detail
                    ? friends
                        .filter((p) => p.username === detail)
                        .map((p) => (
                          <div className="stack" key={p.id}>
                            <Avatar p={p} />
                            <h2>{p.name}</h2>
                            <p dir="ltr">@{p.username}</p>
                            {list([p])}
                            <button onClick={() => open("create")}>
                              دعوت به مطالعه
                            </button>
                            {p.availability && (
                              <button
                                onClick={async () => {
                                  const v = await run("free", { id: p.id });
                                  if (v) {
                                    setSlot(v.time);
                                    open("create");
                                  }
                                }}
                              >
                                پیدا کردن نیم ساعت آزاد مشترک
                              </button>
                            )}
                            {["unfriend", "block"].map((a, i) => (
                              <button
                                key={a}
                                onClick={() =>
                                  run(a, { id: p.id }).then(
                                    (v) => v && go("friends"),
                                  )
                                }
                              >
                                {i ? "مسدود کردن" : "حذف دوست"}
                              </button>
                            ))}
                          </div>
                        ))
                    : list(friends)}
                  {d.requests.map((p) => (
                    <div key={p.id} className="row">
                      {p.name}
                      <button onClick={() => run("accept", { id: p.id })}>
                        پذیرش
                      </button>
                      <button onClick={() => run("unfriend", { id: p.id })}>
                        رد
                      </button>
                    </div>
                  ))}
                </section>
                <section className="card stack">
                  <h2>
                    <Radio />
                    رادار مطالعه
                  </h2>
                  <div className="radar">
                    <button
                      className="primary"
                      title="شروع تمرکز"
                      onClick={() => go("focus")}
                    >
                      <Play />
                    </button>
                    {online.slice(0, 8).map((p, i) => (
                      <button
                        key={p.id}
                        title={p.name}
                        style={{
                          transform: `rotate(${(360 * i) / online.length}deg) translateX(94px) rotate(${(-360 * i) / online.length}deg)`,
                        }}
                        onClick={() =>
                          me.demo ? open("sample") : go("friends/" + p.username)
                        }
                      >
                        <Avatar p={p} />
                      </button>
                    ))}
                  </div>
                </section>
              </div>
            )}
            {page === "notifications" && (
              <section className="card stack">
                <button onClick={() => run("read")}>
                  علامت‌گذاری همه به‌عنوان خوانده‌شده
                </button>
                {!d.notices.length && (
                  <p className="empty">هنوز اعلانی نداری.</p>
                )}
                {d.notices.map((n) => (
                  <button
                    className="notice"
                    key={n.id}
                    onClick={() => {
                      void run("read");
                      if (n.link) go(n.link);
                    }}
                  >
                    {!n.read && <i />}
                    {n.text}
                    <small>{fa(clock(n.time, zone))}</small>
                  </button>
                ))}
              </section>
            )}
            {page === "analytics" && (
              <>
                <select
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="">همه درس‌ها</option>
                  {[...new Set(studies.map((s) => s.title))].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
                <div className="bento">
                  {chart}
                  <section className="card stack">
                    <h2>مرور روز</h2>
                    <p>جلسات تمرکز امروز: {fa(daily.length)}</p>
                    <p>
                      تا هدف امروز:{" "}
                      {duration(Math.max(0, me.goal * 60000 - total))}
                    </p>
                    <p>
                      مجموع مطالعه:{" "}
                      {duration(
                        sum(
                          studies.filter((x) => !filter || x.title === filter),
                        ),
                      )}
                    </p>
                    <p>
                      بیشترین تمرکز:{" "}
                      {duration(Math.max(0, ...studies.map((x) => x.spent)))}
                    </p>
                    <div className="heat">
                      {Array.from({ length: 70 }, (_, i) => {
                        const date = day(now - (69 - i) * 86400000, zone);
                        return (
                          <i
                            key={date}
                            title={date}
                            style={{
                              opacity: Math.min(
                                1,
                                0.12 + (days.get(date) || 0) / 14400000,
                              ),
                            }}
                          />
                        );
                      })}
                    </div>
                  </section>
                </div>
              </>
            )}
            {page === "focus" && (
              <section className="card row">
                <button onClick={() => go("subjects")}>
                  <BookOpen />
                  درس‌های من
                </button>
                <button onClick={() => open("sound")}>صداهای محیط</button>
                {smart && !s && (
                  <button
                    onClick={() =>
                      run("start", {
                        title: smart.title,
                        duration: Math.min(240, smart.duration),
                      })
                    }
                  >
                    <Play />
                    پیشنهاد بر اساس اولویت و زمان: {smart.title}
                  </button>
                )}
              </section>
            )}
            {["analytics", "focus"].includes(page) && (
              <section className="card stack">
                <h2>تاریخچه تمرکز</h2>
                {!history.length && <p>اولین جلسه مطالعه‌ات رو شروع کن.</p>}
                {history
                  .filter((x) => !filter || x.title === filter)
                  .slice(0, 50)
                  .map((x) => (
                    <div className="heading" key={x.id}>
                      <b>{x.title}</b>
                      <span>
                        {new Date(x.start).toLocaleDateString("fa-IR", {
                          timeZone: zone,
                        })}{" "}
                        · {fa(clock(x.start, zone))}
                      </span>
                      <span dir="ltr">{timer(x.spent)}</span>
                    </div>
                  ))}
              </section>
            )}
          </motion.div>
        </main>
        <div className="mobile">
          {[0, 2, 1, 5].map((i) => nav(i, true))}
          <button onClick={() => open("more")}>
            <Ellipsis />
            بیشتر
          </button>
        </div>
        {island && !home && page !== "focus" && detail !== island.room && (
          <div className="island">
            <button
              onClick={() => go(island.room ? "rooms/" + island.room : "focus")}
            >
              {island.title}{" "}
              <b dir="ltr">
                {timer(
                  island.duration
                    ? island.duration - elapsed(island, now)
                    : elapsed(island, now),
                )}
              </b>
            </button>
            {island.user === me.id && (
              <button
                onClick={() =>
                  run(island.pause ? "resume" : "pause", {
                    id: island.id,
                    room: island.room || "",
                  })
                }
              >
                {island.pause ? <Play /> : <Pause />}
              </button>
            )}
          </div>
        )}
        <dialog
          ref={dialog}
          onCancel={close}
          onClick={(e) => {
            if (e.target === dialog.current) close();
          }}
        >
          <div className="stack">
            <div className="heading">
              <h2>{modalNames[modal]}</h2>
              <button aria-label="بستن" onClick={close}>
                <X />
              </button>
            </div>
            {ctx.feedback && (
              <p role="status" className="warning">
                {ctx.feedback}
              </p>
            )}
            <Sound visible={modal === "sound"} />
            {modal === "more" && (
              <div className="more">
                {icons.map((_, i) => nav(i, true))}
                <button onClick={() => open("profile")}>حساب کاربری</button>
                {me.demo && (
                  <button onClick={() => go("login")}>ورود / ثبت نام</button>
                )}
              </div>
            )}
            {modal === "search" && (
              <>
                <input
                  ref={(el) => {
                    if (el) el.focus();
                  }}
                  placeholder="جستجوی صفحات، درس‌ها و برنامه‌ها"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                {[
                  ...titles.map((t, i) => ({ title: t, url: paths[i] })),
                  ...d.items.map((i) => ({
                    title: i.title + " · " + i.subject,
                    url: "planner",
                  })),
                  ...d.rooms.map((r) => ({
                    title: r.title,
                    url: "rooms/" + r.id,
                  })),
                ]
                  .filter((t) => t.title.includes(query))
                  .map((x, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        close();
                        go(x.url);
                      }}
                    >
                      {x.title}
                    </button>
                  ))}
              </>
            )}
            {modal === "profile" && (
              <>
                <button onClick={() => go("profile")}>ویرایش پروفایل</button>
                <button onClick={() => go("settings")}>تنظیمات</button>
                <button onClick={() => run("logout")}>خروج</button>
              </>
            )}
            {(modal === "sample" || (modal === "friend" && me.demo)) && (
              <>
                <p>
                  در نسخه نمایشی، دوستان و فعالیت‌ها نمونه‌اند. برای مطالعه با
                  دوستات حساب بساز.
                </p>
                <button className="primary" onClick={() => go("register")}>
                  ساخت حساب
                </button>
              </>
            )}
            {modal === "friend" && !me.demo && (
              <form
                className="stack"
                action={async (f) => {
                  await submit(
                    "request",
                    Object.fromEntries(f),
                    "درخواست دوستی ارسال شد.",
                  );
                }}
              >
                <input
                  required
                  name="username"
                  placeholder="نام کاربری دوستت"
                  dir="ltr"
                />
                <button className="primary">ارسال درخواست</button>
              </form>
            )}
            {modal === "subject" && (
              <form
                className="stack"
                action={async (f) => {
                  await submit("subject", Object.fromEntries(f));
                }}
              >
                <input required name="title" placeholder="نام درس" />
                <button className="primary">افزودن</button>
              </form>
            )}
            {modal === "create" && (
              <RoomForm
                {...{
                  ctx,
                  close,
                  slot,
                  friend:
                    page === "friends"
                      ? friends.find((p) => p.username === detail)?.id
                      : undefined,
                }}
              />
            )}
            {(modal === "item" || modal === "task") && (
              <Editor {...{ ctx, edit, close }} />
            )}
            {["delete", "reset"].includes(modal) && (
              <>
                <p>
                  {modal === "delete"
                    ? "حساب و اطلاعاتت برای همیشه حذف بشه؟"
                    : "زمان این جلسه بدون ثبت پاک بشه؟"}
                </p>
                <button
                  disabled={busy}
                  className="danger"
                  onClick={() =>
                    submit(
                      modal === "delete" ? "deleteAccount" : "reset",
                      { id: s?.id },
                      "انجام شد",
                    )
                  }
                >
                  تأیید
                </button>
              </>
            )}
          </div>
        </dialog>
      </div>
    </MotionConfig>
  );
}
