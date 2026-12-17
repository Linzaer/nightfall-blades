import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5193 },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({
    locale: "zh-CN",
    viewport: { width: 1440, height: 810 },
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const watch = async () => {
    await page.locator(".home").waitFor({ timeout: 15000 });
    await page.evaluate(async () => {
      const { Battle } = await import("/src/battle.ts");
      const update = Battle.prototype.update;
      Battle.prototype.update = function (...args) {
        window.game = this;
        return update.apply(this, args);
      };
    });
  };
  const click = (name) =>
    page.getByRole("button", { name, exact: typeof name === "string" }).click();
  const screen = async (name) => {
    await page.screenshot({ path: "/tmp/tb7-" + name + ".jpg" });
    if (await page.locator(".panel").count())
      assert.ok(
        await page
          .locator(".panel")
          .evaluate(
            (p) =>
              p.scrollHeight <= p.clientHeight + 2 &&
              p.getBoundingClientRect().bottom <= innerHeight,
          ),
        name + " overflow",
      );
  };
  await page.goto(server.resolvedUrls.local[0]);
  await watch();
  await screen("home");
  const images = await page.evaluate(async () => {
    const { Battle } = await import("/src/battle.ts"),
      { render, loadArt } = await import("/src/render.ts"),
      { Inputs } = await import("/src/input.ts"),
      { equip } = await import("/src/gear.ts"),
      { readLamp, award } = await import("/src/archive.ts");
    const ok = (x, name) => {
      if (!x) throw Error(name);
    };
    const input = new Inputs(),
      canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 540;
    await loadArt();
    const images = {};
    const shot = (name, b) => {
      b.banner = 0;
      render(
        canvas.getContext("2d"),
        b,
        input,
        [-2, -1].slice(0, b.players.length),
      );
      images[name] = canvas.toDataURL("image/jpeg", 0.96).split(",")[1];
    };
    const state = (key) => {
      const hit = [];
      if (key) hit[key] = true;
      return { held: [], hit };
    };
    const step = (b, n = 1, k, j) => {
      for (let i = 0; i < n; i++)
        b.update(1 / 60, [state(i ? 0 : k), state(i ? 0 : j)]);
    };
    for (const duo of [false, true]) {
      const b = new Battle(false, 0, duo, "road"),
        r = b.road,
        p = b.players[0],
        mate = b.players.at(-1),
        f = r.spawn(414, 1, false, 2);
      p.y = mate.y = f.y = 435;
      f.hp = 500;
      f.delay = 4;
      f.dir = 1;
      if (duo) mate.x = 295;
      step(b, 18, 5);
      ok(f.thrown && p.pursuit, "launch");
      step(b, 5, duo ? 0 : 4, duo ? 4 : 0);
      ok(
        mate.move === 13 && mate.z,
        "pursuit " + [mate.move, mate.z, f.z, f.x, mate.x],
      );
      if (duo) {
        ok(b.assists === 1, "relay");
        shot("relay", b);
      }
      step(b, 8, duo ? 0 : 5, duo ? 5 : 0);
      ok(
        b.assists === (duo ? 1 : 0) &&
          mate.move === 14 &&
          (f.vz < 0 || f.bounce),
        "slam " +
          [
            mate.move,
            f.vz,
            f.z,
            f.thrown,
            f.hp,
            mate.pursuit,
            mate.pending,
            mate.stop,
            duo,
          ],
      );
      step(b, 56);
      ok(!f.z && !f.thrown, "recovery");
    }
    {
      const b = new Battle(false, 0, false, "road"),
        r = b.road,
        p = b.players[0],
        f = r.spawn(422, 1);
      step(b, 1, 7);
      b.hurt(p, 24, 1, "arrow");
      ok(b.focusTime && p.counter && b.perfect === 1, "dodge");
      step(b, 1, 4);
      ok(p.move === 12 && f.hp < 60, "counter");
      step(b, 40);
      p.guard = 0.07;
      p.inv = 0;
      b.hurt(p, 10, 1, "arrow");
      ok(p.counter && p.stats.parries === 1, "parry");
      b.demo = true;
      award(b);
      ok(!localStorage["tb-badge-0"], "demo award");
      b.demo = false;
      award(b);
      ok(localStorage["tb-badge-0"], "award");
      r.progress.gold = 200;
      equip(r.progress, p, 2, 85);
      equip(r.progress, p, 6, 75);
      p.hp = 80;
      f.hp = 500;
      for (let i = 0; i < 4; i++) b.damage(f, 25, 1, false, 0);
      ok(
        f.hp === 380 && p.hp > 80 && r.progress.gold === 40,
        "critical + drain",
      );
      r.save(0, true);
      b.demo = true;
      r.save(2, true);
      ok(readLamp(1).zone === 0, "demo write");
    }
    {
      const b = new Battle(false, 0, true, "road"),
        r = b.road,
        [a, d] = b.players;
      r.left = 4550;
      r.zone = 1;
      b.time = 8.12;
      a.x = 4790;
      d.x = 4900;
      const board = r.props.find((o) => o.id === 17 && o.x === 4880);
      a.y = 438;
      a.move = 4;
      r.smash(a, 140);
      ok(!board.gone, "light plank");
      a.move = 5;
      r.smash(a, 140);
      ok(board.gone && r.wet(d), "break plank");
      const f = r.spawn(5170, 1, false, 4);
      f.wind = 0.5;
      d.move = 9;
      r.smash(d, 310);
      r.environment(0.01);
      ok(f.hp < f.max && r.fields.length, "storm");
      b.fx.step(0.18);
      shot("rain", b);
      r.resetAt(3);
      r.left = 11520;
      const p = b.players[0];
      p.x = 11941;
      p.z = 80;
      p.perched = true;
      r.environment(0.01);
      ok(
        r.props.some((o) => o.x === 12216 && o.id === 3),
        "roof switch",
      );
      shot("roof", b);
      p.perched = false;
      p.x = 13165;
      p.y = 470;
      p.z = 0;
      p.move = 9;
      r.smash(p, 233);
      ok(
        r.fields.some((o) => o.type === 0) &&
          r.props.some((o) => o.id === 15 && o.gone),
        "burn",
      );
      r.resetAt(0);
      r.next = 2;
      b.players[0].x = b.players[1].x = 2440;
      b.players[0].y = 383;
      r.step(0.01, [{ held: [true], hit: [] }, state()]);
      ok(r.found.has(2440) && r.lock && b.foes[0].elite, "secret elite");
      r.resetAt(4);
      r.left = 18240;
      for (const [i, p] of b.players.entries()) {
        p.x = 18480 + 200 * i;
        p.y = 450;
        p.inv = 0;
      }
      const boss = r.spawn(18950, 0, true);
      boss.boss = true;
      boss.hp = 100;
      boss.delay = 0;
      r.next = 16;
      r.checkpoint = 4;
      step(b, 55);
      ok(boss.frenzy && boss.pattern === 3 && boss.spikes.length, "boss phase");
      shot("frenzy", b);
      step(b, 64);
      ok(
        b.players.some((p) => p.hp < p.max),
        "rift",
      );
      b.damage(boss, 500, 1, true, 0);
      ok(b.finish, "finish");
      step(b, 20);
      shot("finish", b);
    }
    window.game = undefined;
    return images;
  });
  for (const [name, data] of Object.entries(images))
    writeFileSync("/tmp/tb7-" + name + ".jpg", Buffer.from(data, "base64"));
  console.log("Combat, terrain, gear, achievements and demo isolation passed");
  await click("双人冒险");
  await click("出战");
  await click("跳过剧情");
  await page.waitForFunction(() => window.game?.road);
  await page.evaluate(() => {
    const b = window.game;
    b.road.progress.gold = 500;
    b.players[0].x = 150;
    b.players[1].perks.add(11);
  });
  await page.keyboard.press("r");
  await page.getByText("云游商人", { exact: true }).waitFor();
  await screen("shop");
  await click("购买装备");
  await click(/烬锋/);
  await click(/玄铁甲/);
  await click(/双鱼佩/);
  await screen("gear");
  await click("返回");
  await click("保存到石灯");
  await page.getByText("已保存当前队伍与装备").waitFor();
  await page.reload();
  await watch();
  await click("江湖录 · 续关");
  await screen("journal");
  await click(/双人.*月下竹林/);
  await click("从石灯出发");
  await page.waitForFunction(() => window.game?.road);
  assert.deepEqual(
    await page.evaluate(() => {
      const b = window.game;
      return [
        b.players[0].gear,
        b.players[1].perks.has(11),
        b.road.progress.gold,
      ];
    }),
    [[0, 3, 7], true, 315],
  );
  await page.keyboard.press("Escape");
  await click("行囊");
  await screen("bag");
  await click("返回");
  await click("继续挑战");
  for (const merchant of [false, true]) {
    await page.evaluate((merchant) => {
      const b = window.game,
        r = b.road,
        e = r.events.find((o) => o.merchant === merchant);
      for (const p of b.players) p.x = e.x;
      r.next = r.encounters.length;
    }, merchant);
    await page.keyboard.press("r");
    await page.locator("h1").waitFor();
    if (merchant) {
      await click("查看珍品");
      await click(/孤月/);
      await screen("rare");
      await click("返回");
      await click("离开");
    } else {
      await screen("shrine");
      await click(/休整/);
    }
    await page.locator(".corner").waitFor();
  }
  assert.deepEqual(errors, []);
  console.log(
    "Purchases, reload, co-op loadout, shrine and mystery merchant passed",
  );
} finally {
  await browser.close();
  await server.close();
}
