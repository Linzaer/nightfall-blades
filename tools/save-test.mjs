import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";

const offline = process.argv.includes("--offline");
const server = offline
  ? null
  : await createServer({
      server: { host: "127.0.0.1", port: 5219, hmr: false },
      logLevel: "error",
    });
await server?.listen();
const url =
  server?.resolvedUrls.local[0] ??
  pathToFileURL("dist/Nightfall-Blades.html").href;
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const errors = [];
  async function open(locale) {
    const p = await browser.newPage({
      locale,
      offline,
      viewport: { width: 1280, height: 720 },
    });
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url);
    await p.locator(".home").waitFor();
    return p;
  }
  let p = await open("zh-CN");
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const wait = (text) => p.getByText(text, { exact: true }).waitFor();
  const store = () => p.evaluate(() => ({ ...localStorage }));
  const fit = async (name) => {
    const panel = p.locator(".panel");
    assert.ok(
      await panel.evaluate(
        (el) =>
          el.scrollHeight <= el.clientHeight + 1 &&
          el.getBoundingClientRect().bottom <= innerHeight,
      ),
      name,
    );
    if (process.env.SHOTS)
      await p.screenshot({ path: process.env.SHOTS + name + ".png" });
  };
  const upload = async (data) => {
    const chooser = p.waitForEvent("filechooser");
    await click("Import Saves");
    await (
      await chooser
    ).setFiles({
      name: "save.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        typeof data === "string" ? data : JSON.stringify(data),
      ),
    });
  };
  const legacy = [];
  for (const n of [1, 2]) {
    if (process.env.LEGACY_DIR)
      legacy.push(
        JSON.parse(
          readFileSync(
            process.env.LEGACY_DIR + "/nb-old-" + n + ".json",
            "utf8",
          ),
        ),
      );
    else {
      await click(n === 1 ? "单人冒险" : "双人冒险");
      await click("出战");
      await click("跳过剧情");
      await p.keyboard.down("a");
      await p.waitForTimeout(750);
      await p.keyboard.up("a");
      await p.keyboard.press("r");
      await click("保存到石灯");
      await wait("已保存当前队伍与装备");
      const lamp = JSON.parse((await store())["tb-lamp-v7-" + n]);
      delete lamp.version;
      delete lamp.savedAt;
      legacy.push(lamp);
      await p.reload();
      await p.locator(".home").waitFor();
    }
  }
  delete legacy[0].section;
  await p.evaluate((old) => {
    old.forEach((s, i) =>
      localStorage.setItem("tb-lamp-v7-" + (i + 1), JSON.stringify(s)),
    );
    localStorage["tb-badge-1"] = "1";
    localStorage["tb-score-road-1-1"] = "215";
    localStorage["tb-score-endless-1-2"] = "9";
    localStorage["unrelated"] = "private";
  }, legacy);
  await click("江湖录 · 续关");
  await fit("journal");
  assert.equal(JSON.parse((await store())["tb-lamp-v7-1"]).section, 0);
  assert.equal(JSON.parse((await store())["tb-lamp-v7-2"]).version, 1);
  await click("存档管理");
  await fit("manage");
  const download = p.waitForEvent("download");
  await click("导出存档");
  const file = await download;
  assert.equal(file.suggestedFilename(), "Nightfall-Blades-Save.json");
  const json = readFileSync(await file.path(), "utf8");
  assert.ok(!json.includes("private"));
  const data = JSON.parse(json);
  assert.equal(data.lamps.length, 2);
  await p.close();
  p = await open("en-US");
  await p.evaluate(() => {
    localStorage["tb-score-road-1-1"] = "180";
    localStorage["tb-score-endless-1-2"] = "5";
    localStorage["tb-badge-2"] = "1";
  });
  await click("Journal & Saves");
  await click("Manage Saves");
  const before = await store();
  for (const bad of [
    "{",
    {},
    { ...data, scores: { unrelated: 1 } },
    { ...data, lamps: [data.lamps[0], data.lamps[0]] },
    { ...data, lamps: [{ ...data.lamps[0], pending: ["<img>"] }] },
    { ...data, lamps: [{ ...data.lamps[0], level: -1 }] },
  ]) {
    await upload(bad);
    await wait("Invalid file. Your saves are unchanged.");
  }
  await upload("x".repeat(512 * 1024 + 1));
  await wait("Choose a save file no larger than 512 KB.");
  await upload({ ...data, version: 99 });
  await wait("This save needs a newer game version. Update the game first.");
  await upload(json);
  await wait("Import Preview");
  await fit("preview");
  await click("Cancel");
  assert.deepEqual(await store(), before);
  await upload(json);
  await click("Confirm Import");
  await wait("Progress updated. Return to the journal to continue.");
  const merged = await store();
  assert.equal(merged["tb-score-road-1-1"], "180");
  assert.equal(merged["tb-score-endless-1-2"], "9");
  assert.equal(merged["tb-badge-1"], "1");
  assert.equal(merged["tb-badge-2"], "1");
  for (let level = 2; level <= 5; level++) {
    await upload({
      ...data,
      lamps: data.lamps.map((s) => ({ ...s, level, savedAt: Date.now() })),
    });
    await click("Confirm Import");
    await wait("Progress updated. Return to the journal to continue.");
  }
  const full = await store();
  for (const n of [1, 2])
    assert.deepEqual(
      JSON.parse(full["tb-lamp-history-" + n]).map((s) => s.level),
      [4, 3, 2],
    );
  await fit("backups");
  await p.locator(".lamp-group button").first().click();
  await wait("Restore Preview");
  await click("Confirm Restore");
  const restored = await store();
  assert.equal(JSON.parse(restored["tb-lamp-v7-1"]).level, 4);
  assert.equal(JSON.parse(restored["tb-lamp-history-1"])[0].level, 5);
  assert.equal(restored["tb-lamp-v7-2"], full["tb-lamp-v7-2"]);
  await p.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === "tb-lamp-v7-2")
        throw new DOMException("Quota", "QuotaExceededError");
      set.call(this, k, v);
    };
  });
  await upload(json);
  await click("Confirm Import");
  await wait("Save failed. Check browser storage and local saves.");
  assert.deepEqual(await store(), restored);
  await p.reload();
  await click("Journal & Saves");
  await p.locator(".centeritem").first().click();
  await p.locator("nav button").first().click();
  await p.locator(".corner").waitFor();
  await p.keyboard.press("Escape");
  await click("Journal");
  assert.equal(await p.getByText("Manage Saves").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Migration, export, cross-profile import, validation, rollback, backup rotation, restore and resume passed",
    offline ? "offline" : "online",
  );
} finally {
  await browser.close();
  await server?.close();
}
