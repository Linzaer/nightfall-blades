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
  const page = await browser.newPage({
    locale: "zh-CN",
    viewport: { width: 1280, height: 720 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.stack));
  page.setDefaultTimeout(8000);
  const url = server.resolvedUrls.local[0] + "?dev=1";
  await page.goto(url);
  const map = page.locator(".test-map");
  const key = (k) => page.keyboard.press(k);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await map.waitFor({ timeout: 20000 });
  assert.equal(await page.locator(".destination").count(), 35);
  await page.evaluate(async () => {
    localStorage["tb-lamp-v7-1"] = "existing";
    localStorage["tb-lamp-v7-2"] = "existing";
    const { Battle } = await import("/src/battle.ts");
    const update = Battle.prototype.update;
    Battle.prototype.update = function (...args) {
      window.sim = this;
      return update.apply(this, args);
    };
  });
  const getStore = () =>
    page.evaluate(() =>
      Object.fromEntries(
        Object.entries(localStorage).filter(([k]) => k.startsWith("tb-")),
      ),
    );
  const original = await getStore();
  const expectBattle = async (s, z, boss = false) => {
    await page.waitForFunction(
      ([s, z, boss]) => {
        const b = window.sim;
        return (
          b?.section === s &&
          b.demo &&
          b.road.zone === z &&
          b.foes.some((f) => f.boss) === boss &&
          b.road.checkpoint === z
        );
      },
      [s, z, boss],
    );
  };
  for (let s = 0; s < 5; s++) {
    for (let spot = 0; spot < 7; spot++) {
      await page.evaluate(() => (window.sim = null));
      await page
        .locator(".destination")
        .nth(s * 7 + spot)
        .click();
      if (!spot) await click("跳过剧情");
      await expectBattle(s, Math.max(0, Math.min(spot - 1, 4)), spot === 6);
      assert.equal(
        await page.evaluate(
          () =>
            window.sim.god &&
            window.sim.infinite &&
            window.sim.players.length === 1,
        ),
        true,
      );
      await key("0");
      await map.waitFor();
    }
  }
  console.log("All 25 areas, 5 openings and 5 bosses passed");
  for (const i of [0, 1, 2, 3, 4])
    await page.locator(".options button").nth(i).click();
  await click("首领战 · 镇山鬼将");
  await expectBattle(0, 4, true);
  assert.deepEqual(
    await page.evaluate(() => {
      const b = window.sim;
      return [
        b.players.map((p) => p.type),
        b.god,
        b.infinite,
        b.difficulty,
        b.foes.find((f) => f.boss).max,
        b.road.save(4, true),
      ];
    }),
    [[1, 0], false, false, 2, Math.round(1380 * 1.35 * 1.7), false],
  );
  await page.evaluate(() => {
    window.oldSim = window.sim;
  });
  await key("Backspace");
  await page.waitForFunction(() => window.oldSim !== window.sim);
  await expectBattle(0, 4, true);
  await key("]");
  await expectBattle(1, 0);
  await key("[");
  await expectBattle(0, 4);
  await page.evaluate(() => {
    window.sim.perfect = 1;
    window.sim.result = "胜利";
  });
  await click("下一节 · 古寺妖踪");
  await click("跳过剧情");
  await expectBattle(1, 0);
  assert.deepEqual(await getStore(), original);
  await key("Escape");
  await click("返回主菜单");
  await click("单人冒险");
  await click("出战");
  await click("跳过剧情");
  await page.waitForFunction(
    () => !window.sim.demo && !window.sim.god && !window.sim.infinite,
  );
  await page.evaluate(() => (window.oldSim = window.sim));
  await key("0");
  await map.waitFor();
  await key("Escape");
  await page.waitForSelector(".corner");
  assert.equal(
    await page.evaluate(() => window.oldSim === window.sim && !window.sim.demo),
    true,
  );
  await key("2");
  await key("Tab");
  await page.getByText("演示工具", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => window.sim.fx.enabled), true);
  assert.equal(await page.getByText(/PixelFX|切换特效/).count(), 0);
  await click("开发选关 · 0");
  await map.waitFor();
  await key("ArrowDown");
  await key("Enter");
  await expectBattle(1, 0);
  for (const query of ["&stage=03", "&boss=5", "&stage=26"]) {
    await page.goto(url + query);
    await page.waitForSelector(
      query.endsWith("26") ? ".test-map" : ".corner .dev-link",
      { timeout: 15000 },
    );
  }
  await page.addInitScript(() => {
    window.captions = new Set();
    const print = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      if (String(text).replaceAll(" ", "").includes("合体"))
        window.captions.add(text);
      return print.call(this, text, ...args);
    };
  });
  await page.goto(url + "&boss=5&players=2");
  await page.waitForFunction(() =>
    window.captions.has("合体就绪  ·  1P [Y] + 2P [O]"),
  );
  await key("y");
  await page.waitForFunction(() =>
    window.captions.has("合体接招  ·  2P 按 [O]"),
  );
  await key("o");
  await page.waitForFunction(() => window.captions.has("合 体 奥 义"));
  console.log(
    "Shared-keyboard boss shortcut, ready prompt and cross-player input passed",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Co-op scaling, assists, restart, cross-section shortcuts, save isolation, normal play, cancellation and links passed",
  );
} finally {
  await browser.close();
  await server.close();
}
