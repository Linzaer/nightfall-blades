import { chromium } from "playwright";
import assert from "node:assert/strict";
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
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.goto(process.env.URL || "http://127.0.0.1:4173/");
  const shot = async (n) =>
    page.screenshot({ path: "docs/" + n + ".jpg", quality: 94 });
  await page.waitForSelector(".home", { timeout: 12000 });
  await page.waitForTimeout(400);
  assert.notEqual(
    await page
      .locator(".art")
      .evaluate((el) => getComputedStyle(el).backgroundImage),
    "none",
  );
  await shot("home");
  await page.getByText("双人冒险", { exact: true }).click();
  await page.getByText("出战", { exact: true }).click();
  await page.getByText("跳过剧情").click();
  await page.waitForTimeout(1790);
  await page.keyboard.down("d");
  await page.waitForTimeout(320);
  await page.keyboard.up("d");
  await page.keyboard.down("ArrowLeft");
  await page.waitForTimeout(55);
  await page.keyboard.up("ArrowLeft");
  await page.keyboard.press("t");
  await page.keyboard.press("i");
  await page.waitForTimeout(420);
  await shot("battle");
  await page.keyboard.press("Escape");
  await page.getByText("2P 退出", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
