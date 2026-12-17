import type { Road } from "./road";
import { feedback } from "./feedback";

type C = CanvasRenderingContext2D;
const wrap = (v: number, n: number) => v - Math.floor(v / n) * n;
// All eight banks have the same profile. Move a single transparent texture.
let fogBank: HTMLCanvasElement | undefined;
function makeBank() {
  const canvas = document.createElement("canvas");
  canvas.width = 750;
  canvas.height = 144;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.translate(375, 72);
  c.scale(1, 0.19);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 375);
  g.addColorStop(0, "#b4e7e831");
  g.addColorStop(1, "#b4e7e800");
  c.fillStyle = g;
  c.fillRect(-375, -375, 750, 750);
  return canvas;
}
export function weather(c: C, r: Road) {
  if (!r.b.fx.enabled) return;
  const t = r.b.time,
    x = r.center;
  if (r.b.section) {
    const id = r.b.section;
    c.save();
    if (id === 2) {
      drawDriftSnow(c, t, r.left);
    } else {
      const ash = id === 3,
        petal = id === 4 && r.zone === 3;
      for (let i = 0; i < (ash ? 68 : 35); i++) {
        const u =
          Math.floor(
            wrap(
              i * 193 +
                Math.sin(t + i) * 19 +
                t * (17 + (i % 3) * 6) -
                r.left * 0.4,
              990,
            ),
          ) - 15;
        const v =
          Math.floor(
            wrap(
              i * 347 +
                t * (petal ? 39 : ash ? -82 : -23) +
                Math.cos(t + i * 3) * 7,
              555,
            ),
          ) - 7;
        c.fillStyle =
          i % 3 ? r.part.color + "ac" : petal ? "#ff388c" : "#fff1b6a2";
        c.fillRect(u, v, petal ? 6 : 2, ash ? 4 : 2);
        if (!(i % 5)) {
          c.globalAlpha = 0.32;
          c.fillRect(u - 2, v - 2, 6, 6);
          c.globalAlpha = 1;
        }
      }
    }
    c.restore();
    return;
  }
  const band = (a: number, b: number) =>
    Math.min(1, Math.max(0, Math.min(x - a, b - x) / 560));
  const rain = band(2460, 7160),
    fog = band(6150, 11930),
    snow = band(15800, 20700);
  c.save();
  if (rain) {
    const k = rain * (0.62 + 0.32 * Math.sin(0.74 * t));
    c.fillStyle = "rgba(95,155,188," + k * 0.12 + ")";
    c.fillRect(0, 0, 960, 540);
    const phase = t % 8;
    if (phase < 0.32 && feedback.light && x > 4080 && x < 6460) {
      c.globalAlpha = (1 - phase / 0.32) * 0.52;
      c.fillStyle = "#b8dcff77";
      c.fillRect(0, 0, 960, 540);
      let px = 190 + ((Math.floor(t / 8) * 311) % 570);
      c.fillStyle = "#d5fbff";
      for (let i = 0; i < 62; i++) {
        const dx = Math.round(Math.sin(72 * i) * 8 + 1);
        c.fillRect(px + Math.min(0, dx), 4 * i, Math.abs(dx) + 2, 4);
        px += dx;
      }
    }
    c.globalAlpha = rain;
    for (let i = 0; i < 90 + 125 * k; i++) {
      const u =
          Math.floor(
            wrap(i * 573 - t * (110 + (i % 7) * 9) - r.left * 0.43, 982),
          ) - 9,
        v = Math.floor(wrap(i * 149 + t * (420 + (i % 6) * 54), 562)) - 19;
      if (i % 4 === 0) c.fillStyle = "#b7e9ff88";
      else if (i % 4 === 1) c.fillStyle = "#93c8e459";
      for (let j = 0; j < 2 + (i % 3); j++) c.fillRect(u - j, v + j * 4, 1, 4);
      if (v > 440 && i % 4 === 0) c.fillRect(u - 5, v, 8, 1);
    }
  }
  if (fog) {
    c.globalAlpha = fog;
    const bank = (fogBank ??= makeBank());
    for (let i = 0; i < 8; i++) {
      const dx = wrap(i * 337 + t * (12 + i) - r.left * 0.3, 1730) - 385,
        dy = 240 + i * 32 + Math.sin(i + t * 0.41) * 33;
      if (dx <= -375 || dx >= 1335) continue;
      c.drawImage(bank, Math.round(dx) - 375, Math.round(dy) - 72);
    }
  }
  const drift = snow || Math.max(0, 1 - fog - rain);
  if (drift) {
    c.globalAlpha = drift;
    c.fillStyle = snow ? "#daefffbc" : x < 11000 ? "#a1cd7197" : "#ff9958a6";
    drawDrift(c, t, r.left * 0.4, !!snow);
  }
  c.restore();
}
function drawDrift(c: C, t: number, offset: number, snow: boolean) {
  for (let i = 0; i < (snow ? 113 : 15); i++) {
    const s = (i % 3) + 1;
    const u =
        Math.floor(
          wrap(i * 193 + Math.sin(t + i) * 19 + t * (17 + 6 * s) - offset, 990),
        ) - 15,
      v =
        Math.floor(
          wrap(i * 347 + t * (24 + 11 * s) + Math.cos(t + i * 3) * 7, 555),
        ) - 7;
    c.fillRect(u, v, snow ? s : s + 3, s);
    if (!snow) c.fillRect(u + 3, v + Math.sign(Math.sin(i + t * 4)) * 2, 3, 1);
  }
}

function drawDriftSnow(c: C, t: number, x: number) {
  c.fillStyle = "#e8faffcb";
  drawDrift(c, t, x * 0.4, true);
  c.fillStyle = "#cbeffda4";
  for (let i = 0; i < 56; i++) {
    const u = Math.floor(wrap(i * 113 - t * 136 - x * 0.66, 980)) - 10;
    const v = Math.floor(wrap(i * 229 + t * 97, 550)) - 5;
    c.fillRect(u, v, 4, 2);
    c.fillRect(u - 2, v + 2, 3, 2);
  }
}
