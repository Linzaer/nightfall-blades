// A separate browser process keeps the watchdog alive even if a draw call loops.
import { chromium } from "playwright";
import { createServer } from "vite";
import { allIds } from "../vendor/pixelfx/tools/lib/fxlib.mjs";
const library = process.argv.includes("--library");
const runs = Number(process.env.FX_RUNS || (library ? 3 : 8));
if (!Number.isInteger(runs) || runs < 1)
  throw Error("Expected a positive FX_RUNS");
const server = await createServer({
  server: { host: "127.0.0.1", port: 5195, hmr: false },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.stack));
try {
  await page.route("**/audit.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><body></body>",
    }),
  );
  await page.goto(server.resolvedUrls.local[0] + "audit.html");
  const keys = await page.evaluate(async (library) => {
    const { Effects, modules } = await import("/src/fx.ts");
    const { Painter, createFx, createFrame, clearFrame } =
      await import("/vendor/pixelfx/src/core/index.js");
    const registry = library
      ? (await import("/vendor/pixelfx/src/fx/index.js")).effects
      : modules;
    // Inspect upstream arguments, including those that the renderer would discard.
    let lines = 0;
    for (const [name, n] of Object.entries({
      line: 4,
      rect: 4,
      glow: 3,
      glowLine: 5,
      glowRing: 4,
      each: 4,
      place: 2,
    })) {
      const original = Painter.prototype[name];
      Painter.prototype[name] = function (...args) {
        if (name === "line") lines++;
        for (let i = 0; i < n; i++)
          if (!Number.isFinite(args[i]) || Math.abs(args[i]) > 1e6)
            throw Error(name + " invalid geometry " + args.slice(0, n));
        return original.apply(this, args);
      };
    }
    const put = Painter.prototype.put;
    Painter.prototype.put = function (x, y, c, a) {
      if (!Number.isFinite(x) || !Number.isFinite(y))
        throw Error("invalid pixel " + [x, y]);
      return put.call(this, x, y, c, a);
    };
    const manager = new Effects(),
      canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    window.audit = (key, runs) => {
      const meta = registry[key].meta;
      let frames = 0,
        peak = 0,
        seed = 0,
        age = 0;
      lines = 0;
      try {
        for (let run = 0; run < runs; run++) {
          const flip = run % 2 === 1;
          seed = [0, 66, 999, 187, 89, 69, 317, 712][run] ?? (run * 197) % 1000;
          const [x, y] = library ? meta.origin : [300, 214];
          const frame = library ? createFrame(...meta.size) : manager.frame;
          let fx;
          if (library) fx = createFx(registry[key], { seed, x, y, flip });
          else {
            const random = Math.random;
            try {
              Math.random = () => (seed + 0.5) / 1000;
              if (key === "discharge" || key === "boltDash") {
                const targets =
                  run === 0
                    ? []
                    : Array.from({ length: 8 }, (_, i) => ({
                        x: i < 2 ? 600 : 480 + 42 * i,
                        y: 422,
                        z: i < 2 ? 0 : i * 9,
                      }));
                if (key === "discharge") manager.lightning(600, 428, targets);
                else
                  manager.dash(
                    600,
                    428,
                    flip ? -1 : 1,
                    targets,
                    Math.min(targets.length, 3),
                  );
                fx = manager.active[0].fx;
              } else
                fx = manager.add(key, 600, 428, flip ? -1 : 1, (run % 4) - 1);
            } finally {
              Math.random = random;
            }
          }
          let i = 0;
          while (!fx.done()) {
            if (++i > 1800) throw Error("effect never expired");
            const begin = performance.now();
            age = fx.t;
            if (!library && run === 0) manager.draw(ctx);
            else fx.draw(clearFrame(frame));
            const dt = library
              ? 1 / [30, 24, 60][run % 3]
              : [
                  1 / 60,
                  1 / 60,
                  1 / 30,
                  1 / 120,
                  1 / 45,
                  0.032,
                  [1 / 120, 0.02, 0.031, 1 / 60][i % 4],
                  1 / 75,
                ][run % 8];
            if (library) {
              if (meta.loop && fx.t >= meta.duration) fx.stop();
              fx.update(dt);
            } else manager.step(dt);
            frames++;
            peak = Math.max(peak, performance.now() - begin);
          }
          if (!library && manager.active.length)
            throw Error("expired effect retained");
        }
        return { frames, peak, lines };
      } catch (e) {
        manager.active = [];
        return {
          frames,
          peak,
          lines,
          error: { key, seed, age, stack: e.stack },
        };
      }
    };
    return Object.keys(registry);
  }, library);
  if (library && allIds().some((k) => !keys.includes(k)))
    throw Error("Incomplete PixelFX registry");
  let frames = 0,
    lines = 0,
    slow = [];
  console.log(
    library ? "Library" : "Game",
    keys.length,
    "effects,",
    runs,
    "runs each",
  );
  for (const [i, key] of keys.entries()) {
    const row = await watched(
      key,
      page.evaluate(([key, n]) => window.audit(key, n), [key, runs]),
    );
    if (row.error) {
      console.error(row.error);
      errors.push(key);
    }
    frames += row.frames;
    lines += row.lines;
    slow.push([key, Math.round(row.peak * 10) / 10]);
    if ((i + 1) % 20 === 0) console.log(i + 1, frames, "frames");
  }
  console.log({
    frames,
    lines,
    peakMs: slow.sort((a, b) => b[1] - a[1]).slice(0, 6),
    errors,
  });
  // Exercise the real two-pass compositor, camera and enemy warnings together.
  if (!library) {
    const stats = await watched(
      "co-op",
      page.evaluate(async () => {
        const { Battle } = await import("/src/battle.ts");
        const { blank, Inputs } = await import("/src/input.ts");
        const { render, loadArt } = await import("/src/render.ts");
        await loadArt();
        const canvas = document.createElement("canvas");
        canvas.width = 960;
        canvas.height = 540;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        const input = new Inputs(),
          seen = new Set(),
          cost = [];
        let peak = 0,
          seed = 71,
          rift = false;
        Math.random = () =>
          (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
        for (const zone of [2, 4]) {
          const b = new Battle(false, 0, true, "road"),
            r = b.road;
          b.demo = b.god = true;
          r.resetAt(zone);
          r.checkpoint = zone;
          r.next = r.encounters.length;
          r.lock = zone === 2 ? 8040 : 18440;
          r.left = r.lock - 252;
          for (const [i, p] of b.players.entries()) {
            p.x = r.lock + 85 + i * 46;
            p.y = 478;
            p.rage = 100;
          }
          if (zone === 4) {
            const boss = r.spawn(18880, 1, true);
            boss.boss = true;
            boss.hp = 4000;
            boss.max = 11000;
            boss.delay = 0;
          } else {
            for (let j = 0; j < 8; j++) {
              const f = r.spawn(r.lock + 160 + j * 34, j, false, j % 5);
              f.hp = f.max = 2000;
              f.y = 469;
            }
            b.fx.add("tendrils", 7855, 472);
          }
          for (let i = 0; i < 300; i++) {
            const begin = performance.now(),
              states = [blank(), blank()];
            if (zone === 2 && (i === 0 || i === 18))
              states[i === 0 ? 0 : 1].hit[9] = true;
            if (i === 78 && zone === 2)
              for (const a of states) a.hit[10] = true;
            if (zone === 4 && i === 0) states[1].hit[9] = true;
            if (zone === 4 && i === 140) states[1].hit[10] = true;
            const dt = [1 / 60, 0.032, 0.02, 1 / 120][i % 4];
            b.update(dt, states);
            if (r.progress.choosing)
              b.players.forEach((_, i) => r.progress.choose(i, 0));
            if (b.foes.some((f) => f.boss && f.pattern === 3 && f.wind > 0))
              rift = true;
            for (const e of b.fx.active) seen.add(e.key);
            peak = Math.max(peak, b.fx.active.length);
            render(ctx, b, input, [-2, -1]);
            cost.push(performance.now() - begin);
          }
          if (zone === 2 && b.unions !== 1)
            throw Error("Fusion did not trigger");
          if (b.fusion || b.time < 2) throw Error("Simulation did not advance");
          for (let i = 0; i < 300 && b.fx.active.length; i++) b.fx.step(0.032);
          if (b.fx.active.length) throw Error("Effects failed to drain");
        }
        for (const key of [
          "tendrils",
          "barrel",
          "fireCrest",
          "boltDash",
          "discharge",
          "fireWave",
          "plasma",
          "bolt",
          "storm",
        ])
          if (!seen.has(key))
            throw Error("Scenario missed " + key + " saw " + [...seen]);
        if (!rift) throw Error("Boss telegraph not exercised");
        cost.sort((a, b) => a - b);
        return {
          frames: cost.length,
          peak,
          distinct: seen.size,
          rift,
          p95ms: Math.round(cost[Math.floor(cost.length * 0.95)]),
          worstMs: Math.round(cost.at(-1)),
        };
      }),
      60000,
    );
    console.log("Mixed combat", stats);
  }
  if (!lines || errors.length) process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}

async function watched(key, run, ms = 15000) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(Error("No response after " + ms + "ms for " + key)),
      ms,
    );
  });
  try {
    return await Promise.race([run, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
