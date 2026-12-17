import { english, translate } from "./i18n";
import { drawDuet, duetPose, recover, duration } from "./fusion";
import { face, loadFonts, type TextRole } from "./typography";
import artFiles from "./art-files.json";
import { introTime, sectionTitle, chapter } from "./chapter";
import { weather } from "./weather";
import { warnings } from "./general";
import {
  landscape,
  vista,
  ground,
  roadHud,
  monster,
  objects,
  decorations,
  behindDeck,
} from "./scenery";
import { rise, deckAt, deckHeight } from "./road";
import { feedback } from "./feedback";
import { Battle, Fighter, colors, heroes, clamp } from "./battle";
import atlas from "./atlas.json";
import { Inputs, showKey, padLabels } from "./input";
export const art: Record<string, HTMLImageElement> = {};
type ArtKey = keyof typeof artFiles;
export const menuArt: ArtKey[] = ["moon", "duo", "title"];
export const fighterArt: ArtKey[] = ["cast", "motion", "reaction", "cuts"];
export function battleArt(section: number, road: boolean): ArtKey[] {
  const keys = [...fighterArt];
  if (!section) keys.push("foes", "stances");
  if (!road) return keys;
  keys.push("props");
  if (section === 0) keys.push("bridge", "fog", "village", "gate");
  else
    keys.push(
      "vista0",
      "vista1",
      "vista2",
      "vista3",
      "vista4",
      `enemy${section}` as ArtKey,
    );
  // The ending shows the next boss, or the village at sunrise.
  keys.push(section === 4 ? "village" : (`enemy${section + 1}` as ArtKey));
  return keys;
}
const pendingArt = new Map<ArtKey, Promise<void>>();
function loadImage(key: ArtKey) {
  const existing = pendingArt.get(key);
  if (existing) return existing;
  const img = new Image();
  const inline = getComputedStyle(document.documentElement)
    .getPropertyValue("--" + key)
    .trim();
  img.src = inline
    ? inline.slice(4, -1).replaceAll('"', "")
    : "./" + artFiles[key];
  const job = img
    .decode()
    .then(() => {
      art[key] = img;
      // A relative url() in a CSS variable resolves against the consuming
      // stylesheet in assets/. Share the actual decoded, document-relative URL.
      if (key === "moon" || key === "duo")
        document.documentElement.style.setProperty(
          "--ui-" + key,
          `url("${img.src}")`,
        );
    })
    .finally(() => pendingArt.delete(key));
  pendingArt.set(key, job);
  return job;
}
export async function loadArt(
  keys: ArtKey[] = Object.keys(artFiles) as ArtKey[],
  progress?: (done: number, total: number) => void,
) {
  const missing = keys.filter((key) => !art[key]);
  let done = 0;
  progress?.(0, missing.length);
  await Promise.all([
    loadFonts(),
    ...missing.map((key) =>
      loadImage(key).then(() => progress?.(++done, missing.length)),
    ),
  ]);
}
type C = CanvasRenderingContext2D;
function label(
  c: C,
  text: string,
  x: number,
  y: number,
  size = 14,
  color = "#fff3cb",
  align: CanvasTextAlign = "center",
  role: TextRole = "hint",
  maxWidth?: number,
) {
  c.save();
  text = translate(text);
  c.fillStyle = color;
  c.font = face(role, size);
  c.textAlign = align;
  // Keep the ink visible over lightning and hit flashes without a second glow.
  if (
    role === "skill" ||
    role === "chapter" ||
    role === "story" ||
    (role === "stat" && size >= 20)
  ) {
    c.strokeStyle = "#060418de";
    c.lineWidth = size >= 30 ? 3 : 2;
    c.lineJoin = "round";
    c.strokeText(text, x, y, maxWidth);
  }
  c.shadowColor = "#020410";
  c.shadowBlur = 4;
  c.shadowOffsetY = 2;
  c.fillText(text, x, y, maxWidth);
  c.restore();
}
function glow(c: C, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
export function backdrop(c: C, time: number, menu: boolean) {
  c.imageSmoothingEnabled = false;
  const offset = menu ? 5 * Math.sin(time * 0.12) : 2 * Math.sin(time * 0.16);
  c.drawImage(art.moon, -8 + offset, -4, 976, 549);
  // Keep the walkable strip locked to actors as the distant scenery drifts.
  c.drawImage(art.moon, 0, 637, 1672, 304, -8, 367, 976, 178);
  const grad = c.createLinearGradient(0, 0, 0, 540);
  grad.addColorStop(0, "#01081988");
  grad.addColorStop(0.26, "#01081900");
  grad.addColorStop(0.78, "#01081911");
  grad.addColorStop(1, "#010819c0");
  c.fillStyle = grad;
  c.fillRect(0, 0, 960, 540);
  for (const x of [52, 919])
    glow(c, x, 280, 56 + 5 * Math.sin(time * 5), "#ffa12654");
  for (let i = 0; i < 44; i++) {
    const x = 480 + 460 * Math.sin(i * 78 + time * 0.036),
      y = 300 + 76 * Math.cos(i * 817 + time * 0.31);
    c.globalAlpha = 0.48 + 0.43 * Math.sin(time * 2.2 + i);
    glow(c, x, y, 8, "#a0ff6c9f");
    c.fillStyle = "#e2ff86";
    c.fillRect(x | 0, y | 0, 2, 2);
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 25; i++) {
    const x =
        ((i * 333 + time * (17 + (i % 4) * 8) + 31 * Math.sin(time + i)) %
          1040) -
        40,
      y = ((i * 211 + time * (17 + (i % 6) * 4)) % 580) - 25;
    c.save();
    c.translate(x, y);
    c.rotate(i + Math.sin(time * 1.5 + i));
    c.fillStyle = ["#31836e", "#0b4647", "#539772"][i % 3];
    c.fillRect(-5, 0, 10, 1);
    c.fillRect(-2, -1, 7, 3);
    c.restore();
  }
}
export function sprite(
  c: C,
  type: number,
  id: number,
  x: number,
  y: number,
  height: number,
  dir = 1,
) {
  const [l, t, w, h] = atlas[type][id];
  const s = (height / atlas[type][0][3]) * (id === 5 ? 1.18 : 1);
  const pivot = [
    0.64, 0.62, 0.45, 0.64, 0.61, 0.57, 0.62, 0.6, 0.54, 0.52, 0.64, 0.49, 0.53,
  ][id];
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(dir, 1);
  c.drawImage(
    id < 3 ? art.cast : id < 7 ? art.motion : id < 10 ? art.reaction : art.cuts,
    l,
    t,
    w,
    h,
    Math.round(-w * s * pivot),
    -Math.round(h * s),
    Math.round(w * s),
    Math.round(h * s),
  );
  c.restore();
}
// A short secondary ribbon trails the scarf and follows the fighter's motion.
function ribbon(c: C, f: Fighter, time: number) {
  const speed = f.dash ? 1.5 : f.walk ? 0.95 : 0.4;
  c.save();
  c.translate(f.x, f.y - f.z - (f.walk || f.dash ? 76 : 91));
  c.scale(f.dir, 1);
  for (let i = 0; i < 42; i++) {
    const u = i / 42;
    const x = -7 - i * (1.2 + speed);
    const y = u * (15 - speed * 12) + Math.sin(time * 6 - i * 0.19) * 7 * u;
    c.fillStyle = f.type ? "#138e99" : "#ae2118";
    c.fillRect(Math.round(x), Math.round(y), 3, Math.ceil(6 - 5 * u));
    c.fillStyle = f.type ? "#47f4ee" : "#ff6030";
    c.fillRect(Math.round(x), Math.round(y), 3, 1);
  }
  c.restore();
}
function drawShadow(c: C, f: Fighter, b: Battle) {
  const { x, y, z, type: t } = f;
  c.beginPath();
  const platform = b.road && z ? deckAt(x, y, b.road.platforms) : undefined;
  const surface = platform === undefined ? 0 : deckHeight(platform, x);
  c.ellipse(x, y - (z >= surface ? surface : 0), 45, 9, 0, 0, 7);
  c.fillStyle = "#02051599";
  c.fill();
  if (t < 2) {
    c.lineWidth = 1.6;
    c.strokeStyle = colors[t] + "bc";
    c.stroke();
  }
}
function drawFighter(c: C, f: Fighter, b: Battle) {
  const { type: t, x, y, dir, z } = f,
    h = f.boss ? 234 : f.elite ? 174 : f.kind === 3 ? 69 : t === 2 ? 105 : 119,
    col = colors[t];
  const rising = f.move === 13 || f.move === 11 || f.combo === 2;
  const slam = f.move === 14 || f.move === 5 || f.combo === 3 || f.elite;
  const id =
    f.recoil && f.stop && !f.kind
      ? 7
      : f.swing && f.attack
        ? f.swing.pose(f.wind, f.attack)
        : f.thrown && (z || f.vz)
          ? 8
          : !f.hp || f.down
            ? 9
            : f.stun
              ? f.stun < 0.09
                ? 6
                : 7
              : f.guard
                ? 6
                : f.wind > 0
                  ? slam || f.move === 10 || t === 2
                    ? 5
                    : 10
                  : f.attack
                    ? f.attack < 0.056
                      ? 10
                      : rising
                        ? 11
                        : slam
                          ? 12
                          : 2
                    : f.dash
                      ? 1
                      : z && !f.perched
                        ? f.vz > 0
                          ? 11
                          : 3
                        : f.walk
                          ? [1, 3, 4, 3][Math.floor(f.step * 13) % 4]
                          : 0;
  const bob = !id
    ? Math.round(Math.sin(b.time * 4 + t) * 1.6)
    : id === 3
      ? 3
      : 0;
  c.save();
  if (f.wind > 0 && t === 2) {
    if (f.boss && !b.fx.enabled) {
      c.fillStyle = "#ff342c50";
      c.strokeStyle = "#ffa939";
      c.lineWidth = 2;
      const line = (l: number, t: number, w: number, h: number) => {
        c.fillRect(l, t, w, h);
        c.strokeRect(l, t, w, h);
      };
      if (f.pattern === 0) line(x - 205, y - 64, 410, 128);
      else if (f.pattern === 1) line(dir > 0 ? x : x - 482, y - 40, 482, 80);
      else for (const sx of f.spikes) line(sx - 55, 372, 110, 140);
    }
    glow(c, x + dir * 58, y - 4, 80, "#ff214d79");
    label(c, "!", x, y - h - 15, 28, "#ff714a");
  }
  if (f.guard) {
    glow(c, x + dir * 24, y - 48, 63, col + "80");
    c.strokeStyle = col;
    c.beginPath();
    c.arc(x, y - 55, 55, dir === 1 ? -0.99 : 2.13, dir === 1 ? 0.99 : 4.13);
    c.stroke();
  }
  if (!(t === 2 && b.section) && !f.kind && (f.dash || Math.abs(f.vx) > 540)) {
    for (let i = 3; i; i--) {
      c.globalAlpha = 0.47 - i * 0.1;
      sprite(c, t, id, x - i * dir * 22, y - z, h, dir);
    }
    c.globalAlpha = 1;
  }
  if (t < 2 && f.hp && id < 2 && !f.stun) ribbon(c, f, b.time);
  if (f.recoil && f.stop) {
    c.translate(x + f.recoil * 6, y - z);
    c.rotate(f.recoil * 0.23);
    c.scale(1 + 0.08 * Math.abs(f.recoil), 1 - 0.09 * Math.abs(f.recoil));
    c.translate(-x, -y + z);
  }
  if (f.blink)
    c.filter = f.recoil
      ? "brightness(2.35) saturate(.45)"
      : "brightness(5) saturate(0)";
  if (!f.hp) c.globalAlpha = f.type === 2 ? Math.min(1, f.fallen * 5) : 0.72;
  else if (f.inv && Math.floor(b.time * 12) % 2) c.globalAlpha = 0.81;
  if (id === 8) {
    const pivot = h * 0.42;
    c.translate(x, y - z - pivot);
    c.rotate(
      dir *
        (f.bounce
          ? -1.38
          : -Math.min(1.38, Math.max(0, (440 - f.vz) * 0.0018))),
    );
    c.translate(-x, -y + z + pivot);
  }
  if (f.fallen > 0 && f.fallen < 0.29) {
    // Thin staggered slices disappear from the feet up, in sprite space.
    const k = f.fallen / 0.29;
    c.beginPath();
    for (let i = -24; i <= 24; i++) {
      const edge = Math.round(h * (1 - k) + Math.sin(73 * i) * 9);
      c.rect(x + i * 8, y - z - h - 12, 8, h + 12 - edge);
    }
    c.clip();
  }
  if (f.kind || (b.section && t === 2))
    monster(c, art, f, b.time, h, b.section);
  else if (t === 2 && f.rising && !f.down && f.hp)
    sprite(c, t, 6, x, y - z, h * (1 - f.rising * 1.7), dir);
  else sprite(c, t, id, x, y - z - bob, h, dir);
  c.restore();
  if (b.hide || f.fallen) return;
  if (t !== 2 && (f.counter || f.pursuit))
    label(
      c,
      f.counter ? "反击" : "追击",
      x,
      y - z - h - 31,
      15,
      f.counter ? "#ffe089" : "#90edff",
    );
  const top = y - z - h - 7;
  if (t === 2) {
    c.fillStyle = "#080921";
    if (f.boss) return;
    c.fillRect(x - 28, top, 56, 5);
    c.fillStyle = f.elite ? "#ffbb52" : "#db567e";
    c.fillRect(x - 27, top + 1, (54 * f.hp) / f.max, 3);
    if (f.marked)
      label(c, f.mark ? "雷" : "火", x + 36, top + 5, 14, colors[f.mark]);
  } else {
    label(
      c,
      f.hp
        ? b.players.indexOf(f) + 1 + "P ▼"
        : f.used
          ? "已倒下"
          : "靠近长按格挡救援",
      x,
      top,
      14,
      col,
      "center",
      "stat",
    );
    if (f.rescue) {
      c.fillStyle = col;
      c.fillRect(x - 44, top + 8, 44 * f.rescue, 4);
    }
  }
}
export function render(c: C, b: Battle, input: Inputs, devices: number[]) {
  c.save();
  if (feedback.camera && b.impactZoom) {
    const zoom = 1 + b.impactZoom ** 2 * (b.players.length > 1 ? 0.018 : 0.036);
    c.translate(480, 285);
    c.scale(zoom, zoom);
    c.translate(-480, -285);
  }
  if (feedback.camera)
    c.translate(Math.round(b.impulse), Math.round(Math.abs(b.impulse) * 0.32));
  if (b.shake && feedback.camera)
    c.translate(
      Math.round(Math.cos(b.time * 104) * b.shake * b.shakeDir),
      Math.round(Math.sin(b.time * 79) * b.shake * 0.48),
    );
  const r = b.road;
  if (r) vista(c, r, art);
  else backdrop(c, b.time, false);
  if (b.special || b.fusion > 0.6) {
    c.fillStyle = "#07041c99";
    c.fillRect(0, 0, 960, 540);
  }

  c.save();
  const together = b.fusion > recover && b.players.length === 2;
  const actors = [...b.fallen, ...(together ? [] : b.players), ...b.foes].sort(
    (a, d) => a.y - d.y,
  );
  const behind = (f: Fighter) => r && r.platforms.some((x) => behindDeck(f, x));
  const actor = (f: Fighter, paint = drawFighter) => {
    c.save();
    if (r) c.translate(0, -rise(f.x));
    paint(c, f, b);
    c.restore();
  };
  if (r) {
    c.translate(-r.left * r.zoom, 518 * (1 - r.zoom));
    c.scale(r.zoom, r.zoom);
    ground(c, r, art);
    decorations(c, r, art);
    for (const f of actors)
      if (behind(f)) {
        actor(f, drawShadow);
        actor(f);
      }
    objects(c, r, art);
    b.fx.frame.ox = Math.floor(r.left / 2);
  }
  if (feedback.light) {
    c.save();
    c.globalCompositeOperation = "screen";
    for (const l of b.lights) {
      c.globalAlpha = (0.68 * l.t) / l.len;
      glow(c, l.x, l.y, l.r, l.col + "bd");
      c.save();
      c.translate(l.x, 445);
      c.scale(1, 0.23);
      glow(c, 0, 0, l.r * 0.91, l.col + "bc");
      c.restore();
    }
    c.restore();
  }
  // Ground effects cover shadows, but never the fighters standing in them.
  for (const f of actors) if (!behind(f)) actor(f, drawShadow);
  if (together)
    for (const p of b.players) {
      const a = duetPose(b, p, duration - b.fusion);
      c.beginPath();
      c.ellipse(a.x, p.y - b.fx.slope(a.x), 43, 8, 0, 0, 7);
      c.fillStyle = "#02051599";
      c.fill();
    }
  b.fx.draw(c, true, b);
  for (const f of actors) if (!behind(f)) actor(f);
  b.fx.draw(c, false, b);
  if (together) drawDuet(c, b, sprite);
  if (feedback.debris) {
    c.save();
    for (const v of b.fragments) {
      c.globalAlpha = Math.min(1, v.t * 5);
      c.fillStyle = v.col;
      c.fillRect(v.x | 0, v.y | 0, 3, 2);
      c.fillRect((v.x - v.vx * 0.01) | 0, (v.y - v.vy * 0.01) | 0, 2, 1);
    }
    c.restore();
  }
  c.restore();
  if (r) weather(c, r);
  if (b.flash && feedback.light) {
    c.save();
    c.globalAlpha = Math.min(0.38, b.flash * 3);
    c.fillStyle = "#fffbd7";
    c.fillRect(0, 0, 960, 540);
    c.restore();
  }
  const cutIn = together && b.fusion > 1.72;
  if (cutIn) duet(c, b.fusion, b.formation.left);

  if (b.special > 0.32) {
    const t = b.caster;
    c.save();
    c.globalAlpha = Math.min(1, (b.special - 0.32) * 8);
    c.translate(-Math.pow((b.special - 0.32) / 0.52, 5) * 320, 0);
    c.beginPath();
    c.moveTo(0, 112);
    c.lineTo(341, 112);
    c.lineTo(266, 232);
    c.lineTo(0, 232);
    c.closePath();
    c.clip();
    c.fillStyle = "#030922";
    c.fillRect(0, 112, 350, 120);
    glow(c, 170, 190, 190, colors[t] + "bc");
    c.drawImage(
      art.duo,
      t ? 666 : 128,
      t ? 198 : 135,
      535,
      263,
      0,
      111,
      297,
      147,
    );
    c.fillStyle = colors[t];
    c.fillRect(0, 112, 350, 3);
    c.fillRect(0, 228, 350, 4);
    c.restore();
  }
  c.restore();
  if (r?.ending) {
    const t = r.ending,
      opening = clamp(t * 0.68, 0, 1);
    c.save();
    c.fillStyle = "#170314c2";
    c.fillRect(0, 0, 960, 540);
    glow(c, 480, 240, 433, chapter[b.section + 1]?.color ?? "#ff9855");
    c.filter = "brightness(.09)";
    const ctx = new Fighter(2, 480, 563, true);
    ctx.kind = 5;
    ctx.boss = true;
    if (b.section === 4) {
      c.filter = "none";
      const sunrise = landscape(art, 0, 3);
      c.globalAlpha = opening;
      c.drawImage(sunrise.img, 0, 0, 960, 540);
      c.fillStyle = "#ff9a553f";
      c.fillRect(0, 0, 960, 540);
      c.globalAlpha = 1;
      for (let i = 0; i < 38; i++) {
        const x = 17 + ((i * 151) % 934),
          y = 390 - ((i * 59 + t * (18 + (i % 4) * 6)) % 320);
        c.fillStyle = "#fc8137";
        c.fillRect(x, Math.floor(y), 6, 8);
        c.fillStyle = "#fff4ae";
        c.fillRect(x + 1, Math.floor(y) + 2, 4, 4);
      }
      for (const [i, p] of b.players.entries())
        sprite(
          c,
          p.type,
          t < 2.45 ? [1, 3, 1, 4][Math.floor(t * 8) % 4] : 0,
          279 + i * 130 + Math.min(184, t * 75),
          393,
          136,
          1,
        );
    } else monster(c, art, ctx, t, 506, b.section + 1);
    c.filter = "none";
    for (const d of [-1, 1]) {
      c.save();
      c.translate(480, 0);
      c.scale(d, 1);
      c.fillStyle = "#190e1c";
      c.fillRect(486 * opening, 0, 490, 540);
      for (let i = 0; i < 9; i++) {
        c.fillStyle = "#48202a";
        c.fillRect(486 * opening + 3 + i * 57, 0, 4, 540);
      }
      c.fillStyle = "#ad5732";
      c.fillRect(486 * opening, 0, 6, 540);
      c.restore();
    }
    c.fillStyle = "#070913be";
    c.fillRect(0, 396, 960, 144);
    label(c, r.part.end[0], 480, 428, 37, r.part.color, "center", "chapter");
    label(c, r.part.end[1], 480, 467, 21, "#fff3cb", "center", "story", 775);
    label(c, "轻击 / 跳跃  跳过", 861, 516, 12, "#d7c6ac");
    c.restore();
    return;
  }
  if (b.finish > 0) {
    const k = Math.min(1, b.finish * 3, (1.68 - b.finish) * 5);
    c.save();
    c.globalAlpha = k;
    c.fillStyle = "#080614e6";
    c.fillRect(0, 0, 960, 62);
    c.fillRect(0, 478, 960, 62);
    label(
      c,
      chapter[b.section].boss + "　·　破 阵",
      480,
      511,
      28,
      "#ffd68d",
      "center",
      "skill",
    );
    c.restore();
  }
  if (b.hide || b.finish > 0.12) return;
  if (b.showFps)
    label(
      c,
      Math.round(b.fps) + " FPS",
      912,
      105,
      14,
      "#b8ffc2",
      "right",
      "stat",
    );
  const boss = b.foes.find((f) => f.boss);
  if (boss && !cutIn) {
    c.fillStyle = "#070919";
    c.fillRect(288, 119, 384, 15);
    c.fillStyle = boss.frenzy ? "#ff3c25" : "#bf2c4c";
    c.fillRect(291, 122, (378 * boss.hp) / boss.max, 9);
    label(
      c,
      chapter[b.section].boss +
        (boss.frenzy ? "  ·  狂暴" : boss.phase ? "  ·  觉醒" : ""),
      480,
      113,
      23,
      "#ffd081",
      "center",
      "skill",
    );
    if (boss.wind > 0)
      label(
        c,
        b.section && boss.pattern === 3
          ? chapter[b.section].sigil + " · 离开红区"
          : warnings[boss.pattern],
        480,
        161,
        19,
        "#ffd98d",
      );
  }
  for (const n of b.floats) {
    c.globalAlpha = Math.min(1, n.t * 4);
    label(
      c,
      n.label,
      r ? (n.x - r.left) * r.zoom : n.x,
      r ? (n.y - rise(n.x) - 518) * r.zoom + 518 : n.y,
      20,
      n.c,
      "center",
      "stat",
    );
  }
  c.globalAlpha = 1;
  const button = (device: number, k: number) => {
    const code = input.mapping(device)[k];
    return device < 0 ? showKey(code) : padLabels[+code] || code;
  };
  b.players.forEach((p, i) => {
    const left = i ? 660 : 24,
      col = colors[p.type];
    c.save();
    c.translate(left, 23);
    c.fillStyle = "#03101fe6";
    c.fillRect(0, 0, 276, 58);
    c.fillStyle = col;
    c.fillRect(0, 0, 3, 58);
    c.save();
    c.beginPath();
    c.rect(3, 0, 55, 58);
    c.clip();
    c.drawImage(
      art.duo,
      p.type ? 750 : 200,
      p.type ? 133 : 75,
      391,
      391,
      1,
      0,
      60,
      60,
    );
    c.restore();
    label(
      c,
      i + 1 + "P   " + heroes[p.type],
      68,
      19,
      16,
      col,
      "left",
      "menu",
      88,
    );
    if (p.ward) label(c, "护", 165, 18, 14, "#9fcfff");
    label(
      c,
      Math.ceil(p.hp) + " / " + p.max,
      262,
      18,
      14,
      "#ffedce",
      "right",
      "stat",
      84,
    );
    c.fillStyle = "#411e27";
    c.fillRect(68, 26, 194, 10);
    c.fillStyle = col;
    c.fillRect(68, 26, (194 * p.hp) / p.max, 10);
    c.fillStyle = "#ffffff70";
    c.fillRect(68, 26, (194 * p.hp) / p.max, 2);
    c.fillStyle = "#2f303e";
    c.fillRect(68, 42, 194, 6);
    c.fillStyle = "#ffcc58";
    c.fillRect(68, 42, (194 * p.rage) / 100, 6);
    const key = (k: number) => button(devices[i], k);
    c.fillStyle = "#051123bb";
    c.fillRect(0, 58, 276, 27);
    label(
      c,
      "[" +
        key(9) +
        "] " +
        (p.cd ? p.cd.toFixed(1) + "s" : p.type ? "雷闪突进" : "烈焰斩") +
        "    [" +
        key(10) +
        "] " +
        (p.rage >= 100 ? "大招就绪" : Math.floor(p.rage) + "%"),
      10,
      78,
      14,
      "#fff1cd",
      "left",
      "stat",
      258,
    );
    if (p.count >= 2)
      label(c, p.count + " 连击", 12, 124, 24, col, "left", "stat");
    c.restore();
  });
  if (devices.length < 2) {
    const key = showKey(input.mapping(devices[0] === -2 ? -1 : -2)[4]);
    c.fillStyle = "#051123bc";
    c.fillRect(671, 31, 256, 37);
    label(
      c,
      "按 " + key + " 或另一手柄 Start 加入",
      799,
      55,
      15,
      "#fff3cb",
      "center",
      "hint",
      240,
    );
  }
  if (r) roadHud(c, r, label);
  else
    label(
      c,
      b.mode === "endless"
        ? english
          ? `Endless · Wave ${b.wave}`
          : "无尽 · 第 " + b.wave + " 波"
        : b.training
          ? "演 武 场"
          : english
            ? `Wave ${b.wave} / 3`
            : "第 " +
              ["一", "二", "三"][Math.min(2, b.wave - 1)] +
              " 波   /   三",
      480,
      49,
      24,
      "#fff3cb",
      "center",
      "chapter",
    );
  if (!r)
    label(c, "击破  " + b.kills, 480, 74, 15, "#fff3cb", "center", "stat");
  if (!b.fusion && b.players.length === 2 && b.players.every((p) => p.hp)) {
    const next = b.players.findIndex((p) => p.type !== b.caster);
    const hint =
      b.linking && b.players[next]?.rage >= 100
        ? `合体接招  ·  ${next + 1}P 按 [${button(devices[next], 10)}]`
        : !b.special && b.players.every((p) => p.rage >= 100)
          ? `合体就绪  ·  1P [${button(devices[0], 10)}] + 2P [${button(devices[1], 10)}]`
          : "";
    if (hint) {
      c.fillStyle = "#05091add";
      c.fillRect(313, 495, 334, 32);
      label(c, hint, 480, 517, 16, "#ffdf86", "center", "hint", 316);
    }
  }
  if (!b.fusion && (b.revive || b.special || (b.banner && !boss)))
    label(
      c,
      b.revive
        ? "再 战"
        : b.special
          ? b.caster
            ? "万 雷 天 引"
            : "焚 天 火 柱"
          : r
            ? r.part.places[r.zone]
            : b.mode === "endless"
              ? english
                ? `Wave ${b.wave}`
                : "第 " + b.wave + " 波"
              : b.training
                ? "自由练习 · 无限能量"
                : b.wave === 3
                  ? "终 战 · 影 卫 统 领"
                  : "月 下 竹 林",
      480,
      187,
      b.special ? 43 : 36,
      b.special ? "#ffe5a3" : "#fff3cb",
      "center",
      b.special ? "skill" : "chapter",
      340,
    );
  if (r?.dialogue && r.zone && !b.fusion && !b.special && !boss) {
    c.save();
    c.globalAlpha = Math.min(1, r.dialogue * 4);
    const line = translate(r.part.lines[r.zone - 1]);
    c.font = face("story", 18);
    const w = Math.min(
      (english ? Math.ceil(c.measureText(line).width) : line.length * 18) + 32,
      860,
    );
    c.fillStyle = "#071021dd";
    c.fillRect(480 - w / 2, 116, w, 34);
    c.fillStyle = r.part.color;
    c.fillRect(480 - w / 2, 116, 3, 34);
    label(c, line, 480, 139, 18, "#fff3cb", "center", "story", w - 24);
    c.restore();
  }
  if (devices.length === 1) {
    const dev = devices[0],
      map = input.mapping(dev);
    label(
      c,
      ["轻击", "重击", "跳跃", "闪避", "格挡", "技能", "大招"]
        .map(
          (s, i) =>
            "[" +
            (dev < 0
              ? showKey(map[i + 4])
              : padLabels[+map[i + 4]] || map[i + 4]) +
            "] " +
            s,
        )
        .join("     "),
      480,
      526,
      14,
      "#fff3cb",
      "center",
      "hint",
      830,
    );
  }
}

function duet(c: C, left: number, first: number) {
  const progress = duration - left;
  const fade = Math.min(1, progress * 6, (left - 1.72) * 5.5);
  c.save();
  c.globalAlpha = fade;
  c.translate(0, 96);
  c.fillStyle = "#03071be6";
  c.fillRect(0, 0, 960, 135);
  for (const side of [0, 1]) {
    c.save();
    c.translate(side ? 960 : 0, 0);
    c.scale(side ? -1 : 1, 1);
    c.translate(-350 * (1 - fade) ** 2, 0);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(355, 0);
    c.lineTo(276, 135);
    c.lineTo(0, 135);
    c.clip();
    const hero = first === side ? 0 : 1;
    glow(c, 188, 60, 225, colors[hero] + "cc");
    if (!hero) {
      c.translate(340, 0);
      c.scale(-1, 1);
    }
    c.drawImage(
      art.duo,
      hero ? 677 : 115,
      hero ? 204 : 116,
      525,
      248,
      hero ? -36 : 0,
      -8,
      360,
      170,
    );
    c.restore();
    c.fillStyle = colors[hero];
    c.fillRect(side * 480, 0, 480, 2);
    c.fillRect(side * 480, 133, 480, 2);
  }
  c.translate(480, 0);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.save();
  c.translate(0, 60);
  c.transform(1, 0, -0.095, 1, 0, 0);
  c.font = face("skill", english ? 40 : 64);
  c.shadowColor = "#050212";
  c.shadowBlur = 4;
  c.shadowOffsetY = 3;
  const ink = c.createLinearGradient(0, -28, 0, 28);
  ink.addColorStop(0, "#fffce1");
  ink.addColorStop(0.58, "#ffeba9");
  ink.addColorStop(1, "#efb85c");
  c.fillStyle = ink;
  c.fillText(translate("天雷地火"), 0, 0, 318);
  c.restore();
  c.font = face("skill", english ? 14 : 19);
  c.fillStyle = "#f7cc76";
  c.fillText(translate("合 体 奥 义"), 0, 109, 230);
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    c.beginPath();
    if (english) c.translate(30, 0);
    c.moveTo(56, 109);
    c.lineTo(60, 106);
    c.lineTo(64, 108);
    c.lineTo(118, 109);
    c.lineTo(64, 110);
    c.lineTo(60, 112);
    c.fill();
    c.restore();
  }
  c.restore();
}

// Run against the cutscene clock only. No AI, damage, cooldowns or play timer.
export function prologue(c: C, b: Battle, remaining: number) {
  const part = chapter[b.section],
    t = introTime - remaining,
    q = t / introTime;
  const [event, voice1, line1, voice2, line2] = part.opening;
  const scene = landscape(art, b.section, 0);
  const arriving = clamp(t / 1.65, 0, 1),
    x = 115 + 225 * (1 - (1 - arriving) ** 2);
  c.save();
  c.imageSmoothingEnabled = false;
  c.drawImage(
    scene.img,
    scene.x,
    scene.y,
    scene.w,
    scene.h,
    -Math.floor(q * 107),
    -55,
    1070,
    610,
  );
  const shade = c.createLinearGradient(0, 0, 0, 540);
  shade.addColorStop(0, "#030515c9");
  shade.addColorStop(0.6, "#02071b1a");
  shade.addColorStop(1, "#050614ea");
  c.fillStyle = shade;
  c.fillRect(0, 0, 960, 540);
  c.fillStyle = part.color;
  for (let i = 0; i < 62; i++) {
    const sy = (720 + i * 93 - t * (16 + (i % 8) * 5)) % 580;
    c.globalAlpha = 0.52 + 0.3 * Math.sin(i + t * 4);
    c.fillRect(
      Math.floor((i * 479 + t * (11 + (i % 6))) % 960),
      Math.floor(sy),
      3,
      2,
    );
  }
  c.globalAlpha = 1;
  const pose = arriving < 1 ? [1, 3, 1, 4][Math.floor(t * 11) % 4] : 0;
  for (const [i, p] of b.players.entries()) {
    const px = x - i * 137,
      py = 405 - i * 22;
    c.fillStyle = "#01031698";
    c.beginPath();
    c.ellipse(px, py, 60, 9, 0, 0, 7);
    c.fill();
    sprite(
      c,
      p.type,
      pose,
      px,
      py + (pose ? Math.floor(Math.sin(t * 22) * 3) : 0),
      155,
      1,
    );
  }
  // Light travelling along the red thread leads into the next scene.
  const glowX = 682 + Math.sin(2.6 * t) * 9,
    glowY = 291 + Math.sin(t * 3) * 11;
  for (let j = 0; j < 94; j++) {
    c.fillStyle = j % 5 ? "#ff563cc4" : "#ffbc73";
    c.fillRect(
      Math.floor(glowX) + j * 3,
      Math.floor(glowY + Math.sin(t * 3 - j * 0.074) * 13 + j * 0.15),
      3,
      2,
    );
  }
  glow(c, glowX, glowY, 72 + Math.sin(t * 4) * 8, part.color);
  c.fillStyle = "#ffefbb";
  c.fillRect(Math.round(glowX) - 4, Math.round(glowY) - 5, 9, 10);
  c.fillStyle = "#050816";
  c.fillRect(0, 0, 960, 46);
  c.fillRect(0, 425, 960, 115);
  c.fillStyle = part.color;
  c.fillRect(61, 425, 838, 2);
  label(
    c,
    "第一章 · 月照归途     /     " + sectionTitle(b.section, english),
    480,
    27,
    24,
    part.color,
    "center",
    "chapter",
  );
  c.globalAlpha = clamp((t - 0.06) * 3, 0, 1);
  label(c, event, 480, 97, 24, "#fff3cb", "center", "story", 810);
  if (t > 0.45) {
    const [voice, line] = t < 2.95 ? [voice1, line1] : [voice2, line2];
    c.globalAlpha = clamp((t - (t < 2.95 ? 0.45 : 2.95)) * 5, 0, 1);
    const hero = heroes.indexOf(voice);
    const color = hero < 0 ? part.color : colors[hero];
    c.fillStyle = color;
    c.fillRect(68, 453, 4, 53);
    const left = hero < 0 ? 96 : 165;
    if (hero >= 0) {
      c.save();
      c.beginPath();
      c.rect(81, 444, 69, 72);
      c.clip();
      const [l, y, w, h] = atlas[hero][0];
      c.drawImage(
        art.cast,
        l + w * 0.32,
        y,
        w * 0.45,
        h * 0.38,
        79,
        444,
        81,
        84,
      );
      c.restore();
    }
    label(c, voice, left, 462, 20, color, "left", "menu");
    label(c, line, left, 497, 24, "#fff2d6", "left", "story", 790 - left);
  }
  c.globalAlpha = Math.max(0, 1 - Math.min(t, remaining) * 5);
  c.fillStyle = "#060912";
  c.fillRect(0, 0, 960, 540);
  c.restore();
}
