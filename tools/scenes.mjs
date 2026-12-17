import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const b = await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
try {
  const page = await b.newPage({ locale: "zh-CN" });
  await page.goto(process.env.URL || "http://127.0.0.1:5173/");
  await page.waitForSelector(".home");
  const shots = await page.evaluate(async () => {
    const { Battle } = await import("/src/battle.ts");
    const { Inputs, blank } = await import("/src/input.ts");
    const { render, loadArt } = await import("/src/render.ts");
    await loadArt();
    const input = new Inputs();
    const c = document.createElement("canvas");
    c.width = 960;
    c.height = 540;
    const b = new Battle(false, 0, true, "road"),
      r = b.road;
    const images = [];
    for (const [i, mid] of [
      [1, 4820],
      [2, 9540],
      [3, 13140],
      [4, 18660],
      [4, 19070],
    ]) {
      r.resetAt(i);
      r.checkpoint = i;
      b.players[0].x = mid - 90;
      b.players[1].x = mid - 198;
      r.next = r.encounters.findIndex((x) => x >= mid - 330);
      if (mid > 19000) {
        r.next = 16;
        r.ending = 1.68;
      }
      for (let t = 0; t < (i === 4 ? 64 : 12); t++)
        b.update(1 / 60, [blank(), blank()]);
      b.banner = 0;
      render(c.getContext("2d"), b, input, [-2, -1]);
      images.push(c.toDataURL("image/jpeg", 0.95).split(",")[1]);
    }
    return images;
  });
  shots.forEach((s, i) =>
    writeFileSync(
      "docs/" + ["bridge", "fog", "village", "gate", "ending"][i] + ".jpg",
      Buffer.from(s, "base64"),
    ),
  );
} finally {
  await b.close();
}
