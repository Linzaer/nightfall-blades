// Reproducible CPU-side draw timings, isolated from the menu and the FX audit instrumentation.
import { chromium } from "playwright";
import { createServer } from "vite";
import { writeFileSync } from "node:fs";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5196, hmr: false },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const page = await browser.newPage();
  await page.route("**/bench.html", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<!doctype html><body></body>",
    }),
  );
  await page.goto(server.resolvedUrls.local[0] + "bench.html");
  const { stats, images, spikes } = await page.evaluate(async () => {
    const { Battle } = await import("/src/battle.ts"),
      { Effects } = await import("/src/fx.ts"),
      { weather } = await import("/src/weather.ts");
    const { render, loadArt } = await import("/src/render.ts"),
      { blank, Inputs } = await import("/src/input.ts");
    await loadArt();
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 540;
    const c = canvas.getContext("2d", { willReadFrequently: true });
    c.imageSmoothingEnabled = false;
    const stats = {},
      images = {};
    function report(name, samples) {
      const sorted = samples.slice().sort((a, b) => a - b),
        q = (p) => +sorted[Math.floor((sorted.length - 1) * p)].toFixed(3);
      stats[name] = {
        n: samples.length,
        mean: +(samples.reduce((a, b) => a + b) / samples.length).toFixed(3),
        median: q(0.5),
        p95: q(0.95),
        max: q(1),
      };
    }
    const snap = (name) =>
      (images[name] = canvas.toDataURL("image/png").split(",")[1]);
    const scene = new Battle(false, 0, true, "road");
    for (const [key, x] of [
      ["rain", 4850],
      ["fog", 8040],
      ["snow", 17600],
    ]) {
      canvas.width = 960;
      c.imageSmoothingEnabled = false;
      const times = [];
      scene.road.left = x - 480;
      for (let i = 0; i < 120; i++) {
        const start = performance.now();
        for (let j = 0; j < 20; j++) {
          scene.time = (i * 20 + j) / 60;
          weather(c, scene.road);
        }
        c.getImageData(0, 0, 1, 1);
        if (i >= 20) times.push((performance.now() - start) / 20);
      }
      report(key, times);
      c.clearRect(0, 0, 960, 540);
      weather(c, scene.road);
      snap(key);
    }
    canvas.width = 960;
    c.imageSmoothingEnabled = false;
    const manager = new Effects(),
      cold = [],
      warm = [];
    for (let j = 0; j < 13; j++) {
      manager.active = [];
      Math.random = () => (7 + j * 29) / 1000;
      manager.add("mist", 480, 378);
      for (let i = 0; i < 46; i++) {
        c.clearRect(0, 0, 960, 540);
        manager.step(1 / 60);
        const start = performance.now();
        manager.draw(c, true);
        c.getImageData(0, 0, 1, 1);
        if (j) (i === 0 ? cold : warm).push(performance.now() - start);
      }
    }
    report("mistStart", cold);
    report("mistRunning", warm);
    let seed = 71;
    Math.random = () =>
      (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const b = new Battle(false, 0, true, "road"),
      r = b.road,
      input = new Inputs();
    b.demo = b.god = true;
    r.resetAt(2);
    r.checkpoint = 2;
    r.next = r.encounters.length;
    r.lock = 8040;
    r.left = r.lock - 252;
    b.players.forEach((p, i) => {
      p.x = 8125 + i * 46;
      p.y = 478;
      p.rage = 100;
    });
    for (let j = 0; j < 8; j++) {
      const f = r.spawn(8200 + j * 34, j, false, j % 5);
      f.hp = f.max = 2000;
      f.y = 469;
    }
    const spikes = [];
    const total = [],
      dense = [];
    for (let i = 0; i < 360; i++) {
      const states = [blank(), blank()];
      if (i === 12 || i === 46) states[i === 12 ? 0 : 1].hit[9] = true;
      if (i === 143) for (const a of states) a.hit[10] = true;
      // Both players arrive at the same secret passage.
      if (i === 90) for (const p of b.players) b.fx.add("mist", p.x, p.y);
      const start = performance.now();
      b.update(1 / 60, states);
      if (r.progress.choosing)
        b.players.forEach((_, i) => r.progress.choose(i, 0));
      render(c, b, input, [-2, -1]);
      c.getImageData(0, 0, 1, 1);
      const elapsed = performance.now() - start;
      total.push(elapsed);
      spikes.push({
        frame: i,
        ms: +elapsed.toFixed(2),
        mist: b.fx.active.filter((e) => e.key === "mist").length,
        active: b.fx.active.length,
      });
      if (b.fx.active.some((e) => e.key === "mist")) dense.push(elapsed);
      if (i === 110) snap("combat");
    }
    if (!dense.length || !b.unions) throw Error("missing combat coverage");
    report("grove", total);
    report("passageStart", total.slice(90, 94));
    report("withMist", dense);
    return {
      stats,
      images,
      spikes: spikes.sort((a, b) => b.ms - a.ms).slice(0, 5),
    };
  });
  console.table(stats);
  console.table(spikes);
  if (process.argv[2])
    for (const [name, data] of Object.entries(images))
      writeFileSync(
        process.argv[2] + "-" + name + ".png",
        Buffer.from(data, "base64"),
      );
} finally {
  await browser.close();
  await server.close();
}
