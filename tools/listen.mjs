// Capture the Web Audio mix directly from Chrome using identical inputs.
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { writeFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
const sources = process.argv.slice(2);
mkdirSync("versions", { recursive: true });
try {
  for (const [idx, source] of sources.entries()) {
    const page = await browser.newPage({ locale: "zh-CN" });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.text().includes("unavailable")) errors.push(e.text());
    });
    await page.addInitScript(() => {
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (node, ...args) {
        if (node === this.context.destination) {
          window.capture = this.context.createMediaStreamDestination();
          connect.call(this, window.capture);
        }
        return connect.call(this, node, ...args);
      };
    });
    if (!source.startsWith("http")) await page.context().setOffline(true);
    await page.goto(
      source.startsWith("http") ? source : pathToFileURL(source).href,
    );
    const tap = (t) =>
      page.getByText(t, { exact: true }).click({ timeout: 12000 });
    await tap("双人冒险");
    await page.waitForTimeout(850);
    await page.evaluate(() => {
      const r = (window.recorder = new MediaRecorder(window.capture.stream, {
        mimeType: "audio/webm;codecs=opus",
        audioBitsPerSecond: 160000,
      }));
      r.ondataavailable = async (e) => {
        const reader = new FileReader();
        reader.onload = () => (window.song = reader.result.split(",").pop());
        reader.readAsDataURL(e.data);
      };
      r.start();
    });
    const kb = page.keyboard,
      wait = (t) => page.waitForTimeout(t);
    await wait(1750);
    await tap("出战");
    await wait(820);
    await tap("跳过剧情");
    await wait(2350);
    await kb.down("d");
    await kb.down("ArrowRight");
    await wait(1460);
    await kb.up("d");
    await kb.up("ArrowRight");
    for (let i = 0; i < 3; i++) {
      await kb.press("f");
      await wait(285);
    }
    await kb.press("k");
    await wait(720);
    await kb.press("t");
    await wait(860);
    await kb.press("i");
    await wait(1550);
    await kb.down("d");
    await kb.down("ArrowRight");
    await wait(2050);
    await kb.up("d");
    await kb.up("ArrowRight");
    await kb.press("g");
    await wait(680);
    await kb.press("j");
    await wait(1550);
    await page.evaluate(() => window.recorder.stop());
    await page.waitForFunction(() => window.song);
    const data = Buffer.from(await page.evaluate(() => window.song), "base64");
    assert(data.length > 50000);
    const name = "versions/sound-" + idx + ".mp3";
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-loglevel",
        "error",
        "-i",
        "-",
        "-af",
        "afade=t=in:d=0.16,areverse,afade=t=in:d=0.35,areverse",
        "-b:a",
        "192k",
        name,
      ],
      { input: data },
    );
    console.log(source, name, errors);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
