import { clamp, type Fighter, type Battle } from "./battle";
import { bossAttacks, prepare } from "./enemy";
import { enemySound, sound } from "./sound";

export const warnings = [
  "横扫 · 退后",
  "冲锋 · 换道",
  "地刺 · 跳跃",
  "劫雷 · 离开裂隙",
];
export function general(b: Battle, f: Fighter, target: Fighter, dt: number) {
  const part = b.road?.part;
  // The four new bosses change pattern at two health thresholds.
  if (b.section && part && !f.phase && f.hp <= f.max * 0.68) {
    f.phase = 1;
    f.wind = f.charge = 0;
    f.delay = 0;
    f.morph = 0.52;
    f.pattern = 2;
    b.fx.add(part.burst, f.x, f.y);
    b.text(f, part.sigil, part.color);
    sound("bell", f.x);
    if (b.section === 1)
      for (const edge of [f.left + 70, f.right - 70])
        b.road!.spawn(edge, 1, false, 0);
    if (b.section === 2) b.fx.add("iceBurst", f.x, f.y);
    if (b.section === 3) b.fx.add("inferno", f.x, f.y - 70, f.dir);
    if (b.section === 4) b.fx.add("fall", f.x, f.y);
    return;
  }
  if (!f.frenzy && f.hp <= f.max * (b.section ? 0.32 : 0.4)) {
    f.frenzy = true;
    f.wind = f.charge = 0;
    f.morph = 0.74;
    f.pattern = 2;
    b.flash = 0.085;
    b.fx.add("implosion", f.x, f.y - 94);
    b.fx.add(part?.burst ?? "fire", f.x, f.y);
    b.kick(9, 1);
    b.fx.add("hex", f.x, f.y);
    b.text(f, "狂暴", "#ff674e");
    sound("roar", f.x);
  }
  if (f.morph) return;
  const speed = f.frenzy ? 1.36 : f.phase ? 1.13 : 1;
  if (f.charge > 0) {
    f.charge = Math.max(0, f.charge - dt);
    f.x += f.dir * dt * 760;
    for (const p of b.players)
      if (Math.abs(p.x - f.x) < 80 && Math.abs(p.y - f.y) < 42)
        b.hurt(p, 26, f.dir, "charge");
    if (!f.charge) {
      b.kick(6, f.dir);
      b.fx.add("hammer", f.x, f.y, f.dir, 2);
      sound("land", f.x);
    }
    return;
  }
  if (f.wind > 0) {
    f.wind -= dt * speed;
    if (f.wind > 0) return;
    f.wind = 0;
    f.attack = 0.3;
    f.delay = (f.frenzy ? 0.72 : 1.2) * [1.28, 1, 0.85][b.difficulty];
    if (b.section && part && f.pattern === 3) {
      b.kick(7, f.dir);
      sound(["", "bell", "porcelain", "boom", "tempest"][b.section], f.x);
      for (const x of f.spikes) {
        b.fx.add(part.hazard, x, 444);
        for (const p of b.players) {
          if (Math.abs(p.x - x) >= 50) continue;
          const before = p.hp;
          b.hurt(p, 26, p.x < x ? -1 : 1, "spikes");
          if (p.hp < before && p.hp) {
            if (b.section === 1) {
              p.rage = Math.max(0, p.rage - 20);
              b.fx.add("curse", p.x, p.y);
            }
            if (b.section === 2) {
              p.stun = 0.52;
              b.fx.add("iceBurst", p.x, p.y);
            }
          }
        }
      }
      if (b.section === 4) {
        b.fx.add("hands", f.x, f.y);
        f.x = clamp(target.x - 200 * f.dir, f.left + 25, f.right - 25);
        b.fx.add("singularity", f.x, f.y - 80);
      }
      if (f.frenzy || b.section === 3) {
        for (const p of b.players)
          if (p.hp && !b.road!.traps.some((o) => Math.abs(o.x - p.x) < 120))
            b.road!.traps.push({ x: p.x, y: p.y, t: 1.12, boss: true });
      }
      return;
    }
    if (f.pattern === 3) {
      sound("tempest", f.x);
      b.kick(9, f.dir);
      for (const x of f.spikes) {
        b.fx.add("bolt", x, 444, 1, 2);
        b.fx.add("fire", x, 444);
        for (const p of b.players)
          if (Math.abs(p.x - x) < 50) b.hurt(p, 29, p.x < x ? -1 : 1, "spikes");
      }
      return;
    }
    enemySound(bossAttacks[f.pattern], "strike", f.x);
    if (f.pattern === 0) {
      b.fx.add("bossSweep", f.x, f.y, f.dir);
      if (b.section === 1) b.fx.add("sunburst", f.x, f.y - 70);
      if (b.section === 2) b.fx.add("frost", f.x, f.y);
      if (b.section === 3) b.fx.add("inferno", f.x, f.y - 45, f.dir);
      if (b.section === 4) b.fx.add("darkBurst", f.x, f.y - 55);
      b.flare(f.x, f.y - 68, "#c456ff", 208, 0.19);
      for (const p of b.players)
        if (Math.abs(p.x - f.x) < 206 && Math.abs(p.y - f.y) < 64)
          b.hurt(p, 24, p.x < f.x ? -1 : 1, "sweep");
    } else if (f.pattern === 1) {
      f.charge = 0.54;
      f.attack = 0;
      b.fx.add("dust", f.x, f.y);
    } else {
      b.fx.add("hammer", f.x, f.y, f.dir, 2);
      b.kick(9, f.dir);
      b.flare(f.x, f.y - 22, "#ff973d", 176, 0.23);
      for (const x of f.spikes) {
        b.fx.add(
          b.section === 2 ? "iceSpikes" : b.section === 4 ? "hands" : "spike",
          x,
          444,
          1,
          -1,
          0.415,
        );
        b.flare(x, 404, "#ff713f", 126, 0.19);
        for (const p of b.players)
          if (Math.abs(p.x - x) < 56) b.hurt(p, 23, p.x < x ? -1 : 1, "spikes");
      }
    }
    return;
  }
  const dx = target.x - f.x,
    dy = target.y - f.y;
  f.dir = dx > 0 ? 1 : -1;
  if (Math.abs(dx) > 121 || Math.abs(dy) > 22) {
    f.walk = 1;
    f.step += dt;
    f.x += clamp(dx, -132 * dt, 132 * dt) * speed;
    f.y += clamp(dy, -86 * dt, 86 * dt);
  }
  if (f.delay) return;
  f.pattern = (f.pattern + 1) % (f.frenzy || f.phase ? 4 : 3);
  if (f.pattern === 0 && Math.abs(dx) > 215) f.pattern = 1;
  prepare(f, [0.69, 0.86, 1.02, 1.52][f.pattern]);
  if (f.pattern === 3) {
    f.spikes = b.players
      .filter((p) => p.hp)
      .flatMap((p) =>
        b.section === 1
          ? [p.x - 108, p.x + 108]
          : b.section === 2
            ? [p.x - 190, p.x, p.x + 190]
            : b.section === 3
              ? [p.x]
              : [p.x - 147, p.x, p.x + 147],
      )
      .filter(
        (x, i, xs) => !xs.slice(0, i).some((other) => Math.abs(other - x) < 96),
      );
  } else if (f.pattern === 2) {
    f.spikes = [target.x - 170, target.x, target.x + 170];
  }
}
