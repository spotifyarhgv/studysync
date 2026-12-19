import { useState, useEffect, useRef } from "react";
import {
  Timer,
  RotateCcw,
  Play,
  Pause,
  Maximize,
  Minimize,
  Music2,
  ChevronDown,
  BookOpen,
  Square,
  Plus,
  Settings2,
  Check,
  Coffee,
} from "lucide-react";
import { elapsed, fa, timer, clock, type Session, type Data } from "@/model";
import { motion } from "motion/react";
export type Props = {
  data: Data;
  now: number;
  path: string;
  go: (p: string) => void;
  run: (a: string, b?: object, msg?: string) => Promise<any>;
  toast: (s: string) => void;
  busy: boolean;
  feedback: string;
  offline: boolean;
};
export function Focus({
  ctx,
  full,
  open,
}: {
  ctx: Props;
  full: boolean;
  open: (s: string) => void;
}) {
  const { data: d, run, now, busy } = ctx,
    s = d.session;
  const [minutes, setMinutes] = useState(d.me.minutes),
    [title, setTitle] = useState(""),
    [immersive, expand] = useState(false),
    [mode, setMode] = useState(
      d.me.minutes === 25 ? 0 : d.me.minutes === 50 ? 1 : 2,
    );
  const sub = s?.title || title || d.subjects[0] || "مطالعه آزاد";
  const duration = s ? s.duration : minutes * 60000,
    spent = s ? elapsed(s, now) : 0,
    left = duration ? duration - spent : spent;
  const last = useRef<Session | undefined>(s);
  useEffect(() => {
    if (
      last.current &&
      !s &&
      elapsed(last.current, now) >= last.current.duration &&
      last.current.duration
    ) {
      if (last.current.title === "استراحت") {
        setTitle("");
        setMode(0);
        setMinutes(25);
      } else {
        setMinutes(last.current.duration >= 3000000 ? 10 : 5);
        setMode(2);
        setTitle("استراحت");
      }
    }
    last.current = s;
  }, [s, now]);
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") expand(false);
    }
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);
  useEffect(() => {
    if (!s || s.pause || !navigator.wakeLock || !immersive) return;
    let wake: WakeLockSentinel | undefined;
    let closed = false;
    navigator.wakeLock
      .request("screen")
      .then((w) => {
        if (closed) void w.release();
        else wake = w;
      })
      .catch(() => {});
    return () => {
      closed = true;
      void wake?.release();
    };
  }, [immersive, s?.id, s?.pause]);
  return (
    <section
      className={
        "hero card " +
        (full ? "full " : "") +
        (immersive ? "immersive " : "") +
        (s?.pause ? "paused" : "") +
        (s && !s.pause ? " running" : "")
      }
    >
      <button
        className="bare maximize"
        aria-label="تمام صفحه"
        onClick={() => expand(!immersive)}
      >
        {immersive ? <Minimize /> : <Maximize />}
      </button>
      <div className="heroInfo">
        <h2>
          <Timer /> تایمر تمرکز
        </h2>
        <div className="modes">
          {["پومودورو", "تمرکز عمیق", "سفارشی"].map((m, i) => (
            <button
              key={m}
              disabled={!!s}
              className={mode === i ? "chosen" : ""}
              onClick={() => {
                setMode(i);
                setMinutes([25, 50, 90][i]);
                if (title === "استراحت") setTitle("");
              }}
            >
              {m}
            </button>
          ))}
        </div>
        {mode === 2 && !s ? (
          <div className="custom">
            <input
              aria-label="دقیقه"
              type="number"
              min="0"
              max="240"
              value={minutes}
              onChange={(e) => setMinutes(+e.target.value)}
            />
            <span>{minutes ? "دقیقه" : "کرنومتر"}</span>
            <button onClick={() => setMinutes(0)}>کرنومتر</button>
            <button
              aria-label="استراحت"
              onClick={() => {
                setMinutes(5);
                setTitle("استراحت");
              }}
            >
              <Coffee />
            </button>
          </div>
        ) : null}
        <label className="subject">
          <BookOpen />
          <select
            disabled={!!s}
            aria-label="درس"
            value={sub}
            onChange={(e) =>
              e.target.value === "+"
                ? open("subject")
                : setTitle(e.target.value)
            }
          >
            {Array.from(
              new Set([
                ...d.subjects,
                ...d.items.filter((i) => !i.done).map((i) => i.title),
                sub,
              ]),
            ).map((t) => (
              <option key={t}>{t}</option>
            ))}
            <option value="+">＋ افزودن درس</option>
          </select>
          <ChevronDown />
        </label>
        <div className="controls">
          <button
            disabled={busy}
            className="primary"
            onClick={() =>
              s
                ? run(s.pause ? "resume" : "pause", { id: s.id })
                : run("start", { title: sub, duration: minutes })
            }
          >
            {s && !s.pause ? (
              <Pause fill="currentColor" />
            ) : (
              <Play fill="currentColor" />
            )}
            {s ? (s.pause ? "ادامه" : "مکث") : "شروع تمرکز"}
          </button>
          {s ? (
            <>
              <button
                title="پایان و ثبت"
                onClick={() => run("stop", { id: s.id }, "زمان مطالعه ثبت شد")}
              >
                <Square size={17} />
              </button>
              {!!duration && (
                <button
                  title="۵ دقیقه بیشتر"
                  onClick={() => run("extend", { id: s.id })}
                >
                  <Plus />
                </button>
              )}
            </>
          ) : null}
          <button
            title="بازنشانی"
            onClick={() =>
              s
                ? open("reset")
                : (setMinutes(d.me.minutes),
                  setMode(d.me.minutes === 25 ? 0 : 2),
                  setTitle(""))
            }
          >
            <RotateCcw />
          </button>
          {!s && (
            <button title="صدای محیط" onClick={() => open("sound")}>
              <Music2 />
            </button>
          )}
        </div>
      </div>
      <div className="dial" dir="ltr">
        <svg viewBox="0 0 260 260">
          <defs>
            <linearGradient id="ring">
              <stop stopColor="#aa96ff" />
              <stop offset=".5" stopColor="#8163ff" />
              <stop offset="1" stopColor="#c5baff" />
            </linearGradient>
          </defs>
          <circle
            cx="130"
            cy="130"
            r="116"
            fill="#11112755"
            stroke="#ffffff25"
            strokeWidth="6"
          />
          <motion.circle
            cx="130"
            cy="130"
            r="116"
            fill="none"
            stroke="url(#ring)"
            strokeWidth="6"
            strokeLinecap="round"
            transform="rotate(-90 130 130)"
            initial={false}
            animate={{ pathLength: duration ? left / duration : 1 }}
            transition={{ duration: 0.55 }}
          />
          <g stroke="#e7e2ff">
            {Array.from({ length: 60 }, (_, i) => (
              <line
                key={i}
                x1="130"
                x2="130"
                y1="25"
                y2={i % 5 ? 28 : 32}
                opacity={i % 5 ? 0.29 : 0.78}
                strokeWidth={i % 5 ? 1 : 2}
                transform={`rotate(${i * 6} 130 130)`}
              />
            ))}
          </g>
          <circle
            className="knob"
            cx="130"
            cy="14"
            r="6"
            fill="white"
            transform={`rotate(${duration ? (360 * left) / duration : 0} 130 130)`}
          />
        </svg>
        <div>
          <strong>{timer(left)}</strong>
          <span dir="rtl">
            {s?.pause
              ? "مکث"
              : !duration
                ? "کرنومتر"
                : `پایان در ${fa(clock(now + left, d.me.zone))}`}
          </span>
        </div>
      </div>
      {s && (
        <button
          className="bare music"
          title="صدای محیط"
          onClick={() => open("sound")}
        >
          <Music2 />
        </button>
      )}
    </section>
  );
}
export function Sound({ visible }: { visible: boolean }) {
  const [levels, set] = useState([0, 0, 0]);
  const context = useRef<AudioContext | null>(null),
    gains = useRef<GainNode[]>([]);
  useEffect(
    () => () => {
      void context.current?.close();
    },
    [],
  );
  function volume(i: number, n: number) {
    const c = (context.current ??= new AudioContext());
    void c.resume();
    if (!gains.current[i]) {
      const buf = c.createBuffer(1, c.sampleRate * 4, c.sampleRate),
        a = buf.getChannelData(0);
      let v = 0;
      for (let j = 0; j < a.length; j++) {
        const w = Math.random() * 2 - 1;
        v = (v + 0.02 * w) / 1.02;
        a[j] =
          i === 1
            ? v * 4
            : i === 2
              ? w * (0.45 + 0.35 * Math.sin((j * Math.PI * 2) / a.length))
              : w;
      }
      const source = c.createBufferSource();
      source.buffer = buf;
      source.loop = true;
      const gain = c.createGain();
      gain.gain.value = 0;
      gains.current[i] = gain;
      source.connect(gain).connect(c.destination);
      source.start();
    }
    gains.current[i].gain.setTargetAtTime(n / 500, c.currentTime, 0.15);
    set((x) => x.map((v, j) => (j === i ? n : v)));
  }
  return (
    <div className="stack" style={{ display: visible ? "flex" : "none" }}>
      {["نویز سفید", "نویز قهوه‌ای", "موج دریا"].map((t, i) => (
        <label key={t}>
          {t}
          <input
            type="range"
            value={levels[i]}
            onChange={(e) => volume(i, +e.target.value)}
          />
        </label>
      ))}
      <button onClick={() => levels.forEach((_, i) => volume(i, 0))}>
        قطع صدا
      </button>
    </div>
  );
}
