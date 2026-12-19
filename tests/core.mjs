import assert from "node:assert/strict";
import { test } from "node:test";
const base = process.env.TEST_ORIGIN || "http://localhost:3000";
function client() {
  let cookie = "";
  return async (action = "state", fields = {}, status = 200) => {
    const res = await fetch(base + "/api/study", {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ ...fields, action }),
    });
    if (res.headers.has("set-cookie"))
      cookie = res.headers.get("set-cookie").split(";")[0];
    const x = await res.json();
    assert.equal(res.status, status, `${action}: ${x.error}`);
    return x;
  };
}
const register = (c) => {
  const username = "u" + crypto.randomUUID().slice(0, 8);
  return c("register", {
    username,
    email: username + "@example.com",
    name: username,
    password: crypto.randomUUID(),
  });
};
test("friend privacy, rooms, server timers and reminders", async () => {
  const a = client(),
    b = client();
  await a("state", {}, 401);
  const A = (await register(a)).me,
    B = (await register(b)).me;
  try {
    await b("profile", { ...B, notify: true });
    await a("request", { username: B.username });
    await b("accept", { id: A.id });
    await a("start", { title: "one", duration: 5 });
    assert.equal((await b()).friends[0].session, undefined);
    const x = (await a()).session;
    await a("reset", { id: x.id });
    await a("profile", { ...A, visible: true });
    await a("start", { title: "two", duration: 10 });
    const state = await b();
    assert.equal(state.friends[0].session.title, "two");
    assert.ok(state.notices.some((n) => n.text.includes("two")));
    await a("stop", { id: state.friends[0].session.id });
    assert.ok((await a()).history[0].spent > 0);
    const { id: room } = await a("create", {
      title: "Study",
      duration: 25,
      start: Date.now(),
    });
    const code = (await a()).rooms[0].code;
    await b("join", { code });
    await a("start", { room });
    await a("start", { room }, 400);
    const s = (await a()).rooms[0].session;
    assert.equal((await b()).rooms[0].session.start, s.start);
    await b("pause", { room, id: s.id }, 400);
    await new Promise((r) => setTimeout(r, 3200));
    await a("pause", { room, id: s.id });
    assert.ok((await b()).rooms[0].session.pause);
    await a("resume", { room, id: s.id });
    await a("stop", { room, id: s.id });
    assert.ok((await b()).history.length);
    await a("item", {
      title: "reminder-test",
      subject: "math",
      time: Date.now(),
      duration: 25,
      color: "#abcdef",
      priority: 2,
      notes: "",
      reminder: 0,
    });
    await Promise.all([a(), a()]);
    assert.equal(
      (await a()).notices.filter((n) => n.text.includes("reminder-test"))
        .length,
      1,
    );
    await a("block", { id: B.id });
    await b("join", { code }, 400);
    assert.equal((await b()).friends.length, 0);
  } finally {
    await a("deleteAccount");
    await b("deleteAccount");
  }
});
