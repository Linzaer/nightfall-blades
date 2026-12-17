import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { field } from "../vendor/pixelfx/src/fx/weather/_lib.js";
import { createHash } from "node:crypto";

// Preserve the original lattice values and ensure a long run releases old seeds.
const first = field(71);
assert.equal(
  createHash("sha256").update(first.d).digest("hex"),
  "5e3a6c6773d58e5c950e2d5469975d5239c89797b3dfb7ed416ae0dcadbc910f",
);
assert.equal(field(71), first);
for (let i = 0; i < 32; i++) field(i, 64, 32);
assert.ok(field(71) !== first, "expired weather noise retained");
assert.deepEqual(field(71).d, first.d);

const server = await createServer({
  server: { host: "127.0.0.1", port: 5191 },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector(".home");
  const { jpg, rows } = await page.evaluate(async () => {
    const { Effects } = await import("/src/fx.ts");
    const { Battle } = await import("/src/battle.ts");
    const { render, loadArt } = await import("/src/render.ts");
    const { Inputs } = await import("/src/input.ts");
    await loadArt();
    const b = new Battle(false, 0, true, "road");
    b.road.left = 278;
    b.banner = 0;
    b.players[0].x = 744;
    b.players[1].x = 573;
    b.road.spawn(700, 0);
    b.fx.active = [];
    b.fx.add("bugs", 568, 378);
    b.fx.step(0.5);
    const c = document.createElement("canvas");
    c.width = 960;
    c.height = 540;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    render(ctx, b, new Inputs(), [-2, -1]);
    const jpg = c.toDataURL("image/jpeg", 0.93).split(",")[1];
    const rows = [];
    for (const key of ["bugs", "autumn", "mist", "stars"]) {
      const fx = new Effects();
      fx.add(key, 480, 378);
      for (const dt of [0.15, 0.45, 0.48, 0.08]) {
        fx.step(dt);
        ctx.clearRect(0, 0, 960, 540);
        fx.draw(ctx, true);
        const data = ctx.getImageData(0, 0, 960, 540).data;
        let edge = 0,
          area = 0;
        for (let x = 160; x < 800; x++)
          for (let y = 0; y < 540; y++) {
            const a = data[(y * 960 + x) * 4 + 3];
            if (x === 160 || x === 799) edge = Math.max(a, edge);
            if (y < 300 && a > 32) area++;
          }
        rows.push([key, edge, area]);
      }
    }
    // Same-time effects must keep their own pixels while the combat buffer changes.
    const duo = new Effects();
    let draws = 0;
    for (const x of [350, 630]) {
      const mist = duo.add("mist", x, 378);
      const draw = mist.draw;
      mist.draw = (...args) => {
        draws++;
        draw(...args);
      };
    }
    duo.add("slash", 480, 400);
    const sample = () => {
      ctx.clearRect(0, 0, 960, 540);
      duo.draw(ctx, true);
      const pixels = ctx.getImageData(0, 0, 960, 540).data;
      duo.draw(ctx, false);
      return pixels;
    };
    duo.step(1 / 60);
    sample();
    if (draws !== 1) throw Error("two cold starts in one frame");
    duo.step(1 / 60);
    sample();
    if (draws !== 2) throw Error("missing second fog bank");
    draws = 0;
    duo.step(0.4 - 2 / 60);
    const pixels = sample();
    if (!pixels.some(Boolean) || !sample().every((v, i) => v === pixels[i]))
      throw Error("mist cache overwritten");
    for (let i = 0; i < 60; i++) {
      duo.step(1 / 120);
      duo.draw(ctx, true);
    }
    if (draws > 34 || draws < 30)
      throw Error("unexpected mist renders over half a second: " + draws);
    if (sample().every((v, i) => v === pixels[i])) throw Error("frozen mist");
    return { jpg, rows };
  });
  writeFileSync(
    process.argv[2] || "/tmp/weather.jpg",
    Buffer.from(jpg, "base64"),
  );
  console.log("Weather edge samples", rows.length);
  for (const [key, edge, area] of rows) {
    assert.equal(edge, 0, key + " hard edge");
    if (key === "bugs" || key === "autumn")
      assert.ok(area < 640 * 300 * 0.15, key + " opaque backdrop");
  }
} finally {
  await browser.close();
  await server.close();
}
