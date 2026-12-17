import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ locale: "zh-CN" });
  await page.goto("http://127.0.0.1:5173/");
  await page.locator(".home").waitFor({ timeout: 12000 });
  console.log(
    await page.evaluate(
      async (sections) => {
        const { Battle } = await import("/src/battle.ts");
        const { blank } = await import("/src/input.ts");
        const results = [];
        for (const section of sections)
          for (const n of [1, 2]) {
            const b = new Battle(false, 0, n === 2, "road", 1, section);
            let retries = 0;
            const g = b.road.progress;
            for (let i = 0; i < 34000; i++) {
              if (b.result) {
                if (b.result === "胜利" || ++retries > 3) break;
                b.road.restore();
              }
              if (g.choosing) {
                b.players.forEach((_, i) =>
                  g.choose(i, Math.max(0, g.offers[i].indexOf(2))),
                );
                continue;
              }
              const input = b.players.map((p) => {
                const a = blank(),
                  d = (f) => Math.hypot(p.x - f.x, p.y - f.y);
                const f = b.foes.slice().sort((a, b) => d(a) - d(b))[0];
                if (b.road.blocked && !p.z) a.hit[6] = true;
                if (!f) {
                  a.held[3] = true;
                  return a;
                }
                if (Math.abs(f.y - p.y) > 30) a.held[f.y > p.y ? 1 : 0] = true;
                if (Math.abs(f.x - p.x) > 110) a.held[f.x > p.x ? 3 : 2] = true;
                if (
                  i % 10 === 0 &&
                  d(f) < (p.rage >= 100 ? 500 : p.cd ? 140 : 217)
                )
                  a.hit[
                    p.rage >= 100
                      ? 10
                      : !p.cd
                        ? 9
                        : f.kind === 2 || i % 3 === 0
                          ? 5
                          : 4
                  ] = true;
                return a;
              });
              b.update(1 / 60, input);
            }
            results.push([
              section,
              n,
              b.result,
              b.kills,
              b.elapsed,
              b.road.zone,
              b.players[0].x,
              g.level,
              b.players.map((p) => p.perks.size),
              retries,
              b.foes.map((f) => f.kind),
            ]);
          }
        return results;
      },
      process.argv.includes("--chapter") ? [0, 1, 2, 3, 4] : [0],
    ),
  );
} finally {
  await browser.close();
}
