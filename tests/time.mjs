import { test } from "node:test";
import assert from "node:assert/strict";
import { day, clock, local, elapsed, timer } from "../src/model.ts";
import { toGregorian } from "jalaali-js";
test("paused time, resumed time, expiry and stopwatch", () => {
  const session = { start: 1000, paused: 500, pause: 6500, duration: 60000 };
  assert.equal(timer(elapsed(session, 13000)), "00:05");
  session.pause = null;
  assert.equal(elapsed(session, 90000), 60000);
  session.duration = 0;
  assert.equal(elapsed(session, 90000), 88500);
});
test("Nowruz local midnight conversion", () => {
  assert.deepEqual(toGregorian(1404, 1, 1), { gy: 2025, gm: 3, gd: 21 });
  const t = local("2025-03-21", "00:02", "Asia/Tehran");
  assert.equal(day(t, "UTC"), "2025-03-20");
  assert.equal(clock(t, "UTC"), "20:32");
  assert.equal(day(t, "Asia/Tehran"), "2025-03-21");
});
