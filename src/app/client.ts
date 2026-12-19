import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const supa = url && key ? createClient(url, key) : null;
export async function api(action: string, data: object = {}) {
  const token = (await supa?.auth.getSession())?.data.session?.access_token;
  const r = await fetch("/api/study", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ action, ...data }),
  });
  const v = await r.json();
  if (!r.ok)
    throw new Error(r.status === 401 ? "auth" : v.error || "اتصال برقرار نشد.");
  return v;
}
export const paths = [
  "dashboard",
  "focus",
  "planner",
  "calendar",
  "rooms",
  "friends",
  "tasks",
  "analytics",
  "goals",
  "notifications",
  "settings",
  "subjects",
  "profile",
];
export const titles = [
  "خانه",
  "تمرکز",
  "برنامه‌ریزی",
  "تقویم",
  "اتاق‌های مطالعه",
  "دوستان",
  "وظایف",
  "گزارش‌ها",
  "اهداف",
  "اعلان‌ها",
  "تنظیمات",
  "درس‌ها",
  "پروفایل",
];

export async function unsubscribeDevice() {
  localStorage.removeItem("deviceAlerts");
  if (!("serviceWorker" in navigator)) return;
  const sw = await navigator.serviceWorker.getRegistration();
  const sub = await sw?.pushManager?.getSubscription();
  if (!sub) return;
  try {
    await api("unsubscribe", { endpoint: sub.endpoint });
  } finally {
    await sub.unsubscribe();
  }
}
