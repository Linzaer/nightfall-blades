// PixelFX works in half-resolution world units. Sample every particle from the
// cast seed and elapsed time so pause, frame advance and slow motion agree.
import { type Painter, FIRE_RAMP, fit, rng, clamp } from "pixelfx";
import { flameTongue, noiseFor, BIG_LAYERS } from "pixelfx/fx/fire/_lib";
import { VOLT, bowed, stroke, zigzag } from "pixelfx/fx/lightning/_lib";

const noise = noiseFor(0);
const ice = fit(VOLT, 8);

export const fireWave = {
  meta: { duration: 1.72, loop: false },
  draw(p: Painter, t: number, { seed }: { seed: number }) {
    const flicker = (rate: number, id: number, off = 0) =>
      noise(t, rate, id, off);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 32; i++) {
        const r = rng(seed, i, side);
        const x = i * 6 + r.range(-1, 1);
        const a = t - 0.58 * (i / 31) ** 1.4;
        if (a <= 0) continue;
        const k = clamp(a * 12) * clamp(1 - a / r.range(0.64, 0.99));
        const y = r.range(-3, 2);
        if (k > 0) {
          const h = (r.range(38, 86) + 21 * Math.sin(i * 0.53)) * k;
          flameTongue(
            p,
            x * side,
            y,
            h,
            10 * k,
            side * (h * 0.69),
            flicker,
            seed + i * 17,
            FIRE_RAMP,
            BIG_LAYERS,
            1,
            3,
          );
          if (i % 2 === 0) p.glow(side * x, y - 7, 26, FIRE_RAMP[4], k * 0.48);
        }
        // Shed sparks from each crest. They travel farther than the fire,
        // then lose momentum and fall back into the trailing ash.
        for (let j = 0; j < 4; j++) {
          const age = a / r.range(0.57, 1.12);
          const speed = r.range(12, 51),
            lift = r.range(71, 178);
          if (age >= 1) continue;
          const px = side * (x + speed * age * (2 - age)),
            py = y - lift * age + 74 * age * age;
          if (py > 3) continue;
          const tint = FIRE_RAMP[1 + Math.floor(6 * age)];
          p.dot(px, py, tint, 1 - age * age);
          if (j === 0 && age < 0.58) {
            p.dot(px - side, py + 1, tint, 0.85);
            p.glow(px, py, 5, FIRE_RAMP[4], 0.44);
          }
        }
      }
    }
  },
};

type Point = { x: number; y: number };
export const discharge = {
  meta: { duration: 1.31, loop: false },
  draw(
    p: Painter,
    t: number,
    { seed, nodes = [] }: { seed: number; nodes?: Point[] },
  ) {
    const frame = Math.floor(t * 16);
    // A short return stroke re-lights the same channel, then it breaks up.
    const surge = (age: number) =>
      Math.max(
        clamp(1 - age * 3.6),
        0.87 * clamp(1 - Math.abs(age - 0.27) * 6),
        0.68 * clamp(1 - Math.abs(age - 0.56) * 5),
      );
    const k = surge(t);
    if (k > 0) {
      const bolt = zigzag(
        rng(seed, Math.floor(t * 4)),
        12,
        -264,
        0,
        -5,
        0.14,
        0.5,
      );
      stroke(p, bolt, k, ice, 2.16, { light: 0.6, core: 1.5 * k, a: k });
    }
    for (let i = 1; i < nodes.length; i++) {
      const a = nodes[i - 1],
        b = nodes[i],
        span = b.x - a.x;
      if (span < 5) continue;
      const age = t - 0.0007 * Math.min(Math.abs(a.x), Math.abs(b.x));
      if (age < 0) continue;
      const power = surge(age);
      if (power > 0) {
        const link = bowed(
          rng(seed, i, frame),
          a.x,
          a.y,
          b.x,
          b.y,
          -Math.min(37, span * 0.26),
          0.19,
          0.34,
        );
        stroke(p, link, power, ice, 1.43, { light: 0.43, a: power });
      }
    }
    // Surface charge fans out even if there is no target.
    for (const side of [-1, 1]) {
      const r = rng(seed, side, frame);
      const power = clamp(1 - t * 0.92);
      if (power > 0) {
        const x = side * 186 * (1 - Math.exp(-5 * t));
        const arc = bowed(r, 0, -3, x, 0, -side * r.range(4, 17), 0.092, 0.24);
        stroke(p, arc, power, ice, 0.74, { light: 0.18, a: power });
      }
      for (let i = 0; i < 42; i++) {
        const spark = rng(seed, i, side),
          u = (t - spark.range(0, 0.35)) / 0.92;
        if (u < 0 || u >= 1) continue;
        const x = side * spark.range(28, 208) * u * (2 - u);
        const y = -spark.range(45, 139) * u + 90 * u * u;
        if (y > 1) continue;
        p.dot(x, y, ice[6], 1 - u * u);
        if (i % 3 === 0) p.glow(x, y, 6, ice[4], 0.55 * (1 - u));
      }
    }
  },
};
