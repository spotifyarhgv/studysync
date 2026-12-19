import { chromium, expect } from "@playwright/test";
import binary from "@sparticuz/chromium";
import { test } from "node:test";
const origin = process.env.TEST_ORIGIN || "http://localhost:3000";
test("dashboard timer and planner survive navigation", async () => {
  const b = await chromium.launch({
    executablePath: await binary.executablePath(),
    args: ["--no-sandbox", "--disable-gpu"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1380, height: 920 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(12000);
    await p.goto(origin);
    const start = p
      .getByRole("button", { name: "شروع تمرکز", exact: true })
      .first();
    await p.locator(".hero").waitFor();
    console.log(
      "First dashboard visible (ms)",
      Math.round(await p.evaluate(() => performance.now())),
    );
    await start.click();
    await p
      .locator(".controls .primary")
      .getByText("مکث")
      .or(p.locator(".controls .primary").filter({ hasText: "مکث" }))
      .first()
      .click();
    await expect(p.locator(".controls .primary")).toHaveText("ادامه");
    const remaining = await p.locator(".dial strong").textContent();
    await p.reload();
    await expect(p.locator(".dial strong")).toHaveText(remaining);
    await p.locator('[title="پایان و ثبت"]').click();
    await expect(p.locator(".controls .primary")).toHaveText("شروع تمرکز");
    await p.getByText("افزودن برنامه").click();
    await p.locator("dialog input[name=title]").fill("test-plan");
    await p.locator("dialog .primary").click();
    await expect(p.locator(".plans")).toContainText("test-plan");
    await p.locator("nav").getByText("تقویم").click();
    await expect(p.locator(".month")).toBeVisible();
    await p.setViewportSize({ width: 390, height: 820 });
    await p.locator(".mobile").getByText("خانه").click();
    await expect(p.locator(".hero")).toBeVisible();
    expect(await p.evaluate(() => document.body.scrollWidth)).toBe(390);
    await p.locator(".mobile").getByText("بیشتر").click();
    await expect(p.locator("dialog")).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await b.close();
  }
});
test("independent browser contexts receive status, invitations, shared timer and pause without refresh", async () => {
  const browser = await chromium.launch({
    executablePath: await binary.executablePath(),
    args: ["--no-sandbox", "--disable-gpu"],
  });
  async function account(visible) {
    const p = await browser.newPage();
    p.setDefaultTimeout(12500);
    const username = "u" + crypto.randomUUID().slice(0, 8);
    const api = async (action, fields = {}) => {
      const response = await p.request.post(origin + "/api/study", {
        data: { action, ...fields },
      });
      const x = await response.json();
      expect(x.error).toBeUndefined();
      return x;
    };
    const { me } = await api("register", {
      name: username,
      email: username + "@example.com",
      username,
      password: crypto.randomUUID(),
    });
    await api("profile", { ...me, visible, availability: true, notify: true });
    return { p, api, me };
  }
  const a = await account(true),
    b = await account(true);
  try {
    await a.api("request", { username: b.me.username });
    await b.api("accept", { id: a.me.id });
    const v = await a.api("free", { id: b.me.id });
    expect(v.time).toBeGreaterThan(Date.now() - 60000);
    await b.p.goto(origin + "/dashboard");
    await b.p.locator(".friends").waitFor();
    await a.api("start", { title: "Calculus", duration: 25 });
    await b.p.locator(".people").getByText("Calculus").waitFor();
    const state = await a.api("state");
    await a.api("stop", { id: state.session.id });
    const { id: room } = await a.api("create", {
      start: Date.now(),
      duration: 10,
      title: "Calculus Room",
    });
    await a.api("invite", { id: b.me.id, room });
    await b.p.locator('header [title="اعلان‌ها"]').click();
    await b.p
      .locator(".notice")
      .filter({ hasText: "Calculus Room" })
      .first()
      .click();
    await b.p.getByText("پیوستن به اتاق").click();
    await b.p.locator(".roomHero").waitFor();
    await a.p.goto(origin + "/rooms/" + room);
    await a.p.locator(".roomHero button").first().click();
    await b.p.locator(".roomHero").getByText("در حال مطالعه").waitFor();
    await a.p.waitForTimeout(3400);
    await a.p.locator(".roomHero").getByText("مکث").click();
    await b.p.locator(".roomHero").getByText("مکث").waitFor();
    expect(await b.p.locator(".roomHero strong").textContent()).toBe(
      await a.p.locator(".roomHero strong").textContent(),
    );
    await b.p.reload();
    await b.p.locator(".roomHero").getByText("مکث").waitFor();
  } finally {
    await a.api("deleteAccount");
    await b.api("deleteAccount");
    await browser.close();
  }
});
