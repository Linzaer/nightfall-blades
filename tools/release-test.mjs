import { chromium } from "playwright";
import { preview } from "vite";
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

assert.ok(!existsSync("dist/Nightfall-Blades-DEV.html"));
const server = await preview({
  base: "./",
  preview: { host: "127.0.0.1", port: 5232 },
});
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  for (const offline of [false, true]) {
    const page = await browser.newPage({
      offline,
      locale: "zh-CN",
      viewport: { width: 1440, height: 810 },
    });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const url = offline
      ? pathToFileURL("dist/Nightfall-Blades.html").href
      : server.resolvedUrls.local[0];
    const origin = new URL(url).origin;
    page.on("request", (request) => {
      const target = new URL(request.url());
      if (["data:", "blob:"].includes(target.protocol)) return;
      if (target.origin !== origin || request.method() !== "GET")
        errors.push("Unexpected request to " + target.origin);
    });
    page.on("websocket", () => errors.push("Unexpected WebSocket"));
    const key = async (code) => {
      await page.keyboard.press(code);
      await page.waitForTimeout(100);
    };
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    await page.goto(url + "?dev=1&boss=5&stage=25&players=2");
    await page.locator(".home").waitFor();
    // HTTP 200 alone is not enough: a missing asset may serve index.html.
    const checkPortrait = async (selector, expected) => {
      const urls = await page.locator(selector).evaluateAll(async (nodes) =>
        Promise.all(
          nodes.map(async (node) => {
            const image = new Image();
            const url =
              getComputedStyle(node).backgroundImage.match(
                /^url\("(.+)"\)$/,
              )?.[1];
            if (!url) throw Error("Missing character artwork");
            image.src = url;
            await image.decode();
            return image.src;
          }),
        ),
      );
      assert.equal(urls.length, expected);
      if (!offline)
        for (const url of urls) {
          assert.match(new URL(url).pathname, /^\/art\/duo\.(webp|png)$/);
        }
    };
    if (!offline) {
      const startup = await page.evaluate(() =>
        performance
          .getEntriesByType("resource")
          .map((e) => new URL(e.name).pathname),
      );
      const images = startup.filter((path) => path.startsWith("/art/"));
      assert.deepEqual(
        [...new Set(images.map((path) => path.split(".")[0]))].sort(),
        ["/art/duo", "/art/moon", "/art/title"],
      );
      assert.ok(
        !startup.some(
          (path) =>
            path.startsWith("/audio/") || path.startsWith("/assets/art/"),
        ),
      );
    }
    await checkPortrait(".art", 1);
    await click("游戏设置");
    const pending = page.waitForEvent("download");
    await click("下载许可声明");
    const download = await pending;
    assert.equal(download.suggestedFilename(), "Nightfall-Blades-NOTICES.txt");
    assert.equal(
      readFileSync(await download.path(), "utf8"),
      readFileSync("dist/NOTICES.txt", "utf8"),
    );
    await click("返回");
    await key("0");
    assert.equal(await page.locator(".home").count(), 1);
    assert.equal(await page.locator(".dev-link,.test-map").count(), 0);
    await key("ArrowDown");
    const choice = page.locator(".home .choice.sel");
    assert.equal(await choice.innerText(), "双人冒险");
    const offset = await choice.evaluate((el) => {
      const mark = getComputedStyle(el, "::after");
      return (
        parseFloat(mark.top) +
        new DOMMatrix(mark.transform).m42 +
        parseFloat(mark.height) / 2 -
        el.offsetHeight / 2
      );
    });
    assert.ok(Math.abs(offset) < 0.1, "Selection diamond is off center");
    if (process.env.MENU_SHOT && offline)
      await choice.screenshot({ path: process.env.MENU_SHOT });
    await click("双人冒险");
    await checkPortrait(".portrait", 2);
    await click("出战");
    await click("跳过剧情");
    await page.locator(".corner").waitFor();
    for (const code of [
      "0",
      "Tab",
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "[",
      "]",
      "Backspace",
    ]) {
      await key(code);
      assert.equal(await page.locator(".corner").count(), 1, code);
    }
    await key("Escape");
    await page.getByText("继续挑战", { exact: true }).waitFor();
    assert.doesNotMatch(
      await page.locator("#ui").innerText(),
      /开发选关|演示工具|无限生命|无限技能|PixelFX/,
    );
    await click("返回主菜单");
    await click("演武训练");
    await click("进入演武场");
    await page.locator(".corner").waitFor();
    await key("Tab");
    assert.equal(await page.locator(".corner").count(), 1);
    assert.deepEqual(errors, []);
    console.log(
      offline ? "Offline" : "Web",
      "release shortcuts, training and menu alignment passed",
    );
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
