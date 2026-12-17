import { chromium } from "playwright";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { downloadGame } from "./download-game.mjs";

const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
let temporary;
try {
  console.log(
    process.platform,
    process.env.CHANNEL || "chrome",
    browser.version(),
  );
  const page = await browser.newPage({
    locale: "zh-CN",
    viewport: { width: 1280, height: 720 },
  });
  const files = process.argv.slice(2).filter((arg) => arg !== "--download");
  if (!files.length) files.push("dist/Nightfall-Blades.html");
  if (process.argv.includes("--download")) {
    temporary = mkdtempSync(join(tmpdir(), "斩夜行 下载-"));
    files[0] = await downloadGame(page, files[0], temporary);
  }
  const errors = [];
  await page.addInitScript(() => {
    window.decodedAudio = 0;
    const decode = BaseAudioContext.prototype.decodeAudioData;
    BaseAudioContext.prototype.decodeAudioData = async function (...args) {
      const buffer = await decode.apply(this, args);
      if (buffer.duration > 0) window.decodedAudio++;
      return buffer;
    };
  });
  // Audio decoding failures otherwise fall back silently to synthetic sounds.
  page.on("console", (msg) => {
    if (/^(Audio unavailable|Foley unavailable)/.test(msg.text()))
      errors.push(msg.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("requestfailed", (r) => errors.push(r.url().slice(0, 120)));
  await page.context().setOffline(true);
  for (const file of files) {
    const kind = file.includes("-DEV") ? "developer" : "player";
    await page.goto(pathToFileURL(file).href);
    if (file.includes("-DEV")) {
      await page.locator(".test-map").waitFor({ timeout: 15000 });
      assert.equal(await page.locator(".destination").count(), 35);
      await page.getByRole("button", { name: "首领战 · 蚀月天魔" }).click();
      await page.locator(".corner .dev-link").click();
      await page.getByRole("button", { name: "03 迷雾竹海" }).click();
      await page.locator(".corner").waitFor();
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "返回主菜单" }).click();
    }
    await page.locator(".home").waitFor({ timeout: 12000 });
    const fonts = await page.evaluate(() =>
      [...document.fonts]
        .filter((f) => f.status === "loaded" && f.family.startsWith("Night"))
        .map((f) => f.family)
        .sort(),
    );
    assert.deepEqual(fonts, [
      "NightBrush",
      "NightDigits",
      "NightHei",
      "NightKai",
      "NightScript",
      "NightSong",
    ]);
    await page.locator(".home button").nth(1).click();
    const chapters = page.locator(".part");
    if (await chapters.count()) {
      for (let i = 0; i < 4; i++) await chapters.click();
      assert.match(await chapters.textContent(), /天魔降世/);
    }
    await page.getByText("出战", { exact: true }).click();
    if (await page.locator(".story").count())
      await page.locator(".skip").click();
    await page.waitForTimeout(490);
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + kind + "-battle.jpg" });
    await page.keyboard.down("d");
    await page.keyboard.down("ArrowRight");
    await page.waitForTimeout(780);
    await page.keyboard.up("d");
    await page.keyboard.up("ArrowRight");
    await page.keyboard.press("t");
    await page.keyboard.press("i");
    await page.waitForTimeout(260);
    await page.keyboard.press("Escape");
    await page.getByText("2P 退出", { exact: true }).waitFor({ timeout: 3500 });
    await page.waitForFunction(() => window.decodedAudio >= 11, null, {
      timeout: 15000,
    });
    assert.deepEqual(errors, []);
    console.log(
      kind,
      "offline ready, 6 fonts loaded and 11 audio files decoded",
    );
  }
} finally {
  await browser.close();
  if (temporary) rmSync(temporary, { recursive: true, force: true });
}
