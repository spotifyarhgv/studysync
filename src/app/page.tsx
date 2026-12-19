"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { api, supa, unsubscribeDevice } from "./client";
import type { Data } from "@/model";
import { motion, AnimatePresence } from "motion/react";
import Workspace from "./workspace";
import { BookOpen, ArrowLeft } from "lucide-react";
import { Logo } from "./logo";
export default function Page() {
  const path = usePathname();
  return <App initial={path} />;
}
function App({ initial }: { initial: string }) {
  const [path, setPath] = useState(initial),
    [data, setData] = useState<Data>(),
    [toast, setToast] = useState(""),
    [offline, setOffline] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const seq = useRef(0),
    offset = useRef(0),
    last = useRef<string | undefined>(undefined),
    lock = useRef(false),
    [tick, tickAt] = useState(0);
  const page = path.split("/")[1],
    auth = ["login", "register", "forgot-password", "reset"].includes(page);
  const go = useCallback((s: string) => {
    const p = s.startsWith("/") ? s : "/" + s;
    window.history.pushState({}, "", p);
    setPath(p);
    window.scrollTo(0, 0);
  }, []);
  const apply = useCallback((d: Data) => {
    offset.current = d.now - Date.now();
    tickAt(d.now);
    setData(d);
    setOffline(false);
    setError("");
    const n = d.notices[0];
    if (last.current !== undefined && n && !n.read && n.id !== last.current) {
      setToast(n.text);
      if (
        "Notification" in window &&
        Notification.permission === "granted" &&
        localStorage.deviceAlerts === d.me.id &&
        document.hidden &&
        !process.env.NEXT_PUBLIC_VAPID_KEY
      )
        try {
          new Notification("StudySync", { body: n.text });
        } catch {}
    }
    last.current = n?.id || "";
  }, []);
  const refresh = useCallback(async () => {
    const s = ++seq.current;
    try {
      const d = await api("state");
      if (s === seq.current) apply(d);
    } catch (e) {
      if (s !== seq.current) return;
      if ((e as Error).message === "auth") {
        if (location.pathname.startsWith("/invite/"))
          sessionStorage.nextPage = location.pathname;
        setData(undefined);
        go("login");
      } else {
        setOffline(true);
        setError("اتصال به سرور برقرار نشد.");
      }
    }
  }, [apply, go]);
  useEffect(() => {
    const pop = () => setPath(location.pathname);
    window.addEventListener("popstate", pop);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => window.removeEventListener("popstate", pop);
  }, []);
  useEffect(() => {
    if (auth) return;
    let live = true;
    const sync = () => {
      if (!document.hidden) void refresh();
    };
    (async () => {
      if (location.pathname === "/" && !data) {
        try {
          const session = await supa?.auth.getSession();
          if (!live) return;
          const d = await api(session?.data.session ? "state" : "demo");
          if (live) apply(d);
        } catch {
          if (live) sync();
        }
      } else sync();
    })();
    const timer = setInterval(sync, 5000),
      clock = setInterval(() => tickAt(Date.now() + offset.current), 500);
    window.addEventListener("online", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      live = false;
      clearInterval(timer);
      clearInterval(clock);
      window.removeEventListener("online", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [auth, refresh, apply]);
  const uid = data?.me.id;
  const active = data?.session;
  useEffect(() => {
    if (!active?.duration || active.pause || auth) return;
    const remaining =
      active.start +
      active.paused +
      active.duration -
      Date.now() -
      offset.current;
    const id = setTimeout(() => void refresh(), Math.max(150, remaining + 150));
    return () => clearTimeout(id);
  }, [
    active?.id,
    active?.pause,
    active?.paused,
    active?.duration,
    auth,
    refresh,
  ]);
  useEffect(() => {
    if (!uid || auth || data?.me.demo) return;
    if (!supa) {
      if (!("EventSource" in window)) return;
      const stream = new EventSource("/api/study");
      stream.onmessage = () => {
        if (!lock.current) void refresh();
      };
      return () => stream.close();
    }
    const channel = supa
      .channel("study:" + uid)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "sync_signals",
          filter: "user=eq." + uid,
        },
        () => void refresh(),
      )
      .subscribe();
    return () => {
      void supa?.removeChannel(channel);
    };
  }, [uid, refresh, data?.me.demo, auth]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3400);
    return () => clearTimeout(t);
  }, [toast]);
  async function run(action: string, body: object = {}, msg = "") {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      if (action === "logout" || action === "deleteAccount")
        await unsubscribeDevice().catch(() => {});
      const v = await api(action, body);
      if (action === "logout" || action === "deleteAccount") {
        seq.current++;
        await supa?.auth.signOut();
        setData(undefined);
        last.current = undefined;
        go("login");
      } else if (v.me) {
        apply(v);
        go(
          sessionStorage.nextPage ||
            (action === "register" ? "onboarding" : "dashboard"),
        );
        sessionStorage.removeItem("nextPage");
      } else await refresh();
      if (msg) setToast(msg);
      return v;
    } catch (e) {
      setToast(
        !navigator.onLine ? "اتصال اینترنت قطع شده." : (e as Error).message,
      );
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  const signup = page === "register",
    forgot = page === "forgot-password",
    reset = page === "reset";
  async function login(form: FormData) {
    const email = String(form.get("email")),
      password = String(form.get("password")),
      name = String(form.get("name"));
    if (!supa) {
      await run(page, Object.fromEntries(form));
      return;
    }
    setBusy(true);
    try {
      const res = signup
        ? await supa.auth.signUp({
            email,
            password,
            options: {
              data: { name },
              emailRedirectTo: location.origin + "/onboarding",
            },
          })
        : forgot
          ? await supa.auth.resetPasswordForEmail(email, {
              redirectTo: location.origin + "/reset",
            })
          : reset
            ? await supa.auth.updateUser({ password })
            : await supa.auth.signInWithPassword({ email, password });
      if (res.error) setToast("درخواست انجام نشد. اطلاعات حساب رو بررسی کن.");
      else if (
        forgot ||
        (signup && !(await supa.auth.getSession()).data.session)
      )
        setToast("ایمیلت رو برای ادامه بررسی کن.");
      else go(sessionStorage.nextPage || (signup ? "onboarding" : "dashboard"));
    } catch {
      setToast("اتصال برقرار نشد.");
    } finally {
      setBusy(false);
    }
  }
  if ((forgot || reset) && !supa)
    return (
      <div className="auth">
        <div className="card stack">
          <Logo />
          <p>بازیابی رمز از طریق ایمیل در این نسخه محلی فعال نیست.</p>
          <button onClick={() => go("login")}>بازگشت به ورود</button>
        </div>
      </div>
    );
  return (
    <>
      {auth ? (
        <div className="auth">
          <form className="card stack" action={login}>
            <Logo />
            <h1>
              {signup
                ? "ساخت حساب"
                : forgot
                  ? "بازیابی رمز"
                  : reset
                    ? "رمز جدید"
                    : "خوش برگشتی!"}
            </h1>
            {signup && (
              <>
                <input
                  name="name"
                  placeholder="نام و نام خانوادگی"
                  required
                  maxLength={35}
                />
                {!supa && (
                  <input
                    dir="ltr"
                    name="username"
                    pattern="[a-z0-9_]{3,24}"
                    placeholder="username"
                    required
                  />
                )}
              </>
            )}
            {!reset && (
              <input
                type="email"
                name="email"
                placeholder="ایمیل"
                dir="ltr"
                required
              />
            )}
            {!forgot && (
              <input
                type="password"
                name="password"
                minLength={8}
                placeholder="رمز عبور (حداقل ۸ نویسه)"
                dir="ltr"
                required
              />
            )}
            <button disabled={busy} className="primary">
              {signup
                ? "ثبت نام"
                : forgot
                  ? "ارسال لینک"
                  : reset
                    ? "ذخیره"
                    : "ورود"}{" "}
              <ArrowLeft />
            </button>
            {supa && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    supa?.auth.signInWithOAuth({
                      provider: "google",
                      options: { redirectTo: location.origin + "/dashboard" },
                    })
                  }
                >
                  ورود با گوگل
                </button>
                <button type="button" onClick={() => go("forgot-password")}>
                  فراموشی رمز
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => go(page === "login" ? "register" : "login")}
            >
              {page === "login" ? "هنوز حساب نداری؟ ثبت نام" : "ورود به حساب"}
            </button>
            <button className="link" type="button" onClick={() => run("demo")}>
              <BookOpen /> نسخه نمایشی
            </button>
          </form>
        </div>
      ) : data ? (
        <Workspace
          {...{
            path,
            go,
            data,
            run,
            now: tick,
            busy,
            offline,
            toast: setToast,
            feedback: toast,
          }}
        />
      ) : (
        <div className="loader">
          <Logo />
          {error ? (
            <button onClick={refresh}>{error} تلاش دوباره</button>
          ) : (
            <>
              <div />
              <div />
            </>
          )}
        </div>
      )}
      <AnimatePresence>
        {toast && (
          <motion.button
            className="toast"
            aria-live="polite"
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setToast("")}
          >
            {toast}
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}
