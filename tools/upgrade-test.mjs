// Exercise real menu input via the development map, including consecutive offers.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5197, hmr: false },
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
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    window.pads = ["Xbox", "Custom"].map((id, index) => ({
      id,
      index,
      connected: true,
      mapping: index ? "" : "standard",
      axes: [0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })),
    }));
    Object.defineProperty(navigator, "getGamepads", {
      value: () => window.pads,
    });
    localStorage.tbBindings = JSON.stringify({
      padCustom: "12 13 14 15 2 3 1 0 4 5 7 9".split(" "),
    });
  });
  await page.goto(server.resolvedUrls.local[0] + "?dev=1");
  const map = page.locator(".test-map"),
    play = page.locator(".corner"),
    menu = page.locator(".perks");
  await map.waitFor({ timeout: 20000 });
  await page.evaluate(async () => {
    const { Battle } = await import("/src/battle.ts");
    const update = Battle.prototype.update;
    Battle.prototype.update = function (...args) {
      window.sim = this;
      return update.apply(this, args);
    };
  });
  const key = page.keyboard;
  const pad = (i, n, on) =>
    page.evaluate(
      ([i, n, on]) => {
        window.pads[i].buttons[n].pressed = on;
      },
      [i, n, on],
    );
  const start = async () => {
    await page.evaluate(() => {
      window.sim = null;
    });
    await page.locator(".area").first().click();
    await play.waitFor();
    await page.waitForFunction(() => window.sim?.time > 0);
  };
  const upgrade = async (count = 1) => {
    await page.evaluate((count) => {
      const g = window.sim.road.progress;
      for (let i = 0; i < count; i++) g.gain(g.cost);
    }, count);
    await menu.waitFor();
  };
  const sizes = () =>
    page.evaluate(() => window.sim.players.map((p) => p.perks.size));
  const wait = (ms) => page.waitForTimeout(ms);
  const filling = () =>
    page
      .getByText(/确认中/)
      .first()
      .waitFor();
  await start();
  await key.down("Space");
  await upgrade(2);
  await wait(950);
  assert.deepEqual(await sizes(), [0]);
  await key.up("Space");
  await wait(100);
  const time = await page.evaluate(() => window.sim.time);
  for (let n = 0; n < 12; n++) {
    await key.press(["f", "t", "h", "Space"][n % 4]);
    await wait(53);
  }
  await wait(90);
  await key.down("Space");
  await filling();
  await key.press("d");
  await wait(620);
  assert.deepEqual(await sizes(), [0]);
  assert.equal(await page.evaluate(() => window.sim.time), time);
  assert.equal(
    await page.evaluate(() => window.sim.road.progress.selected[0]),
    1,
  );
  await key.up("Space");
  await wait(100);
  await key.down("Space");
  await filling();
  await key.press("Escape");
  await page.getByText("继续挑战", { exact: true }).click();
  await menu.waitFor();
  await wait(850);
  assert.deepEqual(await sizes(), [0]);
  await key.up("Space");
  await wait(100);
  await key.down("Space");
  await page.waitForFunction(
    () =>
      window.sim.players[0].perks.size === 1 &&
      window.sim.road.progress.choosing,
  );
  await wait(950);
  assert.deepEqual(await sizes(), [1]);
  await key.up("Space");
  const card = menu.locator(".scroll").last();
  await card.click();
  await wait(580);
  assert.deepEqual(await sizes(), [1]);
  await card.hover();
  await page.mouse.down();
  await filling();
  await page.mouse.move(5, 5);
  await wait(500);
  await page.mouse.up();
  assert.deepEqual(await sizes(), [1]);
  await card.hover();
  await page.mouse.down();
  await play.waitFor();
  await page.mouse.up();
  assert.deepEqual(await sizes(), [2]);
  console.log(
    "Solo: held input, mash, switch, pause, consecutive offers, pointer passed",
  );
  await key.press("0");
  await map.waitFor();
  const option = (n) => map.locator(".options button").nth(n).click();
  await option(1); // Keyboard + first available pad
  await start();
  await pad(0, 0, true);
  await upgrade();
  await wait(920);
  assert.deepEqual(await page.evaluate(() => window.sim.road.progress.ready), [
    false,
    false,
  ]);
  await pad(0, 0, false);
  await wait(110);
  assert.match(await menu.innerText(), /长按 A 确认/);
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] });
  await key.down("Space");
  await pad(0, 0, true);
  await play.waitFor();
  await key.up("Space");
  await pad(0, 0, false);
  assert.deepEqual(await sizes(), [1, 1]);
  await key.press("0");
  await map.waitFor();
  await option(5);
  await option(5); // 1P moves from the left keyboard to the right keyboard to the custom pad
  await start();
  await upgrade();
  await wait(600);
  assert.match(await menu.innerText(), /长按 B 确认/);
  await pad(1, 0, true);
  await pad(0, 2, true);
  await wait(620);
  await pad(1, 0, false);
  await pad(0, 2, false);
  assert.deepEqual(await page.evaluate(() => window.sim.road.progress.ready), [
    false,
    false,
  ]);
  await pad(1, 1, true);
  await page.waitForFunction(() => window.sim.road.progress.ready[0]);
  await pad(1, 1, false);
  await pad(0, 0, true);
  await play.waitFor();
  await pad(0, 0, false);
  assert.deepEqual(await sizes(), [1, 1]);
  assert.deepEqual(errors, []);
  console.log("Mixed inputs and two pads with remapped jump passed");
} finally {
  await browser.close();
  await server.close();
}
