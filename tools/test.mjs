import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5188 },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({
    locale: "zh-CN",
    viewport: { width: 1366, height: 768 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.setDefaultTimeout(4500);
  await page.addInitScript(() => {
    window.pads = [];
    window.pulses = [];
    window.connect = (i, id = "Xbox") =>
      (window.pads[i] = {
        id,
        index: i,
        connected: true,
        vibrationActuator: {
          playEffect: async (_, effect) => window.pulses.push({ i, ...effect }),
        },
        mapping: id === "Xbox" ? "standard" : "",
        buttons: Array.from({ length: 17 }, () => ({
          value: 0,
          pressed: false,
        })),
        axes: [0, 0, 0, 0],
      });
    Object.defineProperty(navigator, "getGamepads", {
      value: () => window.pads,
    });
  });
  await page.goto(server.resolvedUrls.local[0]);
  const click = async (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const press = async (key) => {
    await page.keyboard.press(key);
    await page.waitForTimeout(100);
  };
  const tap = async (i, n) => {
    for (const pressed of [true, false]) {
      await page.evaluate(
        ([i, n, pressed]) => (window.pads[i].buttons[n].pressed = pressed),
        [i, n, pressed],
      );
      await page.waitForTimeout(110);
    }
  };
  const wait = async (t) =>
    page.getByText(t, { exact: true }).first().waitFor();
  async function fit() {
    assert.equal(
      await page
        .locator(".panel")
        .evaluate(
          (p) =>
            p.scrollHeight <= p.clientHeight + 2 &&
            p.getBoundingClientRect().bottom <= innerHeight,
        ),
      true,
      await page.locator(".panel").innerText(),
    );
  }
  await page.locator(".home").waitFor({ timeout: 15000 });
  await click("游戏设置");
  await fit();
  await page.waitForFunction(
    async () => (await import("/src/music.ts")).audioReady,
    {},
    { timeout: 8000 },
  );
  for (const name of [
    "轻击",
    "重击",
    "完美格挡",
    "破瓷",
    "烈焰斩",
    "雷闪突进",
    "焚天火柱",
    "万雷天引",
    "地裂",
    "合体",
  ])
    await click(name);
  await page.locator(".audition .row").first().click();
  await wait("‹ 听泉石桥 ›");
  await page.locator(".audition .row").nth(1).click();
  await wait("‹ 交战 ›");
  await click("操作设置");
  await click("返回");
  await click("返回");
  await click("操作设置");
  await fit();
  await page.locator(".test").nth(4).click();
  await press("v");
  await wait("V");
  await click("恢复默认");
  await click("返回");
  await click("单人冒险");
  await fit();
  await click("出战");
  await page.keyboard.down("d");
  await press("f");
  await press("Space");
  await page.keyboard.up("d");
  await press("j");
  await press("Escape");
  await wait("2P 退出");
  await fit();
  assert.equal(await page.getByText("演示工具").count(), 0);
  await click("继续挑战");
  await press("Escape");
  await click("2P 退出");
  await click("返回主菜单");
  await click("双人冒险");
  await fit();
  assert.deepEqual(
    await page.locator(".card .row:last-child b").allTextContents(),
    ["‹ 键盘左区 ›", "‹ 键盘右区 ›"],
  );
  await click("出战");
  await page.keyboard.down("d");
  await page.keyboard.down("ArrowLeft");
  await press("t");
  await press("i");
  await page.keyboard.up("d");
  await page.keyboard.up("ArrowLeft");
  await press("Escape");
  await click("返回主菜单");
  console.log(
    "Shared keyboard, hot join, remap, layouts, pause and leave passed",
  );
  await page.evaluate(() => {
    window.connect(0);
    window.connect(1);
  });
  await tap(0, 0);
  await wait("出战");
  await wait("‹ 手柄 1 ›");
  await tap(0, 0);
  await tap(1, 9);
  await tap(0, 9);
  await wait("2P 退出");
  await wait("‹ 手柄 2 ›");
  await tap(0, 0);
  await page.evaluate(() => (window.pads[1] = null));
  await wait("手柄已断开，请重连或切换下方设备");
  await page.evaluate(() => window.connect(1, "Third-party"));
  await tap(0, 0);
  await page.locator(".corner").waitFor();
  await tap(1, 9);
  await click("返回主菜单");
  await click("双人冒险");
  await page.locator(".card .row:last-child").first().click();
  await click("出战");
  await tap(0, 9);
  await wait("2P 退出");
  await click("返回主菜单");
  await press("Enter");
  await wait("‹ 键盘左区 ›");
  await click("出战");
  await tap(0, 9);
  await press("Escape");
  await wait("2P 退出");
  await click("返回主菜单");
  console.log(
    "Virtual pads, identical IDs, mixed input, disconnection and reconnect passed",
  );
  const result = await page.evaluate(async () => {
    const { Battle } = await import("/src/battle.ts");
    const { blank } = await import("/src/input.ts");
    const assert = (v, msg) => {
      if (!v) throw Error(msg);
    };
    const advance = (b, n) => {
      for (let i = 0; i < n; i++) b.update(1 / 60, b.players.map(blank));
    };
    const c = document.createElement("canvas").getContext("2d");
    const b = new Battle(false, 0, false);
    const p = b.players[0];
    const attack = (key) => {
      const s = blank();
      s.hit[key] = true;
      b.update(1 / 60, [s]);
      advance(b, 13);
      b.fx.draw(c);
    };
    b.foes[0].x = p.x + 79;
    b.foes[0].y = p.y;
    for (let j = 0; j < 3; j++) {
      attack(4);
      advance(b, 4);
    }
    assert(p.combo === 3 && b.foes[0].z > 0, "combo and launch");
    advance(b, 35);
    attack(9);
    assert(p.cd > 3, "skill cooldown");
    p.hp = 0;
    advance(b, 90);
    assert(p.hp === 50 && p.used, "solo revive");
    p.hp = 0;
    advance(b, 1);
    assert(b.result === "败北", "loss");
    const d = new Battle(false, 0, true);
    const [a, z] = d.players;
    z.hp = 0;
    z.x = a.x - 20;
    z.y = a.y;
    const guard = blank();
    guard.held[8] = true;
    for (let i = 0; i < 122; i++) d.update(1 / 60, [guard, blank()]);
    assert(z.hp === 50 && z.used, "rescue");
    d.foes[0].x = a.x + 65;
    d.foes[0].y = a.y;
    for (const p of d.players) {
      p.move = 9;
      p.dir = 1;
      d.strike(p);
    }
    assert(
      d.floats.some((t) => t.label === "火雷共鸣"),
      "elemental reaction",
    );

    assert(
      d.fx.active.some((e) => e.key === "resonance"),
      "paired skill resonance",
    );

    const { loaded } = await import("/src/sound.ts");
    assert(loaded, "sample decoding");
    // Observe the decoded bank offsets that the game actually starts.
    const { default: field } = await import("/src/field.json");
    const played = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.duration > 60) {
        const entry = Object.entries(field).find(
          ([, sample]) => sample[0] === args[1],
        );
        if (entry) played.push(entry[0]);
      }
      return start.apply(this, args);
    };
    try {
      for (const hero of [0, 1]) {
        for (const mode of ["miss", "hit", "guard", "armor"]) {
          const arena = new Battle(true, hero, false),
            player = arena.players[0],
            target = arena.foes[0];
          target.x = player.x + (mode === "miss" ? 315 : 108);
          target.y = player.y;
          target.dir = -1;
          target.delay = 3;
          if (mode === "guard" || mode === "armor") target.kind = 2;
          played.length = 0;
          const stroke = blank();
          stroke.hit[mode === "armor" ? 5 : 4] = true;
          arena.update(1 / 60, [stroke]);
          for (let j = 0; j < 15 && player.wind > 0; j++) {
            assert(!played.includes("tear"), "no early blade contact");
            advance(arena, 1);
          }
          assert(
            played.some((k) => k.startsWith("pass")),
            "air stroke",
          );
          assert(
            !played.some((k) => /^(light|hard|sub)/.test(k)),
            "no punch on blade",
          );
          assert(
            played.includes("tear") === target.hp < target.max,
            "cut only on damage " + mode,
          );
          assert(
            played.includes("catch") === (mode === "armor"),
            "armor accent",
          );
          if (mode === "guard")
            assert(!player.stop && target.hp === target.max, "blocked stroke");
        }
      }
      for (const hero of [0, 1]) {
        for (const mode of ["miss", "hit", "upgrade"]) {
          const arena = new Battle(true, hero, false),
            player = arena.players[0];
          const extra = mode === "upgrade",
            miss = mode === "miss";
          if (extra) player.perks.add(hero ? 10 : 6);
          player.x = 820;
          player.dir = -1;
          if (hero && !miss) for (let i = 0; i < 5; i++) arena.spawn();
          arena.foes.forEach((f, i) => {
            f.x =
              player.x - (miss ? 450 : hero ? 252 + i * 98 : extra ? 335 : 148);
            f.y = player.y;
            f.delay = 4;
          });
          const cast = blank();
          cast.hit[9] = true;
          played.length = 0;
          arena.update(1 / 60, [cast]);
          assert(
            played.includes(hero ? "voltage" : "cinders") &&
              !played.includes("tear"),
            "skill windup only",
          );
          advance(arena, 9);
          const count = miss ? 0 : hero ? (extra ? 6 : 3) : 1;
          assert(
            arena.foes.filter((f) => f.max - f.hp === 57).length === count,
            "skill hits " + hero + mode,
          );
          assert(
            played.filter((k) => k === "tear").length === (miss ? 0 : 1),
            "single skill contact",
          );
          assert(
            !played.some((k) => /^hard|^blast|^clap|^roll/.test(k)),
            "no generic hit or ultimate",
          );
          assert(
            played.includes(hero ? "sizzle" : "fireRush"),
            "element release",
          );
          if (hero) {
            const dash = arena.fx.active.find((e) => e.key === "boltDash");
            assert(
              dash.fx.options.nodes.length === count && dash.fx.options.flip,
              "mirrored dash links",
            );
            assert(played.includes("sparkGap") === !miss, "contact crack");
          } else {
            assert(
              arena.fx.active.filter((e) => e.key === "fireCrest").length === 1,
              "first crest on release",
            );
            advance(arena, 17);
            const waves = arena.fx.active.filter((e) => e.key === "fireCrest");
            assert(
              waves.length === (extra ? 5 : 3) &&
                waves.every(
                  (e, i) =>
                    e.fx.options.flip &&
                    (!i || waves[i - 1].fx.options.x - e.fx.options.x === 38),
                ),
              "mirrored fire spacing",
            );
          }
          arena.fx.draw(c);
        }
      }
      for (const hero of [0, 1]) {
        const arena = new Battle(true, hero, false);
        arena.spawn();
        const cast = blank();
        cast.hit[10] = true;
        arena.update(1 / 60, [cast]);
        assert(
          arena.fx.active.some((e) => e.key === "chargeUp"),
          "element windup",
        );
        played.length = 0;
        advance(arena, 36);
        const expected = hero
          ? ["clap", "roll"]
          : ["ignite", "roar", "cinders"];
        for (const cue of expected)
          assert(
            played.filter((k) => k === cue).length === 1,
            "one " + cue + " per ultimate",
          );
        assert(
          !played.includes("blast") &&
            !played.includes(hero ? "ignite" : "clap"),
          "distinct ultimate mix",
        );
        const effect = arena.fx.active.find(
          (e) => e.key === (hero ? "discharge" : "fireWave"),
        );
        assert(effect, "element effect on damage");
        if (hero)
          assert(
            effect.fx.options.nodes.length === 3,
            "caster and two conductors",
          );
        arena.fx.draw(c);
      }
      const pair = new Battle(true, 0, true);
      const target = pair.foes[0];
      played.length = 0;
      for (const hero of pair.players) {
        hero.move = 4;
        hero.combo = 1;
        hero.x = target.x - 84;
        hero.y = target.y;
        pair.strike(hero);
      }
      assert(
        played.filter((k) => k === "tear").length === 2,
        "hear both heroes on the same frame",
      );
      // Prior scenarios simulate several seconds within one audio quantum.
      // Let the real 150 ms warning limiter clear between them and the cues below.
      await new Promise((resolve) => setTimeout(resolve, 220));
      // Exercise the actual simulation events, including a guard, a miss,
      // projectile travel, and both decisions made by the sorcerer.
      const cases = [
        // kind, pattern, wind, release, impact, hp loss
        [0, -1, "shear", "pass2", "slice2", 11],
        [2, -1, "rattle", "pass1", "hard3", 11],
        [3, -1, "tension", "rip", "slice1", 11],
        [5, -1, "ring2", "rock", "hard4", 24],
        [1, -1, "feathers", "whistle", "twigs", 10],
        [4, -1, "wraith", "bless", null, 0],
        [4, -2, "bless", "gale", "shatter", 15],
        [5, 0, "shear", "pass2", "slice2", 24],
        [5, 1, "anvil", "gale", "hard1", 26],
        [5, 2, "twigs", "heave", "hard2", 23],
      ];
      for (const [kind, pattern, wind, release, hit, loss] of cases) {
        const m = new Battle(true, 0, false),
          a = m.players[0],
          f = m.foes[0];
        m.training = false;
        m.fx.active = [];
        Object.assign(f, {
          kind,
          boss: pattern >= 0,
          pattern: (pattern + 2) % 3,
          elite: kind === 5,
          summoned: pattern === -2,
          delay: 0,
          dir: -1,
          x: a.x + (kind === 1 || kind === 4 ? 244 : 96),
          y: a.y,
        });
        played.length = 0;
        m.enemy(f, 1 / 60);
        assert(
          f.wind > 0 && played.includes(wind) && a.hp === a.max,
          "wind cue " +
            JSON.stringify({
              kind,
              pattern,
              played,
              wind: f.wind,
              hp: a.hp,
              max: a.max,
            }),
        );
        m.fx.draw(c, true, m);
        assert(m.fx.frame.color.some(Boolean), "wind pixels");
        played.length = 0;
        m.enemy(f, 1.1);
        assert(played.includes(release), "release " + kind + "/" + pattern);
        if (kind === 1 || pattern === -2) {
          assert(
            m.shots.length === 1 && a.hp === a.max && !played.includes(hit),
            "no contact at launch",
          );
          const shot = m.shots[0];
          for (let i = 0; i < 35; i++) m.fx.add("dust", 50, 420);
          m.fx.draw(c, false, m);
          const offset =
            Math.floor((shot.y - 54) / 2) * m.fx.frame.w +
            Math.floor(shot.x / 2);
          assert(
            m.fx.frame.color[offset] || m.fx.frame.color[offset - 1],
            "projectile centered after FX overflow",
          );
          for (let i = 0; i < 60; i++) m.advanceShots(1 / 60);
          assert(!m.shots.length, "consumed projectile");
        }
        if (pattern === 1) m.enemy(f, 0.06);
        if (hit)
          assert(played.includes(hit), "enemy contact " + kind + "/" + pattern);
        else
          assert(
            m.foes.length === 2 && !m.shots.length,
            "summoning replaces orb",
          );
        assert(a.hp === a.max - loss, "enemy damage " + kind + "/" + pattern);
      }
      for (const mode of ["parry", "miss", "ward", "interrupt"]) {
        const m = new Battle(true, 0, false),
          a = m.players[0],
          f = m.foes[0];
        m.training = false;
        Object.assign(f, { x: a.x + 80, y: a.y, delay: 0 });
        m.enemy(f, 1 / 60);
        if (mode === "parry") a.guard = 0.12;
        if (mode === "ward") a.ward = true;
        if (mode === "miss") a.y -= 60;
        if (mode === "interrupt") m.damage(f, 1, 1, false, 0);
        played.length = 0;
        m.enemy(f, 1);
        assert(
          a.hp === a.max &&
            !played.includes("tear") &&
            !played.includes("slice2"),
          "no contact " + mode,
        );
        if (mode === "parry")
          assert(f.stun > 0 && a.stats.parries === 1, "enemy parried");
        if (mode === "interrupt")
          assert(!f.wind && !played.length, "cancelled release");
      }
    } finally {
      AudioBufferSourceNode.prototype.start = start;
    }

    const { buzz } = await import("/src/feedback.ts");
    buzz(0, 0.6, 100);
    buzz(1, 0.3, 45);
    buzz(-2, 0.3, 60);
    assert(
      window.pulses.length === 2 && window.pulses[1].i === 1,
      "rumble routing",
    );
    const { Effects, modules } = await import("/src/fx.ts");
    for (const key of Object.keys(modules)) {
      const fx = new Effects();
      fx.add(key, 250, 430);
      for (let i = 0; i < 220; i++) {
        fx.step(1 / 60);
        if (i % 21 === 0) fx.draw(c);
      }
      assert(!fx.active.length, "effect leaked " + key);
    }
    const duel = new Battle(false, 0, true),
      [p1, p2] = duel.players;
    const enemy = duel.foes[0];
    enemy.x = p1.x + 75;
    enemy.y = p1.y;
    duel.spawn();
    const otherTarget = duel.foes[1];
    otherTarget.x = p1.x + 142;
    otherTarget.y = p1.y;
    otherTarget.delay = 2;
    const heavy = blank();
    heavy.hit[5] = true;
    duel.update(1 / 60, [heavy, blank()]);
    advance(duel, 8);
    assert(
      enemy.hp === enemy.max && p1.swing.pose(p1.wind, p1.attack) === 5,
      "heavy raised",
    );
    advance(duel, 1);
    assert(
      enemy.hp === enemy.max &&
        p1.swing.pose(p1.wind, p1.attack) === 2 &&
        !duel.fx.active.some((e) => e.key === "heavy"),
      "no early heavy trail or damage",
    );
    advance(duel, 1);
    assert(
      p1.swing?.index === 3 &&
        p1.swing.pose(p1.wind, p1.attack) === 12 &&
        p1.wind <= 0 &&
        p1.attack === p1.swing.recovery &&
        enemy.recoil &&
        enemy.hp < enemy.max,
      "synchronized heavy",
    );
    assert(
      otherTarget.hp < otherTarget.max &&
        duel.impactZoom === 1 &&
        duel.fx.active.filter((e) => e.key === "crit").length === 1 &&
        duel.fx.active.filter((e) => e.key === "heavy" && e.fx.t >= 0.335)
          .length === 1 &&
        !duel.fx.active.some((e) => e.key === "slam" || e.key === "dirt"),
      "one heavy burst for the group",
    );
    const press = blank();
    press.held[1] = true;
    const startY = p2.y,
      locked = p1.x;
    duel.update(1 / 60, [blank(), press]);
    assert(
      p1.x === locked &&
        p2.y > startY &&
        enemy.stop &&
        p1.swing.pose(p1.wind, p1.attack) === 12,
      "local stop",
    );
    advance(duel, 12);
    assert(!duel.impactZoom, "zoom releases");
    const comboBattle = new Battle(true, 0, false);
    const red = comboBattle.players[0],
      dummy = comboBattle.foes[0];
    dummy.x = red.x + 115;
    dummy.y = red.y;
    dummy.delay = 4;
    comboBattle.fx.enabled = false;
    const tap = blank();
    tap.hit[4] = true;
    for (let i = 0; i < 3; i++) {
      const hp = dummy.hp;
      const trail = ["slash", "double", "heavy"][i];
      comboBattle.update(1 / 60, [tap]);
      for (let j = 0; j < 32 && dummy.hp === hp; j++) advance(comboBattle, 1);
      assert(
        red.swing?.index === i &&
          red.stop &&
          dummy.hp < hp &&
          comboBattle.fx.active.filter((e) => e.key === trail).length === 1 &&
          red.swing.pose(red.wind, red.attack) === (i === 2 ? 12 : 2),
        "buffer light " + i,
      );
    }
    assert(dummy.thrown, "third hit launches");
    const miss = new Battle(true, 0, false);
    for (const foe of miss.foes) foe.x = 820;
    miss.update(1 / 60, [heavy]);
    advance(miss, 10);
    assert(
      !miss.impulse &&
        !miss.impactZoom &&
        miss.fx.active.some((e) => e.key === "heavy") &&
        !miss.fx.active.some((e) => e.key === "crit" || e.key === "slam") &&
        !miss.players[0].stop,
      "no impact on miss",
    );
    const lightning = new Battle(true, 1, true);
    const [blue, partner] = lightning.players,
      foe = lightning.foes[0];
    foe.x = blue.x + 110;
    foe.y = blue.y;
    foe.delay = 4;
    for (const [i, key] of ["stab", "double", "spin"].entries()) {
      const hp = foe.hp;
      lightning.update(1 / 60, [tap, blank()]);
      for (let j = 0; j < 32 && foe.hp === hp; j++) advance(lightning, 1);
      assert(
        blue.swing?.blue &&
          blue.swing.index === i &&
          blue.stop &&
          foe.recoil &&
          foe.hp < hp &&
          lightning.fx.active.some((e) => e.key === key),
        "blue buffered combo " + i,
      );
    }
    assert(
      foe.thrown &&
        lightning.fx.active.filter((e) => e.key === "zap").length === 1,
      "blue arc finisher",
    );
    const fromY = partner.y,
      fromX = blue.x;
    lightning.update(1 / 60, [blank(), press]);
    assert(blue.x === fromX && partner.y > fromY, "blue local stop");
    for (const hit of [false, true]) {
      const m = new Battle(true, 1, false),
        p = m.players[0],
        e = m.foes[0];
      e.x = hit ? p.x + 120 : 800;
      e.y = p.y;
      e.delay = 3;
      m.update(1 / 60, [heavy]);
      advance(m, 6);
      assert(!p.stop && e.hp === e.max, "blue windup");
      advance(m, 1);
      assert(
        m.fx.active.some((f) => f.key === "slash") &&
          !!p.stop === hit &&
          e.hp < e.max === hit &&
          m.fx.active.some((f) => f.key === "zap") === hit &&
          !!m.impactZoom === hit,
        "blue heavy contact",
      );
    }
    const finisher = new Battle(true, 0, true);
    const special = blank();
    special.hit[10] = true;
    finisher.update(1 / 60, [special, blank()]);
    advance(finisher, 14);
    finisher.update(1 / 60, [blank(), special]);
    assert(
      finisher.fusion > 2 && finisher.players.every((p) => !p.rage),
      "joint activation",
    );
    advance(finisher, 90);
    assert(!finisher.kills, "finisher cannot hit early");
    advance(finisher, 11);
    assert(finisher.kills === 1, "fusion timing");
    for (const key of ["fireWave", "discharge"])
      assert(
        finisher.fx.active.some((e) => e.key === key),
        "joint " + key,
      );
    const missed = new Battle(true, 0, true);
    missed.update(1 / 60, [special, blank()]);
    advance(missed, 30);
    missed.update(1 / 60, [blank(), special]);
    assert(!missed.fusion, "late special");
    const final = new Battle(false, 1, true);
    final.god = final.infinite = true;
    const ult = blank();
    ult.hit[10] = true;
    for (let i = 0; i < 1800 && !final.result; i++) {
      final.update(1 / 60, i % 60 === 0 ? [ult, ult] : [blank(), blank()]);
      if (i % 15 === 0) final.fx.draw(c);
    }
    assert(final.result === "胜利", "completion " + final.wave);
    return { kills: final.kills, result: final.result };
  });
  console.log("Combat checks passed", result);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
