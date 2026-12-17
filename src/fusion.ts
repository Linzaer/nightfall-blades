// One clock drives both fighters, the two trails and the impact in Battle.
import type { Battle, Fighter } from "./battle";
export const duration = 2.5,
  impact = 0.88,
  recover = 0.58;
const hit = duration - impact;
const sat = (n: number) => Math.max(0, Math.min(1, n));
const ramp = (a: number, b: number, t: number) => sat((t - a) / (b - a));
const smooth = (k: number) => k * k * (3 - 2 * k);
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
type C = CanvasRenderingContext2D;
type Sprite = (
  c: C,
  hero: number,
  pose: number,
  x: number,
  y: number,
  height: number,
  dir: number,
) => void;

export function formation(b: Battle) {
  const mid = b.center;
  const target = b.foes
    .filter((f) => f.hp && Math.abs(f.x - mid) < 455)
    .sort(
      (a, d) =>
        Number(d.boss) - Number(a.boss) ||
        Math.abs(a.x - mid) - Math.abs(d.x - mid),
    )[0];
  const [a, d] = b.players;
  return {
    x: Math.round(
      mid + Math.max(-188, Math.min(188, (target?.x ?? mid) - mid)),
    ),
    y: Math.min(460, Math.max(400, target?.y ?? 440)),
    left: a.x <= d.x ? a.type : d.type,
  };
}

// A brief excursion during the input lock. Blend back to the live foot positions
// so a jump, raised platform or sloped street never changes the player's hitbox.
export function duetPose(b: Battle, p: Fighter, t: number) {
  const focus = b.formation,
    blue = p.type === 1,
    dir = p.type === focus.left ? 1 : -1;
  const enter = smooth(ramp(0.16, 0.79, t)),
    back = smooth(ramp(hit + 0.105, duration - recover, t));
  const step = enter * (1 - back);
  const rush = ramp(1.19, hit, t);
  const forward = rush * rush * (2 - rush);
  const x = focus.x - dir * mix(241, 131, forward);
  const ground = focus.y - b.fx.slope(focus.x);
  const launch = ramp(0.52, 1.27, t);
  const height = blue
    ? 142 * launch * (2 - launch) - 106 * rush * rush
    : 16 * Math.sin(Math.PI * enter) + 32 * forward ** 3;
  const pose =
    t < 0.17
      ? 10
      : t < 0.44
        ? 1
        : t < 0.78
          ? blue
            ? 11
            : 3
          : t < 1.23
            ? 5
            : t < 1.49
              ? 10
              : t < hit - 0.055
                ? blue
                  ? 5
                  : 2
                : t < hit + 0.145
                  ? blue
                    ? 12
                    : 11
                  : 1;
  return {
    x: Math.round(mix(p.x, x, step)),
    y: Math.round(mix(p.y - b.fx.slope(p.x) - p.z, ground - height, step)),
    dir,
    pose,
    h: Math.round(119 + 18 * step),
  };
}

const palettes = [
  ["#b42219", "#ff561e", "#ffae29", "#fff5ac"],
  ["#2351cf", "#079aff", "#3dfaff", "#f1ffff"],
];
function dot(c: C, x: number, y: number, size: number, color: string) {
  c.fillStyle = color;
  c.fillRect(
    Math.round((x - size) * 0.5) * 2,
    Math.round((y - size) * 0.5) * 2,
    size * 2,
    size * 2,
  );
}

// Fixed-size strips, sampled on the same 2px grid as the rest of the effects.
function drawCharge(
  c: C,
  a: ReturnType<typeof duetPose>,
  t: number,
  hero: number,
) {
  const colors = palettes[hero],
    frame = Math.floor(t * 24),
    bend = hero ? -1 : 1;
  const k = ramp(0.1, 0.67, t) * (1 - ramp(hit - 0.04, hit + 0.07, t));
  if (k <= 0) return;
  c.save();
  c.globalAlpha = k;
  const hx = a.x + a.dir * 20,
    hy = a.y - (hero ? 68 : 55);
  for (let j = 0; j < 2; j++) {
    let prev = 0;
    for (let i = 0; i < 72; i++) {
      const u = i / 71;
      const x = hx - a.dir * (3 + u * 137);
      const y =
        hy +
        u * bend * 34 +
        (j ? 1 : -1) * (15 + 29 * Math.sin(u * Math.PI)) +
        (hero
          ? Math.sin(Math.floor(i / 5) * 77 + frame + j) * 10
          : Math.sin(u * 10 - frame * 0.55) * 7) *
          u;
      const size = Math.ceil((1 - u) * 5);
      if (hero && i > 0 && i % 5 === 0)
        for (let m = 1; m < 5; m++)
          dot(c, x, mix(prev, y, m / 5), 1, colors[2]);
      dot(c, x, y, size + 1, colors[1]);
      if (i < 57) dot(c, x, y, Math.max(1, size - 2), colors[3]);
      prev = y;
    }
  }
  for (let i = 0; i < 28; i++) {
    const u = ((frame + i * 17) % 28) / 28;
    dot(
      c,
      hx - a.dir * (u * 145 + 14),
      hy + Math.sin(i * 197) * 50 - u * 31,
      i % 3 === 0 ? 2 : 1,
      colors[1 + (i % 3)],
    );
  }
  c.restore();
}

// The two cuts reach the same point on the damage frame. The fire edge lifts
// from the floor and the lightning edge drops through it from overhead.
function drawCuts(c: C, b: Battle, t: number) {
  const { x, y, left } = b.formation;
  const cy = y - b.fx.slope(x) - 105;
  const front = ramp(hit - 0.19, hit, t) + ramp(hit, hit + 0.096, t);
  const fade = 1 - ramp(hit + 0.09, hit + 0.41, t);
  if (front <= 0 || fade <= 0) return;
  const sign = left === 0 ? 1 : -1;
  c.save();
  c.globalAlpha = fade;
  for (const hero of [0, 1]) {
    const col = palettes[hero],
      d = hero ? -1 : 1;
    for (let layer = 0; layer < 4; layer++) {
      for (let i = 0; i <= 136; i++) {
        const u = i / 68;
        if (u > front) break;
        const v = u - 1;
        // Meet at chest height, then fan apart in two mirrored arcs.
        const px = x + sign * d * v * 174;
        const py = cy - 110 * v - 56 * v * v + (hero ? 18 * v : 0);
        const edge = Math.sin(u * Math.PI * 0.5);
        const grit =
          layer === 0 ? Math.sin(i * 29 + Math.floor(t * 24)) * 4 : 0;
        const w = Math.round((([10, 7, 5, 2][layer] + grit) * edge + 1) * fade);
        if (w > 0) dot(c, px, py, w, col[layer]);
        if (!layer && i % 2 === 0) {
          const wind = Math.sin(9 * i + Math.floor(24 * t));
          dot(
            c,
            px + sign * d * (13 + (i % 8)),
            py - 14 + wind * 17,
            2,
            col[2],
          );
          dot(
            c,
            px - sign * d * (18 + (i % 9)),
            py + 19 + wind * 13,
            1,
            col[1],
          );
        }
      }
    }
  }
  c.restore();
}

export function drawDuet(c: C, b: Battle, sprite: Sprite) {
  const t = duration - b.fusion;
  const poses = b.players.map((p) => duetPose(b, p, t));
  c.save();
  if (b.fx.enabled) {
    for (const [i, p] of b.players.entries()) {
      drawCharge(c, poses[i], t, p.type);
      if ((t > 0.19 && t < 0.8) || (t > 1.27 && t < hit + 0.09)) {
        for (let n = 3; n > 0; n--) {
          const echo = duetPose(b, p, t - n * 0.044);
          c.globalAlpha = 0.32 - 0.08 * n;
          sprite(c, p.type, echo.pose, echo.x, echo.y, echo.h, echo.dir);
        }
        c.globalAlpha = 1;
      }
    }
    // Always attach the first pulse to each moving hand, even when
    // the players cast from the same side of a platform.
    const k = ramp(hit - 0.36, hit, t);
    if (k && t < hit + 0.09) {
      for (const [i, p] of b.players.entries()) {
        const a = poses[i],
          col = palettes[p.type];
        const end = b.formation.y - b.fx.slope(b.formation.x) - 105;
        for (let j = 0; j <= 52; j++) {
          const u = (j / 52) * k;
          const x = mix(a.x + 31 * a.dir, b.formation.x, u);
          const curve = p.type
            ? Math.sin(Math.floor(j / 5) * 17 + Math.floor(t * 25)) * 11
            : 35;
          const y = mix(a.y - 66, end, u) + curve * Math.sin(Math.PI * u);
          dot(c, x, y, 4, col[1]);
          dot(c, x, y, 2, col[3]);
        }
      }
    }
    drawCuts(c, b, t);
  }
  for (const [i, p] of b.players.entries()) {
    const a = poses[i];
    sprite(c, p.type, a.pose, a.x, a.y, a.h, a.dir);
  }
  c.restore();
}
