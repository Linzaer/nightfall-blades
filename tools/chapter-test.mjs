import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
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
    viewport: { width: 1152, height: 648 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.stack));
  page.setDefaultTimeout(7000);
  await page.goto(server.resolvedUrls.local[0]);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.waitForSelector(".home", { timeout: 18000 });
  const hook = () =>
    page.evaluate(async () => {
      const { Battle } = await import("/src/battle.ts");
      const old = Battle.prototype.update;
      Battle.prototype.update = function (...args) {
        window.sim = this;
        return old.apply(this, args);
      };
    });
  await hook();
  await click("双人冒险");
  const shot = async (name) => {
    if (process.argv[2])
      await page.screenshot({
        path: process.argv[2] + name + ".jpg",
        quality: 92,
      });
  };
  await page.locator(".part").click();
  await shot("lobby");
  await click("出战");
  await page.waitForSelector(".story");
  await page.waitForTimeout(1380);
  await shot("intro");
  await click("跳过剧情");
  await page.waitForFunction(() => window.sim?.section === 1);
  for (let i = 1; i <= 4; i++) {
    await page.waitForFunction((j) => window.sim?.section === j, i);
    assert.equal(await page.evaluate(() => window.sim.players.length), 2);
    if (i > 1)
      assert.ok(
        await page.evaluate(
          () =>
            window.sim.players[0].gear[2] === 12 &&
            window.sim.players[1].perks.has(14) &&
            window.sim.road.progress.gold === 333,
        ),
      );
    await page.evaluate(() => {
      const b = window.sim;
      b.players[0].gear[2] = 12;
      b.players[0].bag = [12];
      b.players[1].perks.add(14);
      b.road.progress.gold = 333;
      b.road.resetAt(4);
      b.road.save(4, true);
      b.road.ending = 0.35;
    });
    await page.waitForTimeout(200);
    await page.keyboard.press("Space");
    await page.waitForSelector("table");
    await shot("result" + i);
    if (i < 4) {
      await page.locator('button:has-text("下一节")').click();
      await page.waitForSelector(".story");
      if (i === 2)
        await page.waitForFunction(
          () => !document.querySelector(".story"),
          null,
          { timeout: 14000 },
        );
      else await page.keyboard.press("Enter");
    } else
      assert.equal(await page.locator('button:has-text("下一节")').count(), 0);
  }
  await page.reload();
  await page.waitForSelector(".home", { timeout: 15000 });
  await hook();
  await click("江湖录 · 续关");
  await page.locator('button:has-text("天魔祭坛")').click();
  await click("从石灯出发");
  await page.waitForFunction(() => window.sim?.road?.zone === 4);
  assert.equal(await page.evaluate(() => window.sim.section), 4);
  await page.keyboard.press("Escape");
  await click("返回主菜单");
  console.log(
    "Section select, skip, timed intro, co-op handoff, ending and reload passed",
  );
  const { results, pics } = await page.evaluate(async (capture) => {
    const { Battle } = await import("/src/battle.ts"),
      { blank, Inputs } = await import("/src/input.ts"),
      { render, prologue } = await import("/src/render.ts");
    const { readLamp } = await import("/src/archive.ts");
    const old = new Battle(false, 0, false, "road").road.capture(2);
    delete old.section;
    localStorage.setItem("tb-lamp-v7-1", JSON.stringify(old));
    if (readLamp(1)?.section !== 0) throw Error("legacy save");
    const cv = document.createElement("canvas");
    cv.width = 960;
    cv.height = 540;
    const c = cv.getContext("2d", { willReadFrequently: true }),
      inp = new Inputs();
    const results = [],
      pics = {};
    const snap = (name) => {
      if (capture) pics[name] = cv.toDataURL("image/jpeg", 0.93).split(",")[1];
    };
    for (let s = 1; s <= 4; s++) {
      const b = new Battle(false, 0, true, "road", 1, s),
        r = b.road;
      b.god = true;
      prologue(c, b, 1.2);
      snap("cut" + s);
      for (let j = 0; j < 5; j++) {
        r.resetAt(j);
        b.banner = 0;
        for (let i = 0; i < 4; i++)
          r.spawn(r.left + 402 + i * 124, i, false, i);
        b.fx.active = [];
        r.traps = [{ x: r.left + 370, y: 438, t: 0.6, boss: false }];
        render(c, b, inp, [-2, -1]);
        snap("zone" + s + j);
      }
      r.resetAt(4);
      r.next = r.encounters.indexOf(18440);
      r.left = 18240;
      r.checkpoint = 4;
      for (const p of b.players) p.x = 18457;
      b.update(0.016, [blank(), blank()]);
      const boss = b.foes.find((f) => f.boss);
      if (!boss) throw Error("no boss");
      boss.hp = boss.max * 0.67;
      const phases = new Set();
      for (let i = 0; i < 380; i++) {
        if (i === 165) boss.hp = boss.max * 0.31;
        b.update(1 / 60, [blank(), blank()]);
        if (boss.pattern === 3 && boss.wind) phases.add(boss.frenzy ? 2 : 1);
        if (i % 23 === 0 || i === 77) render(c, b, inp, [-2, -1]);
        if (i === 77) snap("boss" + s);
      }
      if (phases.size !== 2) throw Error("phase " + s);
      for (const n of [1, 2]) {
        const sim = new Battle(false, 0, n === 2, "road", 1, s),
          path = sim.road;
        sim.god = sim.infinite = true;
        const seen = new Set();
        let fought = false;
        for (let i = 0; i < 32000 && !sim.result; i++) {
          const states = sim.players.map((p, index) => {
            const a = blank();
            a.held[3] = true;
            if (!index && sim.foes.length && i % 20 === 0) a.hit[10] = true;
            if (path.blocked && !p.z) a.hit[6] = true;
            return a;
          });
          sim.update(1 / 60, states);
          seen.add(path.zone);
          fought ||= sim.foes.some((f) => f.boss);
          if (path.progress.choosing)
            sim.players.forEach((_, k) => path.progress.choose(k, 0));
          if (i % 270 === 0) render(c, sim, inp, [-2, -1].slice(0, n));
        }
        results.push([s, n, sim.kills, seen.size, sim.result]);
        if (sim.result !== "胜利" || seen.size !== 5 || !fought)
          throw Error("route " + JSON.stringify(results));
      }
    }
    return { results, pics };
  }, !!process.argv[2]);
  console.table(results);
  for (const [name, data] of Object.entries(pics))
    writeFileSync(process.argv[2] + name + ".jpg", Buffer.from(data, "base64"));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
