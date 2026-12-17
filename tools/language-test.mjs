import { chromium } from "playwright";
import { createServer } from "vite";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const offline = process.argv.includes("--offline");
const server = offline
  ? null
  : await createServer({
      server: { host: "127.0.0.1", port: 5217, hmr: false },
      logLevel: "error",
    });
await server?.listen();
const url =
  server?.resolvedUrls.local[0] ??
  pathToFileURL("dist/Nightfall-Blades.html").href;
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({
    locale: "en-US",
    offline,
    viewport: { width: 1280, height: 720 },
  });
  page.setDefaultTimeout(offline ? 18000 : 7000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.labels = new Set();
    const draw = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      if (document.documentElement.lang === "en")
        window.labels.add(String(text));
      return draw.call(this, text, ...args);
    };
  });
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const key = (k) => page.keyboard.press(k);
  async function check(name) {
    await page.waitForTimeout(200);
    if (process.env.SHOTS)
      await page.screenshot({
        path: process.env.SHOTS + name + ".jpg",
        quality: 90,
      });
    const issues = await page.evaluate(() => {
      const problems = [];
      for (const el of document.querySelectorAll(
        "#ui *:not(.seal,.language)",
      )) {
        const text =
          [...el.childNodes]
            .filter((n) => n.nodeType === 3)
            .map((n) => n.textContent)
            .join("") +
          (el.getAttribute("aria-label") || "") +
          (el.getAttribute("title") || "");
        if (/[一-龥]/.test(text)) problems.push(text);
        if (
          el.matches(
            "button,.panel,.card,.map-line,.badges>div,.memory,.perk-guide",
          ) &&
          (el.scrollWidth > el.clientWidth + 2 ||
            el.scrollHeight > el.clientHeight + 2)
        )
          problems.push(
            el.className +
              " " +
              el.textContent.slice(0, 45) +
              " " +
              [
                el.scrollWidth,
                el.clientWidth,
                el.scrollHeight,
                el.clientHeight,
              ],
          );
      }
      return problems;
    });
    if (issues.length) errors.push({ name, issues });
  }
  await page.goto(url);
  await page.locator(".home").waitFor();
  await check("home");
  await click("简体中文");
  await page.reload();
  await page.getByText("单人冒险", { exact: true }).waitFor();
  assert.equal(await page.locator("html").getAttribute("lang"), "zh-CN");
  await click("游戏设置");
  await click("English");
  await check("audio");
  await click("Controls");
  await check("keys");
  await page.reload();
  if (!offline)
    await page.evaluate(async () => {
      const { translate } = await import("/src/i18n.ts");
      const { chapter, sectionFoes } = await import("/src/chapter.ts");
      const { slots, items } = await import("/src/gear.ts");
      const { badges } = await import("/src/archive.ts");
      function checkData(value) {
        if (typeof value === "string" && /[一-龥]/.test(value)) {
          const result = translate(value);
          if (!result.trim() || /[一-龥]/.test(result))
            throw new Error("Missing translation for " + value);
        } else if (value && typeof value === "object") {
          Object.values(value).forEach(checkData);
        }
      }
      checkData([chapter, sectionFoes, slots, items, badges]);
    });
  async function watchBattle() {
    if (!offline)
      await page.evaluate(async () => {
        const { Battle } = await import("/src/battle.ts");
        const update = Battle.prototype.update;
        Battle.prototype.update = function (...args) {
          window.sim = this;
          return update.apply(this, args);
        };
      });
  }
  await watchBattle();
  await click("Journal & Saves");
  await check("journal");
  await click("Night Journal · Spoilers");
  for (let i = 0; i < 5; i++) {
    await check("memory" + i);
    await key("ArrowRight");
  }
  await key("Escape");
  await click("Back");
  await click("Solo Adventure");
  for (let i = 0; i < 5; i++) {
    await check("solo" + i);
    assert.ok(
      await page.locator(".part").evaluate((el) => el.offsetHeight <= 46),
    );
    await page.locator(".part").click();
  }
  await click("Back");
  await click("Local Co-op");
  await check("duo");
  await click("Start");
  await page.waitForFunction(() =>
    [...window.labels].some((t) => t.includes("Qinglan")),
  );
  await check("intro");
  await click("Skip");
  await page.waitForSelector(".corner");
  await check("play");
  if (!offline) {
    await page.evaluate(() => {
      const g = window.sim.road.progress;
      g.gold = 300;
      g.vendor = 0;
    });
    await page.getByText("Buy gear").waitFor();
    await check("shop");
    await click("Buy gear");
    await check("gear");
    await click("Back");
    await click("Leave");
    await page.evaluate(() => window.sim.road.progress.gain(100));
    await page.locator(".perks").waitFor();
    await check("level");
    await page.waitForTimeout(420);
    await page.keyboard.down("Space");
    await page.keyboard.down("l");
    await page.locator(".perks").waitFor({ state: "detached" });
    await page.keyboard.up("Space");
    await page.keyboard.up("l");
  }
  await key("Escape");
  await check("pause");
  await click("简体中文");
  await page.getByText("继续挑战", { exact: true }).waitFor();
  await click("English");
  await page.getByText("Resume", { exact: true }).waitFor();
  await click("Inventory");
  await check("bag");
  await key("Escape");
  assert.equal(await page.getByText("Demo Tools").count(), 0);
  assert.deepEqual(
    await page.evaluate(() =>
      [...window.labels].filter((t) => /[一-龥]/.test(t)),
    ),
    [],
  );
  const toolsURL = offline
    ? pathToFileURL("output/Nightfall-Blades-DEV.html").href
    : url;
  await page.goto(toolsURL + "?dev=1&players=2");
  await page.locator(".test-map").waitFor();
  await watchBattle();
  await click("Boss · Eclipse Demon");
  await page.locator(".corner").waitFor();
  await key("Tab");
  assert.equal(await page.getByText("PixelFX").count(), 0);
  await check("debug");
  await click("Scene & Heroes");
  await check("director");
  await key("0");
  await page.locator(".test-map").waitFor();
  assert.equal(await page.locator(".destination").count(), 35);
  await check("stages");
  await click("简体中文");
  await page.getByText("开发选关", { exact: true }).waitFor();
  await click("English");
  await click("Boss · Eclipse Demon");
  await page.waitForFunction(() =>
    [...window.labels].some((t) => t.includes("Fusion ready")),
  );
  await key("y");
  await key("o");
  await page.waitForFunction(() => window.labels.has("FUSION ULTIMATE"));
  await check("fusion");
  if (!offline) {
    await page.waitForTimeout(2500);
    await page.evaluate(() => {
      window.sim.result = "胜利";
    });
    await page.getByText("Victory", { exact: true }).waitFor();
    await check("won");
  }
  const residual = await page.evaluate(() =>
    [...window.labels].filter((t) => /[一-龥]/.test(t)),
  );
  assert.deepEqual(residual, []);
  assert.deepEqual(errors, []);
  console.log(
    "Languages, preference, English UI, chapters and co-op HUD passed",
    offline ? "offline" : "online",
  );
} catch (e) {
  console.log(
    await browser.contexts()[0].pages()[0].locator("#ui").innerText(),
  );
  throw e;
} finally {
  await browser.close();
  await server?.close();
}
