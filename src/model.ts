export type Person = {
  id: string;
  name: string;
  username: string;
  avatar: number;
  availability?: boolean;
  online?: boolean;
  session?: Session;
  ready?: boolean;
};
export type Me = Person & {
  zone: string;
  goal: number;
  autoBreak: boolean;
  visible: boolean;
  notify: boolean;
  demo: boolean;
  minutes: number;
};
export type Session = {
  id: string;
  user: string;
  room: string | null;
  title: string;
  start: number;
  pause: number | null;
  paused: number;
  duration: number;
  end: number | null;
  spent: number;
};
export type Item = {
  id: string;
  title: string;
  subject: string;
  time: number;
  duration: number;
  done: boolean;
  doing: boolean;
  color: string;
  notes: string;
  priority: number;
  task: boolean;
  reminder: number;
};
export type Room = {
  id: string;
  title: string;
  host: string;
  reminder: number;
  start: number;
  duration: number;
  code: string;
  people: Person[];
  session?: Session;
};
export type Notice = {
  id: string;
  text: string;
  time: number;
  read: boolean;
  link: string;
};
export type Data = {
  me: Me;
  now: number;
  items: Item[];
  history: Session[];
  session?: Session;
  friends: Person[];
  requests: Person[];
  sent: string[];
  rooms: Room[];
  messages: { room: string; user: string; text: string; time: number }[];
  notices: Notice[];
  subjects: string[];
};
export const fa = (v: number | string) =>
  String(v).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[+d]);
export const pad = (n: number) => String(n).padStart(2, "0");
export function elapsed(s: Session, now: number) {
  return Math.min(
    s.duration || Infinity,
    Math.max(0, (s.pause ?? s.end ?? now) - s.start - s.paused),
  );
}
export function timer(ms: number) {
  const n = Math.ceil(Math.max(0, ms) / 1000);
  return pad(Math.floor(n / 60)) + ":" + pad(n % 60);
}
const formats = new Map<
  string,
  { day: Intl.DateTimeFormat; clock: Intl.DateTimeFormat }
>();
function formatsFor(zone: string) {
  let pair = formats.get(zone);
  if (!pair) {
    pair = {
      day: new Intl.DateTimeFormat("sv-SE", { timeZone: zone }),
      clock: new Intl.DateTimeFormat("en-GB", {
        timeZone: zone,
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    if (formats.size > 500) formats.clear();
    formats.set(zone, pair);
  }
  return pair;
}
export function day(t: number, zone: string) {
  return formatsFor(zone).day.format(t);
}
export function clock(t: number, zone: string) {
  return formatsFor(zone).clock.format(t);
}
export function totals(history: Session[], zone: string) {
  const map = new Map<string, number>();
  for (const s of history) {
    if (!s.end) continue;
    const date = day(s.end, zone);
    map.set(date, (map.get(date) || 0) + s.spent);
  }
  return map;
}
export function local(date: string, time: string, zone: string) {
  const target = Date.parse(date + "T" + time + ":00Z");
  let t = target;
  for (let i = 0; i < 2; i++)
    t += target - Date.parse(day(t, zone) + "T" + clock(t, zone) + ":00Z");
  return t;
}
export const colors = ["#a18aff", "#52dfbb", "#61a8ff", "#ffb562", "#fb819e"];
