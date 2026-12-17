import { translate } from "./i18n";
import { face } from "./typography";
import storyFrames from "./story-atlas.json";
import stances from "./stances.json";
import { Road, maps, starts, deck, rise } from "./road";
import { clamp } from "./battle";
type C = CanvasRenderingContext2D;
type Art = Record<string, HTMLImageElement>;
// Five sheets share a layout. Exclude the seam on each side of the quadrant.
export function landscape(art: Art, part: number, area: number) {
  const img = part ? art["vista" + area] : art[maps[area]];
  if (!part) return { img, x: 0, y: 0, w: img.width, h: img.height };
  const w = Math.floor(img.width / 2),
    h = Math.floor(img.height / 2);
  return {
    img,
    x: ((part - 1) % 2) * w + 5,
    y: (part > 2 ? h : 0) + 5,
    w: w - 10,
    h: h - 10,
  };
}
export function vista(c: C, r: Road, art: Art) {
  const t = r.b.time,
    x = r.center;
  const draw = (i: number) => {
    const bg = landscape(art, r.b.section, i),
      p = clamp((x - starts[i]) / (starts[i + 1] - starts[i]), 0, 1);
    c.drawImage(
      bg.img,
      bg.x,
      bg.y,
      bg.w,
      bg.h,
      -p * 487,
      -23,
      1450,
      r.b.section ? 553 : [573, 520, 582, 567, 518][i],
    );
  };
  const current = Math.max(
    0,
    starts.slice(0, -1).filter((v) => v <= x - 370).length - 1,
  );
  draw(current);
  for (let i = current + 1; i < maps.length; i++) {
    c.globalAlpha = clamp((x - starts[i] + 370) / 740, 0, 1);
    if (c.globalAlpha) draw(i);
    else break;
  }
  c.globalAlpha = 1;
  const g = c.createLinearGradient(0, 0, 0, 445);
  g.addColorStop(0, "#01081cca");
  g.addColorStop(0.31, "#0c133200");
  g.addColorStop(1, "#09112b88");
  c.fillStyle = g;
  c.fillRect(0, 0, 960, 455);
  for (let i = 1; i <= 39; i++) {
    const ax =
      ((i * 873 + Math.sin(t + i) * 29 - r.left * 0.41 + 20000) % 1010) - 25;
    const ay = 240 + Math.cos(i * 52 + t * 0.5) * 122;
    c.fillStyle = i % 3 ? "#ddff858a" : "#ffe7b3cc";
    c.fillRect(ax, ay, 2, 2);
  }
}
export function ground(c: C, r: Road, art: Art) {
  const tile = landscape(art, r.b.section, r.zone),
    floor = r.b.section ? 0.775 : r.zone === 1 || r.zone === 4 ? 0.78 : 0.706,
    t = r.b.time;
  const start = Math.floor(r.left / 8) * 8;
  for (let x = start; x < r.right + 8; x += 8) {
    const y = 364 - rise(x);
    c.drawImage(
      tile.img,
      tile.x + ((x % 960) / 960) * tile.w,
      tile.y + tile.h * floor,
      tile.w / 120,
      tile.h * (1 - floor),
      x,
      y,
      8,
      205,
    );
    c.fillStyle = "#82c5d75e";
    c.fillRect(x, y, 8, 2);
    c.fillStyle = "#0811205e";
    c.fillRect(x, y + 2, 8, 208);
  }
  if (r.lock)
    for (const x of [r.lock - 260, r.lock + 718]) {
      const g = c.createLinearGradient(x - 26, 0, x + 26, 0);
      g.addColorStop(0, "#7800ff00");
      g.addColorStop(0.5, "#f19affb5");
      g.addColorStop(1, "#7800ff00");
      c.fillStyle = g;
      c.fillRect(x - 26, 128, 52, 380);
      for (let i = 0; i < 24; i++) {
        c.fillStyle = "#ffbfff";
        c.fillRect(
          x + Math.sin(t * 7 + i) * 13,
          500 - ((i * 23 + t * 95) % 366),
          3,
          7,
        );
      }
    }
}
export function roadHud(c: C, r: Road, label: Function) {
  const x = r.center;
  label(
    c,
    String(r.b.section * 5 + r.zone + 1).padStart(2, "0") +
      "   " +
      r.part.places[r.zone],
    480,
    41,
    23,
    "#fff3cb",
    "center",
    "chapter",
    290,
  );
  c.fillStyle = "#091224de";
  c.fillRect(366, 49, 228, 5);
  c.fillStyle = "#f7c775";
  c.fillRect(366, 49, (228 * x) / starts.at(-1)!, 4);
  for (const p of starts)
    c.fillRect(365 + (228 * p) / starts.at(-1)!, 47, 3, 9);
  const g = r.progress;
  label(
    c,
    "等级 " + g.level + "   " + g.xp + " / " + g.cost + "    铜钱 " + g.gold,
    480,
    17,
    13,
    "#ffe9a7",
    "center",
    "stat",
    308,
  );
  const merchant =
    !r.lock &&
    r.b.players.some((p) => Math.abs(p.x - starts[r.zone] - 140) < 100);
  const encounter =
    r.events[r.b.players.map((p) => r.nearby(p)).find((id) => id >= 0) ?? -1];
  const msg = r.b.players.some((p) => p.hp && p.counter)
    ? "轻击 / 重击  ·  破势反击"
    : r.b.players.some((p) => p.hp && p.pursuit)
      ? "轻击追斩  ·  重击下砸"
      : encounter && !r.lock
        ? encounter.merchant
          ? "按格挡键  ·  神秘商人"
          : "按格挡键  ·  山神祠"
        : merchant
          ? "按格挡键  ·  云游商人"
          : r.hold
            ? "请等待同伴"
            : r.blocked
              ? "跳跃上台  ·  上下绕行"
              : r.signal
                ? r.notice
                : r.lock
                  ? "击败守卫  ·  余 " + r.b.foes.length
                  : "向右前进  ›";
  label(
    c,
    msg,
    480,
    81,
    msg.startsWith("「") ? 17 : 15,
    "#ffe5a4",
    "center",
    msg.startsWith("「") ? "story" : "hint",
    328,
  );
}

import frames from "./road-atlas.json";
import type { Fighter } from "./battle";
function cut(
  c: C,
  img: HTMLImageElement,
  rect: number[],
  x: number,
  y: number,
  h: number,
  dir = 1,
) {
  const [l, t, w, ht] = rect,
    ww = (w * h) / ht;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(dir, 1);
  c.drawImage(img, l, t, w, ht, -ww / 2, -h, ww, h);
  c.restore();
}
export function prop(
  c: C,
  art: Art,
  id: number,
  x: number,
  y: number,
  h: number,
) {
  cut(c, art.props, frames.props[id], x, y, h);
}
export function monster(
  c: C,
  art: Art,
  f: Fighter,
  t: number,
  h: number,
  part = 0,
) {
  const frame =
    f.attack || (f.wind > 0 && f.kind === 1)
      ? 2
      : (f.walk && Math.floor(f.step * 7) % 2) || f.dash || f.charge
        ? 1
        : 0;
  const y =
    f.y -
    f.z -
    (f.kind === 4 ? Math.sin(t * 4) * 5 : 0) -
    (f.walk ? Math.abs(Math.sin(f.step * 13)) * 5 : 0);
  const base = (f.kind - 1) * 3;
  const airborne = f.thrown && (f.z > 0 || f.vz !== 0);
  const stance = airborne
    ? 1
    : f.fallen || f.down || f.rising || f.morph
      ? 2
      : f.stun || f.blink
        ? 1
        : f.wind > 0
          ? 0
          : -1;
  c.save();
  if (f.frenzy && f.hp) {
    for (let i = 0; i < 26; i++) {
      const a = i * 5 + t * 2,
        k = (i * 27 + t * 76) % 105;
      c.fillStyle = i % 3 ? "#fa354cc0" : "#ffac58";
      c.fillRect(
        Math.round(f.x + Math.sin(a) * (0.34 * h + k * 0.28)),
        Math.round(y - k),
        3,
        5,
      );
    }
    if (!f.blink)
      c.filter = part
        ? "brightness(1.24) saturate(1.32)"
        : "sepia(.58) saturate(2.25) hue-rotate(-29deg)";
  }
  if (part) {
    // The new rows are melee, caster, shield, beast and boss.
    const sheet = storyFrames[part - 1],
      i = (f.boss ? 4 : f.elite ? 2 : [0, 1, 2, 3, 1][f.kind]) * 3;
    const pose = f.wind || f.morph ? 0 : frame,
      rect = sheet[i + pose];
    const scale =
      (f.stun ? 0.89 : f.wind ? 0.96 : 1) * (f.elite && !f.boss ? 0.93 : 1);
    if (f.elite && !f.boss && !f.blink)
      c.filter = "brightness(1.35) saturate(1.7)";
    cut(
      c,
      art["enemy" + part],
      rect,
      f.x,
      y,
      (h * scale * rect[3]) / sheet[i][3],
      f.dir,
    );
  } else if (stance >= 0) {
    const size =
      stance === 2
        ? f.down || f.fallen || f.morph
          ? 0.69
          : 0.69 + 0.28 * (1 - f.rising / 0.13)
        : stance === 0
          ? 0.96
          : 1;
    cut(c, art.stances, stances[base + stance], f.x, y, h * size, f.dir);
  } else {
    const rect = frames.foes[base + frame];
    cut(c, art.foes, rect, f.x, y, (h * rect[3]) / frames.foes[base][3], f.dir);
  }
  c.restore();
}
// Planks, front beam and trestles share the same footprint as the landing test.
function platform(c: C, center: number) {
  const x = center - deck.halfWidth,
    w = deck.halfWidth * 2;
  const top = deck.y - deck.height - rise(center);
  const back = top - deck.halfDepth,
    front = top + deck.halfDepth;
  const block = (
    x: number,
    y: number,
    width: number,
    height: number,
    col: string,
  ) => {
    c.fillStyle = col;
    c.fillRect(Math.round(x), Math.round(y), width, Math.round(height));
  };
  for (let i = 0; i < w; i += 4)
    block(x + i, deck.y - rise(x + i) - 16, 4, 46, "#050f22a0");
  for (const side of [-1, 1]) {
    const post = center + side * 108;
    const base = deck.y + deck.halfDepth - rise(post);
    const h = base - front;
    block(post - 13, base - 2, 28, 5, "#08101e");
    block(post - 10, front, 20, h, "#17121f");
    block(post - 8, front, 14, h - 5, "#54313a");
    block(post - 6, front, 4, h - 6, "#935238");
    block(post + 1, front, 2, h - 4, "#352433");
    for (const y of [front + 18, base - 12]) {
      block(post - 11, y, 22, 9, "#261c29");
      block(post - 9, y + 1, 18, 2, "#ba824a");
      block(post - 9, y + 5, 18, 2, "#835535");
    }
    for (let i = 0; i < 17; i++) {
      const bx = post - side * (9 + 2 * i),
        by = front + 43 - i * 2;
      block(bx - 2, by, 5, 12, "#261c29");
      block(bx - 2, by + 2, 5, 6, "#734134");
      block(bx - 2, by + 2, 5, 2, "#c08145");
    }
  }
  if (center > 11520 && center < 16320) {
    block(x + 40, front, w - 80, 75, "#1b1522");
    for (let i = 0; i < 12; i++) {
      const a = x + 47 + i * 15;
      block(a, front + 23, 12, 36, i % 3 ? "#bf5934" : "#f79c48");
      block(a + 5, front + 22, 2, 39, "#612932");
    }
    for (let i = 0; i < 3; i++)
      block(x + 40, front + 23 + i * 17, w - 80, 3, "#441d29");
    block(x, back - 2, w, 66, "#111728");
    for (let i = 0; i < 23; i++) {
      const a = x + i * 12,
        lift = Math.max(0, Math.abs(i - 11) - 8) ** 2;
      block(a, back - lift, 12, 54, "#1d263c");
      block(a, back - lift, 5, 49, "#45556b");
      block(a, back - lift, 2, 46, "#88acab");
      for (let k = 0; k < 3; k++)
        block(a, back - lift + k * 16, 12, 2, k ? "#37415a" : "#abc7b4");
      block(a, front - lift, 10, 9, "#637386");
      block(a + 2, front - lift + 2, 6, 6, "#20273b");
    }
    block(x, front + 9, w, 4, "#a5523a");
    return;
  }
  block(x - 2, back - 2, w + 4, front - back + 20, "#181520");
  for (let row = 0; row < 4; row++) {
    const y = back + row * 12;
    block(x, y, w, 11, ["#714132", "#895037", "#955939", "#a56640"][row]);
    block(x, y, w, 2, row === 0 ? "#ffca79" : "#d99550");
    for (let j = 0; j < 8; j++) {
      const dx = x + 3 + j * 34 + ((row * 13 + j * 7) % 12);
      block(dx, y + 4, 8 + ((j * 17 + row * 3) % 14), 2, "#673633");
      block(dx + 6, y + 7, 9, 1, "#edaf62");
    }
    for (let j = 0; j < 3; j++)
      block(x + 34 + (row % 2) * 36 + j * 86, y, 2, 11, "#412838");
    for (const dx of [12, w - 14]) block(x + dx, y + 4, 3, 3, "#402732");
  }
  block(x, front, w, 3, "#ffc773");
  block(x, front + 3, w, 9, "#703732");
  block(x, front + 5, w, 3, "#a65435");
  for (const dx of [4, 26, w - 36, w - 14]) {
    block(x + dx, front, 10, 15, "#252134");
    block(x + dx + 2, front + 1, 6, 2, "#96816b");
    block(x + dx + 4, front + 6, 3, 3, "#d9b572");
  }
}
export function decorations(c: C, r: Road, art: Art) {
  for (let j = Math.floor(r.left / 336); j <= r.right / 336 + 1; j++) {
    const x = j * 336 + 21;
    // Break up the horizon with small silhouettes specific to this section.
    if (r.b.section > 1) {
      const part = r.b.section;
      c.save();
      c.translate(x, 369 - rise(x));
      c.globalAlpha = 0.85;
      if (part === 2) {
        for (const [a, h] of [
          [-12, 28],
          [10, 46],
          [24, 19],
        ]) {
          for (let k = 0; k < h; k += 3) {
            const w = Math.ceil(9 * (1 - k / h)),
              dx = a + Math.round(k * (a - 8) * 0.016);
            c.fillStyle = "#284569";
            c.fillRect(dx - w, -k, 2 * w, 3);
            c.fillStyle = k > h * 0.7 ? "#cbf8ff" : "#65bddd";
            c.fillRect(dx - w, -k, w, 3);
          }
        }
      } else if (part === 3) {
        c.fillStyle = "#201923";
        c.fillRect(-16, -40, 32, 40);
        c.fillRect(-21, -42, 42, 5);
        for (let k = 0; k < 4; k++) {
          c.fillStyle = k % 2 ? "#ffad57" : "#e3522e";
          c.fillRect(-11 + k * 7, -33, 3, 25);
        }
      } else {
        c.translate(0, Math.round(Math.sin(r.b.time * 1.7 + j) * 6) - 44);
        for (let k = -17; k <= 17; k += 2) {
          const w = 11 - Math.floor(Math.abs(k) * 0.58);
          c.fillStyle = "#271b49";
          c.fillRect(-w, k, 2 * w, 2);
          c.fillStyle = r.part.color;
          c.fillRect(-w, k, 2, 2);
          c.fillRect(w - 2, k, 2, 2);
        }
        c.fillRect(-1, -8, 2, 16);
        c.fillRect(-5, -3, 10, 2);
      }
      c.restore();
      continue;
    }
    const id = r.b.section
      ? 12
      : x < 2880 || (x > 6720 && x < 11520)
        ? 6
        : x < 6720
          ? 13
          : x < 16320
            ? 12
            : 7;
    if (r.props.some((o) => Math.abs(o.x - x) < 86 && [3, 4, 5].includes(o.id)))
      continue;
    c.save();
    c.globalAlpha = id === 6 ? 0.54 : 0.87;
    prop(
      c,
      art,
      id,
      x,
      id === 12 ? 244 : 378 - rise(x),
      id === 6 ? 111 + (j % 3) * 28 : id === 13 ? 33 : id === 12 ? 68 : 99,
    );
    c.restore();
  }
  if (!r.b.section && r.right > 3270 && r.left < 3770) {
    c.fillStyle = "#46bed23e";
    c.fillRect(3270, 374, 500, 138);
    for (let i = 0; i < 74; i++) {
      c.fillStyle = "#a5ffff60";
      c.fillRect(
        3280 + ((i * 137) % 453) + Math.sin(r.b.time * 3 + i) * 6,
        382 + ((i * 41) % 124),
        (i % 27) + 3,
        2,
      );
    }
  }
  // These warnings remain visible even with decorative effects disabled.
  for (const o of r.traps) {
    const y = o.y - rise(o.x),
      accent = r.part.color;
    c.save();
    c.translate(Math.round(o.x), Math.round(y));
    c.fillStyle = "#a51f416e";
    c.fillRect(-63, -48, 126, 96);
    c.strokeStyle = accent;
    c.lineWidth = 2;
    c.strokeRect(-63, -48, 126, 96);
    c.fillStyle = accent;
    c.fillRect(-63, 45, 126 * (1 - o.t / 1.12), 4);
    c.beginPath();
    c.ellipse(0, 0, 18 + o.t * 36, 9 + o.t * 25, 0, 0, Math.PI * 2);
    c.stroke();
    c.font = face("skill", 18);
    c.textAlign = "center";
    c.fillText(translate(r.part.sigil), 0, -59, 85);
    c.restore();
  }
  for (const x of r.passages)
    if (!r.found.has(x) && !r.lock && Math.abs(x - r.center) < 620) {
      const y = 375 - rise(x);
      c.fillStyle = "#030820db";
      c.beginPath();
      c.arc(x, y, 49, Math.PI, Math.PI * 2);
      c.fill();
      c.fillStyle = "#ffd77f";
      c.font = face("hint", 18);
      c.textAlign = "center";
      c.fillText("↑", x, y - 13);
    }
}

// Fade the whole assembly together so overlapping planks don't hide a player.
let layer: HTMLCanvasElement | undefined;
function drawDeck(c: C, r: Road, art: Art, x: number) {
  const blocked = [...r.b.players, ...r.b.foes].some((f) => behindDeck(f, x));
  if (blocked && !layer) {
    layer = document.createElement("canvas");
    layer.width = deck.halfWidth * 2 + 16;
    layer.height = 264;
  }
  const ctx = blocked ? layer!.getContext("2d")! : c;
  const left = x - deck.halfWidth - 8,
    top = deck.y - 214;
  ctx.save();
  if (blocked) {
    ctx.clearRect(0, 0, layer!.width, layer!.height);
    ctx.translate(-left, -top);
    ctx.imageSmoothingEnabled = false;
  }
  platform(ctx, x);
  if (r.b.section) {
    ctx.fillStyle = r.part.color;
    ctx.fillRect(x - 134, deck.y - deck.height - rise(x) - 20, 268, 3);
  }
  const seal = r.props.find(
    (o) => o.id === 18 && Math.abs(o.x - x) < deck.halfWidth,
  );
  if (seal) {
    const a = seal.x,
      b = seal.y - seal.z - rise(x);
    ctx.fillStyle = "#191a2c";
    ctx.fillRect(a - 22, b - 8, 44, 16);
    ctx.fillStyle = seal.gone ? "#60e4d6" : "#f9c252";
    ctx.fillRect(a - 19, b - 6, 38, 11);
    ctx.fillStyle = "#684138";
    ctx.fillRect(a - 15, b - 4, 30, 7);
    if (!seal.gone) {
      ctx.fillStyle = "#ffdf86";
      ctx.font = face("hint", 13);
      ctx.textAlign = "center";
      ctx.fillText(translate("机关"), a, b - 16);
    }
  }
  const chest = r.props.find(
    (o) => o.id === 3 && o.z && !o.gone && Math.abs(o.x - x) < deck.halfWidth,
  );
  if (chest) {
    const y = chest.y - chest.z - rise(chest.x);
    prop(ctx, art, 3, chest.x, y, 46);
    if (r.b.fx.enabled) {
      const t = Math.floor(r.b.time * 8);
      for (let i = 0; i < 3; i++) {
        const dx = chest.x + [-24, 20, 6][i],
          dy = Math.round(y - 40 - ((t + i * 6) % 18));
        ctx.fillStyle = i === 1 ? "#ffbd45" : "#fff4ae";
        ctx.fillRect(dx - 2, dy, 6, 2);
        ctx.fillRect(dx, dy - 2, 2, 6);
      }
    }
  }
  ctx.restore();
  if (blocked) {
    c.save();
    c.globalAlpha = 0.44;
    c.drawImage(layer!, left, top);
    c.restore();
  }
}
export function behindDeck(f: Fighter, x: number) {
  return (
    f.y <= deck.y - deck.halfDepth &&
    f.z < deck.height &&
    Math.abs(f.x - x) < deck.halfWidth + 43
  );
}
function wood(c: C, x: number, y: number, id: number, gone: boolean) {
  const rect = (a: number, b: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x + a), Math.round(y + b), w, h);
  };
  if (id === 17) {
    rect(-61, -35, 122, 70, "#0c1725");
    rect(-58, -32, 116, 64, "#185276");
    for (let i = 0; i < 10; i++) {
      const a = -58 + i * 12;
      if (gone && i > 0 && i < 9) {
        rect(a, Math.sin(i * 54) * 27, 9, 2, "#69c5d3");
        rect(a, -33, 10, 4 + (i % 4) * 3, "#804132");
        rect(a, 22 + (i % 4) * 2, 10, 10 - (i % 4) * 2, "#ac693c");
        continue;
      }
      rect(a, -34, 10, 68, i % 3 ? "#834833" : "#995d3c");
      rect(a, -34, 2, 68, "#d59957");
      for (const j of [-28, 26]) rect(a + 4, j, 3, 3, "#302334");
      rect(a + 3, Math.sin(i * 16) * 14, 3, 15, "#593039");
    }
    return;
  }
  const w = id === 15 ? 49 : 20,
    h = id === 15 ? 49 : 29;
  for (const i of [-1, 1]) {
    const a = i * (w - 8);
    rect(a - 5, -h, 10, h, "#241724");
    rect(a - 3, -h + 3, 5, h - 6, "#94472e");
    rect(a - 4, -8, 8, 3, "#c17a42");
    if (id === 16) rect(a - 4, -77, 7, 48, "#89422b");
  }
  if (id === 16) {
    rect(-19, -77, 38, 8, "#af613a");
    rect(-16, -61, 32, 5, "#733427");
  }
  rect(-w - 2, -h - 15, 2 * w + 4, 23, "#2f1e26");
  rect(-w, -h - 14, 2 * w, 14, "#aa5837");
  rect(-w, -h - 1, 2 * w, 3, "#f9b755");
  rect(-w, -h - 7, 2 * w, 2, "#743536");
  for (let i = -w + 8; i < w - 5; i += 13) rect(i, -h + 3, 5, 3, "#c88748");
}
export function objects(c: C, r: Road, art: Art) {
  for (const x of r.platforms)
    if (x + deck.halfWidth >= r.left && x - deck.halfWidth <= r.right)
      drawDeck(c, r, art, x);
  for (const e of r.events) {
    if (e.used || Math.abs(e.x - r.center) > 660) continue;
    const y = 400 - rise(e.x);
    c.save();
    c.shadowColor = e.merchant ? "#986aff" : "#ffbb45";
    c.shadowBlur = 11;
    if (e.merchant) c.filter = "hue-rotate(229deg)";
    prop(c, art, e.merchant ? 5 : 4, e.x, y, e.merchant ? 100 : 84);
    c.filter = "none";
    c.fillStyle = e.merchant ? "#efceff" : "#ffe899";
    c.font = face("menu", 15);
    c.textAlign = "center";
    c.fillText(
      translate(e.merchant ? "神秘商人" : "山神祠"),
      e.x,
      y - 110 + Math.round(3 * Math.sin(r.b.time * 3)),
    );
    c.restore();
  }
  for (const o of r.drops)
    prop(
      c,
      art,
      o.id,
      o.x,
      o.y - (o.z ?? 0) - rise(o.x) - 12 + Math.sin(o.t * 6) * 5,
      24,
    );
  for (const o of r.props) {
    if (o.id === 17 && Math.abs(o.x - r.center) < 700) {
      wood(c, o.x, o.y - rise(o.x), o.id, o.gone);
      continue;
    }
    if (o.z || o.gone || o.x < r.left - 100 || o.x > r.right + 100) continue;
    const x = o.x,
      y = o.y - o.z - rise(x);
    if (o.id === 15 || o.id === 16) {
      wood(c, x, y, o.id, false);
      continue;
    }
    if (o.id === 5) {
      prop(c, art, 5, x, y - 9, 92);
      continue;
    }
    if (o.id === 4) {
      c.save();
      if (o.x > starts[r.checkpoint] + 100) c.globalAlpha = 0.48;
      else {
        c.shadowColor = "#ffb03e";
        c.shadowBlur = 21;
      }
      prop(c, art, 4, x, y, 86);
      c.restore();
      continue;
    }
    if (o.id === 14) {
      c.fillStyle = o.cd > 1.65 ? "#ff423498" : "#680f2077";
      c.beginPath();
      c.ellipse(x, y, 56, 15, 0, 0, 7);
      c.fill();
      for (let i = -2; i <= 2; i++)
        prop(c, art, 14, x + i * 17, y + 4, 12 + Math.sin(i + r.b.time) * 4);
    } else
      prop(c, art, o.id, x, y, [55, 52, 67, 46, 84, 100, 149, 135, 76][o.id]);
  }
}
