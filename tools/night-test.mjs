import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5199, hmr: false },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const p = await browser.newPage({
    locale: "zh-CN",
    viewport: { width: 1280, height: 720 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.stack));
  p.setDefaultTimeout(8000);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  async function expectFont(selector, family) {
    const current = await p
      .locator(selector)
      .first()
      .evaluate(
        (element) => getComputedStyle(element).fontFamily.split(",")[0],
      );
    assert.equal(current, family, selector);
  }
  async function shot(name) {
    if (process.argv[2])
      await p.screenshot({
        path: process.argv[2] + name + ".jpg",
        quality: 95,
      });
  }
  await p.goto(server.resolvedUrls.local[0]);
  await p.locator(".home").waitFor({ timeout: 18000 });
  assert.equal(await p.title(), "斩夜行｜NIGHTFALL BLADES");
  assert.equal(await p.locator(".logo").getAttribute("alt"), "斩夜行");
  assert.equal(await p.locator(".titleen").textContent(), "NIGHTFALL BLADES");
  assert.equal(
    await p.locator(".motto").textContent(),
    "一人执火，一人引雷。双刃出鞘，斩尽长夜。",
  );
  await p.waitForTimeout(400);
  await expectFont(".home button", "NightSong");
  await expectFont("kbd", "NightHei");
  await expectFont(".motto", "NightKai");
  await shot("home");
  await click("单人冒险");
  for (let i = 0; i < 5; i++) {
    const row = p.locator(".part");
    assert.ok(
      await row.evaluate(
        (el) => el.offsetHeight <= 46 && el.scrollWidth <= el.clientWidth,
      ),
      "Single player chapter selection should fit one line",
    );
    await row.click();
  }
  await click("返回");
  await click("江湖录 · 续关");
  await expectFont("td:nth-child(2)", "NightDigits");
  await shot("journal");
  await click("夜行手记 · 含剧透");
  for (const name of [
    "鬼将的掌心",
    "缝在鞋里的路",
    "歌的最后两拍",
    "隔着炉火敲门",
    "灯火如初",
  ]) {
    await p.getByRole("heading", { name, exact: true }).waitFor();
    await expectFont(".memory p", "NightKai");
    await shot("memory-" + name);
    await p.keyboard.press("ArrowRight");
  }
  await p.getByText("鬼将的掌心", { exact: true }).waitFor();
  await p.keyboard.press("Escape");
  await click("返回");
  await click("双人冒险");
  await expectFont(".card p", "NightBrush");
  await expectFont(".part", "NightScript");
  await shot("lobby");
  await p.locator(".part").click();
  await click("出战");
  await p.locator(".story").waitFor();
  await p.waitForTimeout(1400);
  await shot("temple-intro");
  await click("跳过剧情");
  await p.keyboard.press("Escape");
  await click("江湖录");
  await click("夜行手记 · 含剧透");
  await p.getByText("缝在鞋里的路", { exact: true }).waitFor();
  await click("返回江湖录");
  await click("返回");
  await click("继续挑战");
  await p.keyboard.press("0");
  await p.waitForTimeout(100);
  assert.equal(await p.locator(".corner").count(), 1);
  await p.goto(server.resolvedUrls.local[0] + "?dev=1&players=2");
  await p.locator(".test-map").waitFor();
  await shot("map");
  await p.locator(".chief").last().click();
  await p.waitForTimeout(660);
  await shot("boss-entry");
  assert.deepEqual(errors, []);
  console.log(
    "Brand, five notes, keyboard navigation, chapter intro and pause/resume passed",
  );
} finally {
  await browser.close();
  await server.close();
}
