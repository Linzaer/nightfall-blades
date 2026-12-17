import { type Painter, FIRE_RAMP, fit, rng, clamp } from "pixelfx";
import { flameBlade, noiseFor, BIG_LAYERS } from "pixelfx/fx/fire/_lib";
import { bowed, crackle, stroke } from "pixelfx/fx/lightning/_lib";

const noise = noiseFor(0);
const ice = fit(
  ["#081640", "#12449e", "#138dee", "#3eeaff", "#eaffff", "#fff"],
  8,
);

// Each crest has its own ground anchor, including on stairs. The leading
// edge scoops up from the ground. Smaller flames trail off its back.
export const fireCrest = {
  meta: { duration: 0.94, loop: false },
  draw(p: Painter, t: number, { seed }: { seed: number }) {
    const flicker = (rate: number, id: number, off = 0) =>
      noise(t, rate, id, off);
    const rise = 1 - (1 - clamp(t / 0.16)) ** 3;
    const heat = clamp(1 - (t - 0.16) / 0.49);
    const lift = (0.22 + 0.78 * rise) * heat;
    const tip = seed % 7;
    if (heat > 0) {
      p.glow(0, -13, 34, FIRE_RAMP[4], 0.8 * heat);
      flameBlade(
        p,
        -18,
        0,
        0.82,
        -0.57,
        (71 + tip) * lift,
        13 * lift,
        -39 * lift,
        flicker,
        seed,
        FIRE_RAMP,
        BIG_LAYERS,
        0.85,
        2,
      );
      for (let i = 0; i < 5; i++) {
        const r = rng(seed, i);
        const h = lift * r.range(19, 48) * (0.91 + flicker(9, i) * 0.16);
        flameBlade(
          p,
          i * 7 - 19,
          1,
          0.64,
          -0.77,
          h,
          6 * lift,
          -0.38 * h,
          flicker,
          seed + 27 * i,
          FIRE_RAMP,
        );
      }
      p.line(-19, 0, 16, 0, FIRE_RAMP[2], heat);
    }
    for (let i = 0; i < 36; i++) {
      const r = rng(seed, 51, i);
      const a = (t - r.range(0, 0.19)) / r.range(0.35, 0.74);
      if (a < 0 || a >= 1) continue;
      const x = r.range(-17, 9) + r.range(7, 41) * a * (2 - a);
      const y = -r.range(68, 181) * a + 78 * a * a;
      if (y > 1) continue;
      const color = FIRE_RAMP[1 + Math.floor(6 * a)];
      p.line(x, y, x - 2 * (1 - a), y + 3 * (1 - a), color, 1 - a * a);
      if (i % 5 === 0) p.glow(x, y, 6, color, 0.58 * (1 - a));
    }
  },
};

type Point = { x: number; y: number };
type Dash = { seed: number; nodes?: Point[]; direct?: number };
// Coordinates are relative to the caster's hand, in facing direction.
// The extra jumps always branch from the first hit, as in Battle.strike.
export const boltDash = {
  meta: { duration: 0.96, loop: false },
  draw(p: Painter, t: number, { seed, nodes = [], direct = 0 }: Dash) {
    const frame = Math.floor(t * 21),
      origin = { x: 0, y: 0 };
    const front = 36 + 116 * (1 - (1 - clamp(t / 0.24)) ** 3);
    const k = clamp(1 - (t - 0.07) / 0.46);
    if (k > 0) {
      for (const side of [-1, 1]) {
        const r = rng(seed, side, frame);
        const branch = bowed(
          r,
          -22,
          side * 6,
          front,
          0,
          side * r.range(5, 13),
          0.09,
          0.16,
        );
        crackle(p, branch, k, ice, 0.34, k);
      }
      p.glow(front, 0, 14, ice[5], k * 0.62);
    }
    for (let i = 0; i < nodes.length; i++) {
      const to = nodes[i],
        from = i === 0 ? origin : i === direct ? nodes[0] : nodes[i - 1];
      const age = t - Math.max(0, i - direct + 1) * 0.08;
      if (age < 0 || age > 0.53) continue;
      const power = clamp(1 - age * 2.1) * (0.8 + 0.2 * Math.cos(age * 39));
      const link = bowed(
        rng(seed, i, frame),
        from.x,
        from.y,
        to.x,
        to.y,
        -Math.min(12, Math.abs(to.x - from.x) * 0.14),
        0.16,
        0.37,
      );
      stroke(p, link, power, ice, 1.19, { light: 0.32, a: power });
    }
    for (let i = 0; i < 52; i++) {
      const r = rng(seed, i);
      const a = (t - r.range(0, 0.19)) / r.range(0.21, 0.64);
      if (a < 0 || a >= 1) continue;
      const x = r.range(-40, 88) + a * r.range(26, 69);
      const y = r.range(-18, 16) + a * r.range(-23, 20);
      const len = r.range(5, 29) * (1 - a) ** 2;
      p.line(x, y, x - len, y, ice[(i % 3) + 4], 1 - a * a);
    }
  },
};

// A small two-color detonation on marked enemies. Leave the middle clear
// so the target and the other player's attack remain visible.
export const resonance = {
  meta: { duration: 0.62, loop: false },
  draw(p: Painter, t: number, { seed }: { seed: number }) {
    const u = clamp(t / 0.62),
      k = 1 - u;
    const radius = 6 + 39 * (1 - k ** 3);
    const flicker = (rate: number, id: number, off = 0) =>
      noise(t, rate, id, off);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + u * 0.78,
        c = Math.cos(a),
        s = Math.sin(a);
      const x = radius * c,
        y = radius * s;
      if (i % 2 === 0) {
        flameBlade(
          p,
          x,
          y,
          -s,
          c,
          32 * k,
          6 * k,
          12 * k,
          flicker,
          seed + i,
          FIRE_RAMP,
        );
      } else {
        const arc = bowed(
          rng(seed, i, Math.floor(t * 20)),
          x,
          y,
          x - 31 * s * k - 10 * c * k,
          y + 31 * c * k - 10 * s * k,
          -7 * k,
          0.21,
          0.25,
        );
        crackle(p, arc, k, ice, 0.42, k);
      }
    }
  },
};
