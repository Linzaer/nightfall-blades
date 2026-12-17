import { type Painter, clamp, hex, rng, WHITE } from "pixelfx";
import * as arrow from "pixelfx/fx/projectiles/arrow";
import type { Battle, Fighter } from "./battle";
import { enemySound } from "./sound";

const melee = ["blade", "arrow", "shield", "wolf", "orb", "captain"] as const;
export const bossAttacks = ["sweep", "charge", "spikes"] as const;
export type EnemyAttack =
  (typeof melee)[number] | (typeof bossAttacks)[number] | "summon";
export function enemyAttack(f: Fighter): EnemyAttack {
  if (f.boss) return bossAttacks[f.pattern] ?? "spikes";
  if (f.elite) return "captain";
  return melee[f.kind] ?? "blade";
}
export function prepare(f: Fighter, seconds: number, kind = enemyAttack(f)) {
  f.wind = f.windMax = seconds;
  enemySound(kind, "wind", f.x);
}

const gold = hex("#ffbc58"),
  red = hex("#ff4936"),
  pink = hex("#ff68bd"),
  violet = hex("#b45aff"),
  dark = hex("#200d39"),
  jade = hex("#67ffd1");
const dangerFill = hex("#de2936");
const shotStyle = { ...arrow.meta.options, wind: "#ffc265" };

function glint(p: Painter, x: number, y: number, r: number, color: number) {
  p.glow(x, y, 2 * r + 5, color, 0.77);
  p.line(x - r, y, x + r, y, color);
  p.line(x, y - r * 0.7, x, y + r * 0.7, color);
  p.circle(x, y, 1.4, WHITE);
}
function rune(p: Painter, x: number, y: number, r: number, t: number) {
  p.ring(x, y, r, 1, violet, 0.77);
  for (let i = 0; i < 6; i++) {
    const a = t * 3 + (i * Math.PI) / 3;
    const dx = Math.cos(a),
      dy = Math.sin(a);
    p.line(
      x + dx * (r - 3),
      y + dy * (r - 3),
      x + dx * (r + 2),
      y + dy * (r + 2),
      jade,
    );
    p.dot(x + dx * (r + 4), y + dy * (r + 4), WHITE);
  }
}
// Pixel edges and an advancing fill leave the middle of the danger area
// translucent. Coordinates are half-size, matching the simulation ranges.
function danger(
  p: Painter,
  left: number,
  right: number,
  half: number,
  u: number,
) {
  for (let y = -half; y <= half; y++) {
    const inset = Math.max(0, Math.abs(y) - half + 7);
    const a = left + inset,
      b = right - inset;
    if (Math.abs(y) === half) p.line(a, y, b, y, red);
    else {
      p.line(a, y, b, y, dangerFill, 0.17 + 0.22 * u);
      p.px(a, y, red);
      p.px(b, y, red);
    }
  }
  for (const d of [-1, 1]) {
    const y = d * half,
      c = (left + right) / 2;
    for (const side of [-1, 1]) {
      const x = side < 0 ? left : right;
      p.polyline(
        [
          [x, y - d * 13],
          [x, y - d * 7],
          [x - side * 7, y],
          [x - side * 13, y],
        ],
        gold,
      );
      p.line(c, y, c + side * ((right - left) / 2 - 7) * u, y, gold);
    }
  }
}

// A single low, sweeping arc and two fading afterimages. The leading
// edge already spans the damage zone on the first simulation frame.
export const bossSweep = {
  meta: { duration: 0.73, loop: false },
  draw(p: Painter, t: number, { seed }: { seed: number }) {
    for (let i = 0; i < 3; i++) {
      const age = t - i * 0.064;
      if (age < 0) continue;
      const k = clamp(1 - age / 0.42) * (1 - i * 0.21);
      if (!k) continue;
      for (let n = 0; n < 370; n++) {
        const u = n / 370,
          a = u * 4.8 - 1.37 + age * 9;
        const x = (103 - i * 5) * Math.cos(a),
          y = -36 + (21 - i * 2) * Math.sin(a) + x * 0.078;
        const w = k * Math.sin(Math.PI * u);
        p.line(x, y - 5 * w, x, y + 5 * w, violet, w);
        p.line(x, y - 2 * w, x, y + 2 * w, pink, k);
        p.dot(x, y, WHITE, k);
        if (n % 17 === 0) p.glow(x, y, 13, pink, 0.46 * w);
      }
    }
    for (let i = 0; i < 52; i++) {
      const r = rng(seed, i),
        a = r.range(0, Math.PI * 2),
        u = t / r.range(0.23, 0.72);
      if (u >= 1) continue;
      const x = Math.cos(a) * (78 + 41 * u),
        y = -36 + Math.sin(a) * 24 + u * r.range(-18, 28) + 35 * u * u;
      p.line(
        x,
        y,
        x + Math.sin(a) * 10 * (1 - u),
        y - 3 * (1 - u),
        i % 3 ? gold : pink,
        1 - u,
      );
    }
  },
};

function warning(p: Painter, f: Fighter, t: number) {
  const u = clamp(1 - f.wind / (f.windMax || 1));
  const kind = enemyAttack(f);
  if (f.charge) {
    for (let i = 0; i < 30; i++) {
      const r = rng(81, i),
        a = (t * 4 + r.next()) % 1,
        x = -a * r.range(50, 135),
        y = -r.range(1, 78);
      p.line(x, y, x - 18 * (1 - a), y, i % 2 ? red : gold, 1 - a);
      p.dot(x, -a * r.range(6, 24), gold, 1 - a);
    }
    p.glow(30, -34, 47, red, 0.6);
    return;
  }
  if (kind === "orb") {
    if (!f.summoned) rune(p, 0, -36, 40 + u * 3, -t);
    rune(p, 0, -36, 36 - u * 13, t);
    glint(p, 16, -29, 3 + 7 * u, jade);
    for (let i = 0; i < 16; i++) {
      const a = t * 4 + i * 2.4,
        r = 8 + (1 - u) * 32 + (i % 4) * 3;
      p.dot(16 + r * Math.cos(a), -29 + r * Math.sin(a), i % 2 ? jade : pink);
    }
  } else if (kind === "arrow") {
    for (let i = 0; i < 4; i++) {
      const x = 34 + ((i * 35 + t * 65) % 140);
      p.line(x, -27, x + 12, -27, gold, 0.55 + 0.44 * u);
      p.glow(x + 10, -27, 6, gold, 0.42 * u);
    }
    glint(p, 22, -27, 3 + 6 * u, gold);
  } else if (f.boss) {
    if (kind === "charge") {
      danger(p, 0, 245, 21, u);
      for (let i = 0; i < 6; i++) {
        const x = 20 + i * 36 + ((t * 78) % 31);
        for (const d of [-1, 1])
          p.line(x, 0, x - 9, 8 * d, gold, 0.5 + u * 0.5);
      }
    } else if (kind === "sweep") {
      danger(p, -103, 103, 32, u);
      for (const d of [-1, 1]) {
        p.line(d * 24, 0, d * (24 + 78 * u), 0, gold);
        glint(p, d * (24 + 78 * u), 0, 5, red);
      }
    }
    glint(p, 45, -56, 5 + 11 * u, f.frenzy ? red : gold);
  } else {
    const beast = kind === "wolf";
    const color = beast ? red : kind === "blade" ? pink : gold;
    const x = beast ? 29 : kind === "captain" ? 41 : 23,
      y = beast ? -18 : kind === "captain" ? -60 : -32;
    for (let i = 0; i < 3; i++) {
      const a = t * 6 + i * 2.094,
        r = 6 + (1 - u) * 16;
      p.line(
        x + r * Math.cos(a),
        y + r * Math.sin(a),
        x + (r + 5) * Math.cos(a),
        y + (r + 5) * Math.sin(a),
        color,
        0.5 + u * 0.5,
      );
    }
    glint(p, x, y, 2 + 6 * u, color);
    const edge = beast ? 73 : f.elite ? 81 : 64;
    p.line(10, 0, edge, 0, color, 0.36);
    p.line(10, 0, 10 + (edge - 10) * u, 0, color);
    for (const d of [-1, 1]) p.line(edge, 0, edge - 5, d * 3, color);
  }
}

export type Threats = Pick<Battle, "foes" | "shots" | "time">;
// Draw from simulation state. A stun immediately cancels the tell, and
// an active projectile cannot be evicted by the particle budget.
export function threats(
  p: Painter,
  b: Threats,
  slope: (x: number) => number,
  back: boolean,
) {
  if (back) {
    for (const f of b.foes) {
      if (!f.hp || !(f.wind > 0 || f.charge > 0)) continue;
      p.place(f.x / 2, (f.y - f.z - slope(f.x)) / 2, f.dir < 0);
      warning(p, f, b.time);
      if (f.boss && f.pattern >= 2 && f.wind > 0)
        for (const x of f.spikes) {
          p.place(x / 2, (444 - slope(x)) / 2);
          const u = clamp(1 - f.wind / (f.windMax || 1));
          danger(
            p,
            f.pattern === 3 ? -25 : -28,
            f.pattern === 3 ? 25 : 28,
            34,
            u,
          );
          if (f.pattern === 3) {
            rune(p, 0, -94, 18 + 8 * u, b.time * 2);
            p.line(0, -90, 0, 0, pink, 0.3 + 0.6 * u);
          }
          for (let i = -5; i <= 5; i++) {
            const dx = 4 * Math.sin(i * 8);
            p.line(dx, i * 6, 4 * Math.sin((i + 1) * 8), (i + 1) * 6, red);
            p.line(
              dx,
              i * 6,
              dx + (i % 2 ? 1 : -1) * (6 + 12 * u),
              i * 6 - 4,
              gold,
              u,
            );
          }
          p.glow(0, 0, 30, gold, 0.56 * u);
        }
    }
  } else {
    for (const shot of b.shots) {
      const t = b.time;
      p.place(shot.x / 2, (shot.y - 54 - slope(shot.x)) / 2, shot.v < 0);
      if (shot.spell) {
        for (let i = 0; i < 54; i++) {
          const k = 1 - i / 54,
            y = 5 * Math.sin(i * 0.18 + t * 17);
          p.line(-i, y - 7 * k, -i, y + 7 * k, violet, k * 0.8);
          p.dot(-i, -y * 1.8, jade, k);
        }
        p.glow(0, 0, 27, violet, 1.1);
        p.circle(0, 0, 11, dark);
        p.ring(0, 0, 10, 2, pink);
        rune(p, 0, 0, 13, t * 2);
        glint(p, 1, 0, 4, jade);
      } else {
        arrow.draw(p, t % arrow.meta.duration, shotStyle);
        glint(p, 0, 0, 4, gold);
        p.line(-10, -1, -36, -1, gold, 0.72);
      }
    }
  }
}
