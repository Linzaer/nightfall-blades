import { chromium } from "playwright";
import assert from "node:assert/strict";
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5190 },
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
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(server.resolvedUrls.local[0] + "?dev=1");
  await page.locator(".test-map").waitFor();
  await page.keyboard.press("Escape");
  await page.locator(".home").waitFor({ timeout: 12000 });
  console.log(
    await page.evaluate(async () => {
      const { Battle } = await import("/src/battle.ts");
      const { width, ledges, deck, rise } = await import("/src/road.ts");
      const { Inputs, blank } = await import("/src/input.ts");
      const { render, loadArt } = await import("/src/render.ts");
      await loadArt();
      const input = new Inputs();
      window.input = input;
      const c = document.createElement("canvas");
      c.width = 960;
      c.height = 540;
      window.cv = c;
      let b = new Battle(false, 0, true, "road");
      const right = blank();
      right.held[3] = true;
      // Walk the front lane so that this test exercises the camera tether.
      b.players[0].y = 488;
      for (let i = 0; i < 360; i++) b.update(1 / 60, [right, blank()]);
      if (b.players[0].x - b.players[1].x > 916 || b.road.zoom > 0.84)
        throw Error("tether");
      const check = (ok, name) => {
        if (!ok) throw Error(name);
      };
      for (const [i, x] of ledges.entries()) {
        const m = new Battle(false, 0, true, "road"),
          r = m.road;
        r.next = r.encounters.length;
        r.left = x - 480;
        const [red, blue] = m.players;
        red.x = x - deck.halfWidth - 10;
        blue.x = x + deck.halfWidth + 10;
        red.y = deck.y - 5;
        blue.y = deck.y + 5;
        const left = blank();
        left.held[2] = true;
        const chest = r.props.find((o) => o.x === x + 22 && o.id === 3);
        const run = (a, d, n) => {
          for (let k = 0; k < n; k++) m.update(1 / 60, [a, d]);
        };
        run(right, left, 14);
        check(
          red.x === x - deck.halfWidth &&
            blue.x === x + deck.halfWidth &&
            !red.z &&
            !blue.z &&
            !chest.gone,
          "blocked " + x,
        );
        const dash = blank();
        dash.hit[7] = true;
        run(dash, dash, 1);
        run(right, left, 15);
        check(
          red.x === x - deck.halfWidth && blue.x === x + deck.halfWidth,
          "no dash through " + x,
        );
        const jump = blank();
        jump.hit[6] = true;
        run(jump, jump, 1);
        run(right, left, 24);
        check(!red.perched && !blue.perched && !chest.gone, "must land " + x);
        run(right, left, 17);
        for (const hero of m.players)
          check(
            hero.perched &&
              !hero.vz &&
              Math.abs(hero.z + rise(hero.x) - deck.height - rise(x)) < 0.001,
            "level deck " + x,
          );
        run(right, left, 13);
        check(chest.gone && m.players.every((p) => p.perched), "loot " + x);
        const strike = blank();
        strike.hit[5] = true;
        run(strike, strike, 1);
        run(blank(), blank(), 33);
        check(
          m.players.every((p) => p.perched && !p.vz),
          "grounded attack " + x,
        );
        run(right, left, 72);
        check(
          m.players.every((p) => !p.z && !p.perched),
          "walk off " + x,
        );
      }
      for (const y of [390, 485]) {
        const m = new Battle(false, 1, false, "road"),
          p = m.players[0];
        m.road.next = m.road.encounters.length;
        p.x = 950;
        p.y = y;
        for (let j = 0; j < 90; j++) m.update(1 / 60, [right]);
        check(p.x > 1260 && !p.z && !m.road.props[0].gone, "bypass " + y);
      }
      const g = b.road.progress;
      g.gain(100);
      g.deal();
      check(
        g.offers.length === 2 &&
          g.offers.every(
            (a, i) =>
              a.length === 3 &&
              new Set(a).size === 3 &&
              a.every((id) => id < 6 || (i ? id >= 10 : id < 10)),
          ),
        "offers",
      );
      g.choose(0, 1);
      const time = b.time;
      b.update(1 / 60, [right, right]);
      check(b.time === time && g.choosing, "both confirm");
      g.choose(1, 2);
      check(!g.choosing && b.players.every((p) => p.perks.size === 1), "grant");
      g.vendor = 1;
      g.gold = 200;
      b.players[1].hp = 80;
      g.buy(0);
      check(g.gold === 170 && b.players[1].hp === 125, "heal");
      g.buy(0);
      g.buy(2);
      g.buy(2);
      check(g.gold === 110 && b.players[1].ward, "overbuy");
      b.hitHero(b.players[1], 20);
      check(!b.players[1].ward && b.players[1].hp === 125, "ward");
      g.vendor = -1;
      b.road.save(2);
      g.gold = 0;
      b.players[1].perks.clear();
      b.road.restore();
      check(
        g.gold === 110 &&
          b.players[1].perks.size === 1 &&
          b.road.zone === 2 &&
          !b.foes.length,
        "restore",
      );
      b.players[1].perks.clear();
      b.road.restore();
      check(b.players[1].perks.size === 1, "immutable save");
      const e = new Battle(false, 0, false, "endless");
      for (let i = 0; i < 9; i++) {
        e.foes = [];
        e.update(1.6, [blank()]);
      }
      check(
        e.wave === 10 && e.foes.some((f) => f.boss) && !e.result,
        "endless scaling",
      );
      for (const d of [0, 1, 2]) {
        const x = new Battle(false, 0, false, "road", d);
        const p = x.players[0];
        x.hitHero(p, 20);
        check(
          p.hp === [113, 105, 95][d] && p.lives === [3, 1, 0][d],
          "difficulty",
        );
      }
      const results = [];
      for (const n of [1, 2]) {
        b = new Battle(false, 0, n === 2, "road");
        b.god = b.infinite = true;
        window.b = b;
        for (let i = 0; i < 30000 && !b.result; i++) {
          const a = blank();
          a.held[3] = true;
          if (b.foes.length && i % 20 === 0) a.hit[10] = true;
          const second = blank();
          second.held[3] = true;
          if (b.road.blocked) {
            a.hit[6] = !b.players[0].z;
            if (n === 2) second.hit[6] = !b.players[1].z;
          }
          b.update(1 / 60, [a, second]);
          if (b.road.progress.choosing)
            b.players.forEach((p, i) => b.road.progress.choose(i, 0));
          if (i % 180 === 0)
            render(c.getContext("2d"), b, input, [-2, -1].slice(0, n));
        }
        results.push([b.result, b.kills, b.time, b.road.zone, b.players[0].x]);
        if (b.result !== "胜利" || b.players[0].x < width - 800)
          throw Error("road " + JSON.stringify(results));
      }
      return results;
    }),
  );
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 3500 });
  const key = async (name) => {
    await page.keyboard.press(name);
    await page.waitForTimeout(120);
  };
  await page.evaluate(async () => {
    const { Battle } = await import("/src/battle.ts");
    const update = Battle.prototype.update;
    Battle.prototype.update = function (...args) {
      window.sim = this;
      return update.apply(this, args);
    };
  });
  await click("双人冒险");
  await click("出战");
  await click("跳过剧情");
  await page.waitForFunction(() => window.sim?.road, {}, { timeout: 3000 });
  await page.evaluate(() => {
    window.sim.road.progress.gain(100);
  });
  await page.waitForSelector(".scrolls", { timeout: 3000 });
  const selection = () =>
    page.evaluate(() => {
      const g = window.sim.road.progress;
      return [g.selected, g.ready];
    });
  const waiting = [
    [0, 0],
    [false, false],
  ];
  // A jump pressed during the opening guard must never turn into a hold.
  await page.keyboard.down("Space");
  await page.waitForTimeout(900);
  await page.keyboard.up("Space");
  await key("f");
  await key("j");
  await key("Space");
  await key("l");
  assert.deepEqual(await selection(), waiting);
  await key("d");
  await key("ArrowRight");
  await page.keyboard.down("Space");
  await page.waitForFunction(() => window.sim.road.progress.ready[0], null, {
    timeout: 3000,
  });
  await page.keyboard.up("Space");
  assert.deepEqual(await selection(), [
    [1, 1],
    [true, false],
  ]);
  await page.keyboard.down("l");
  await page.locator(".corner").waitFor({ timeout: 3000 });
  await page.keyboard.up("l");
  await page.evaluate(() => {
    window.sim.road.progress.gold = 100;
    window.sim.players[0].x = 155;
  });
  await key("r");
  await page.getByText("云游商人", { exact: true }).waitFor({ timeout: 3000 });
  await page.locator(".centeritem").nth(2).click();
  await click("离开");
  await key("Tab");
  await click("场景与角色");
  await page.locator(".row").first().click();
  await click("前往场景");
  await page.waitForFunction(() => window.sim.road.zone === 1);
  await page.evaluate(() => {
    for (const p of window.sim.players) p.hp = 0;
  });
  await click("从石灯继续");
  await page.waitForFunction(
    () => window.sim.players.every((p) => p.hp) && window.sim.road.zone === 1,
  );
  await page.evaluate(() => {
    const r = window.sim.road;
    r.resetAt(4);
    r.next = 16;
    r.ending = 3.58;
  });
  await page.getByText("挑战完成", { exact: true }).waitFor({ timeout: 3000 });
  assert.match(await page.locator("table").innerText(), /苍雷/);
  assert.equal(
    await page.evaluate(() =>
      Object.keys(localStorage).some((k) => k.startsWith("tb-score-")),
    ),
    false,
  );
  await click("返回主菜单");
  await click("无尽挑战");
  await click("出战");
  await page.waitForFunction(() => window.sim.mode === "endless");
  console.log("Progression, director, retry, result and survival passed");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
