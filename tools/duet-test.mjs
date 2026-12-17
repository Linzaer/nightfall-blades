import { chromium } from "playwright";
import { createServer } from "vite";
import { writeFileSync } from "node:fs";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5201, hmr: false },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const p = await browser.newPage();
  await p.route("**/duet.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><body></body>",
    }),
  );
  await p.goto(server.resolvedUrls.local[0] + "duet.html");
  const preview = process.argv[2] === "--preview";
  const { images, log } = await p.evaluate(async (preview) => {
    const { Battle } = await import("/src/battle.ts"),
      { render, loadArt } = await import("/src/render.ts");
    const { Inputs, blank } = await import("/src/input.ts");
    const { duetPose } = await import("/src/fusion.ts");
    await loadArt();
    check(
      [...document.fonts].some(
        (face) => face.family === "NightBrush" && face.status === "loaded",
      ),
      "missing brush lettering",
    );
    const c = document.createElement("canvas");
    c.width = 960;
    c.height = 540;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    const inputs = new Inputs(),
      devices = [-2, -1];
    const images = {},
      log = [];
    const tap = () => {
      const a = blank();
      a.hit[10] = true;
      return a;
    };
    function check(v, msg) {
      if (!v) throw Error(msg);
    }
    for (const [index, [first, early, gap, hp, road, fx]] of [
      [0, 0, 0, 223, true, true],
      [1, 1, 27, 1200, true, true],
      [0, 0, 24, 1200, false, false],
      [1, 0, 12, 900, true, true],
      [0, 1, 0, 1200, true, true],
    ].entries()) {
      const b = new Battle(false, first, true, road ? "road" : "arena", 1, 4);
      b.god = true;
      b.hide = index === 0;
      b.fx.enabled = fx;
      if (road) {
        b.road.preview(6);
        b.update(1 / 60, [blank(), blank()]);
      }
      const f = b.foes[0],
        left = b.road?.left || 0;
      f.x = left + 505;
      f.y = 437;
      f.max = f.hp = hp;
      f.delay = 5;
      f.pattern = 1;
      b.fx.active = [];
      b.foes = [f];
      b.banner = 0;
      b.players.forEach((a, i) => {
        a.rage = 100;
        a.inv = 0;
        a.x = left + (index === 0 ? [297, 748][i] : [140, 145][i]);
        a.y = i ? 407 : 463;
        if (index === 1) a.perks.add(0);
        if (index === 4) a.gear[0] = a.type;
      });
      for (let i = 0; i <= gap; i++)
        b.update(
          1 / 60,
          b.players.map((_, k) =>
            i === (k === early ? 0 : gap) ? tap() : blank(),
          ),
        );
      check(
        b.unions === 1 && b.special === 0 && b.players.every((a) => !a.rage),
        "joint input " + index,
      );
      const frames = [
        0, 16, 34, 46, 56, 67, 78, 87, 94, 98, 101, 105, 111, 115, 130,
      ];
      for (let i = 0; i < 210; i++) {
        if (index < 2 && frames.includes(i)) {
          render(ctx, b, inputs, devices);
          if (preview && index === 1 && i === 16)
            images.title = c.toDataURL("image/png").split(",")[1];
          if (!preview)
            images[index + "-" + String(i).padStart(3, "0")] = c
              .toDataURL("image/jpeg", 0.97)
              .split(",")[1];
        }
        if (i === 78) {
          const [a, d] = b.players.map((p) => duetPose(b, p, 1.3));
          check(
            Math.abs(a.x - d.x) > 340 &&
              Math.abs(a.y - d.y) > 100 &&
              a.dir !== d.dir,
            "two flanks",
          );
        }
        if (i === 96) check(f.hp === hp, "premature hit");
        if (i === 99) {
          const dealt = hp - f.hp,
            shares = b.players.map((a) => a.stats.damage);
          check(
            dealt === Math.min(hp, index === 4 ? 385 : 285),
            "damage " + dealt,
          );
          check(
            shares.every((n) => n > 0) && shares[0] + shares[1] === dealt,
            "credit",
          );
          check(
            b.players.reduce((v, a) => v + a.stats.kills, 0) ===
              (hp <= 285 ? 1 : 0),
            "kill credit",
          );
          log.push({ first, gap, fx, shares, dealt });
        }
        b.update(1 / 60, [blank(), blank()]);
      }
      check(!b.fusion && b.unions === 1, "recovery");
    }
    for (const ready of [true, false]) {
      const b = new Battle(false, 0, true);
      b.god = true;
      b.players[0].rage = 100;
      b.players[1].rage = ready ? 100 : 45;
      b.update(1 / 60, [tap(), blank()]);
      if (ready)
        for (let j = 0; j < 28; j++) b.update(1 / 60, [blank(), blank()]);
      b.update(1 / 60, [blank(), tap()]);
      check(!b.unions, "invalid activation");
    }
    // Exercise both triggers through the real input mapper, including pads
    // with identical names and a mixed keyboard/controller pair.
    const pads = [0, 1].map((index) => ({
      id: "Virtual Xbox",
      connected: true,
      index,
      axes: [],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
    }));
    Object.defineProperty(navigator, "getGamepads", { value: () => pads });
    for (const pair of [
      [0, 1],
      [-2, 1],
      [0, -1],
    ]) {
      const b = new Battle(false, 0, true);
      for (const p of b.players) p.rage = 100;
      for (const pad of pads) pad.buttons[7].value = 0;
      inputs.poll();
      for (const device of pair) {
        if (device < 0)
          window.dispatchEvent(
            new KeyboardEvent("keydown", {
              code: device === -2 ? "KeyY" : "KeyO",
            }),
          );
        else pads[device].buttons[7].value = 1;
      }
      for (let tick = 0; tick < 160; tick++) {
        inputs.poll();
        b.update(
          1 / 60,
          pair.map((d) => inputs.get(d)),
        );
        if (!tick) check(b.fusion > 0, "RT activation " + pair);
      }
      check(b.unions === 1 && !b.fusion, "single release " + pair);
      inputs.keys.clear();
    }
    return { images, log };
  }, preview);
  console.table(log);
  console.log("Virtual RT + RT, Y + RT and RT + O passed");
  if (preview)
    writeFileSync("docs/duet-title.png", Buffer.from(images.title, "base64"));
  else if (process.argv[2])
    for (const [name, data] of Object.entries(images))
      writeFileSync(
        process.argv[2] + name + ".jpg",
        Buffer.from(data, "base64"),
      );
} finally {
  await browser.close();
  await server.close();
}
