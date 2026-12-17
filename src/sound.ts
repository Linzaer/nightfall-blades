import type { EnemyAttack } from "./enemy";
import field from "./field.json";
import { audioBytes, initMusic } from "./music";
export { scoreMode } from "./music";
import bank from "./foley.json";
import { feedback } from "./feedback";

let ac: AudioContext,
  master: GainNode,
  noise: AudioBuffer,
  foley: AudioBuffer,
  mixer: ReturnType<typeof initMusic>;
export let muted = localStorage.tbMuted === "1";
export let loaded = false;
export function toggle() {
  muted = !muted;
  localStorage.tbMuted = +muted;
  unlock();
  master.gain.cancelScheduledValues(ac.currentTime);
  master.gain.setTargetAtTime(muted ? 0 : 0.64, ac.currentTime, 0.013);
}
const pick = (a: string[]) => a[Math.floor(Math.random() * a.length)];
const between = (a: number, b: number) => a + Math.random() * (b - a);
function channel(x: number) {
  const pan = ac.createStereoPanner();
  pan.pan.value = Math.max(-0.81, Math.min(0.81, (x - 480) / 590));
  pan.connect(mixer.buses.effects);
  return pan;
}
function sample(
  dst: AudioNode,
  name: string,
  vol: number,
  rate = 1,
  delay = 0,
  release?: number,
) {
  if (!feedback.layers) return;
  const recorded = name in field;
  const buffer = recorded ? mixer.field : foley;
  if (!buffer) return;
  const [offset, len] = (recorded ? field : bank)[name],
    src = ac.createBufferSource(),
    g = ac.createGain();
  src.buffer = buffer;
  src.playbackRate.value = rate * between(0.95, 1.055);
  g.gain.value = vol;
  src.connect(g).connect(dst);
  const when = ac.currentTime + delay;
  src.start(when, offset, len);
  if (release) {
    // A short fade keeps the previous blade from ringing across the next hit.
    g.gain.setValueAtTime(vol, when + release * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, when + release);
    src.stop(when + release);
  }
}
function tone(
  dst: AudioNode,
  f: number,
  end: number,
  v: number,
  len: number,
  type: OscillatorType | "noise" = "sine",
  delay = 0,
  rise = 0.004,
) {
  const now = ac.currentTime + delay,
    g = ac.createGain();
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(v, now + rise);
  g.gain.exponentialRampToValueAtTime(0.0001, now + len);
  g.connect(dst);
  if (type === "noise") {
    const s = ac.createBufferSource(),
      filter = ac.createBiquadFilter();
    filter.frequency.setValueAtTime(f, now);
    filter.frequency.exponentialRampToValueAtTime(end, now + len);
    s.buffer = noise;
    s.connect(filter).connect(g);
    s.start(now, Math.random());
    s.stop(now + len);
  } else {
    const s = ac.createOscillator();
    s.frequency.setValueAtTime(f, now);
    s.frequency.exponentialRampToValueAtTime(end, now + len);
    s.type = type;
    s.connect(g);
    s.start(now);
    s.stop(now + len);
  }
}
function duck() {
  const g = mixer.duck.gain,
    t = ac.currentTime;
  if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t);
  else g.cancelScheduledValues(t);
  g.setTargetAtTime(0.4, t, 0.009);
  g.setTargetAtTime(1, t + 0.11, 0.17);
}
const throttled = new Map<string, number>();
let listener = 480;
export function listen(x: number) {
  listener = x;
}
// The swing and contact are separate simulation events. Route by hero so a
// simultaneous co-op cut is never suppressed by the other player's sound.
export function bladeSound(
  phase: "swing" | "hit" | "preview",
  hero: number,
  index: number,
  x = listener,
  armored = false,
) {
  if (!ac || muted || document.hidden) return;
  const dst = channel(x - listener + 480);
  const blue = hero === 1;
  const heavy = index >= 2;
  const rate = (blue ? [1.34, 1.2, 1.07, 0.98] : [1, 0.94, 0.84, 0.76])[index];
  const layered = feedback.layers && !!mixer.field;
  if (phase !== "hit") {
    sample(dst, index % 2 ? "pass2" : "pass1", heavy ? 0.17 : 0.11, rate);
    sample(dst, blue ? "drawKnife2" : "drawKnife1", 0.24, rate * 1.38);
    sample(dst, "cloth3", 0.14, rate * 1.36);
    tone(dst, 4000 * rate, 410, 0.25, 0.185 / rate, "noise", 0, 0.037);
    tone(dst, 940 * rate, 195, 0.38, 0.22 / rate, "noise", 0, 0.046);
    if (phase === "swing") return;
  }
  const at = phase === "preview" ? 0.05 : 0;
  const release = (
    blue ? [0.124, 0.123, 0.18, 0.236] : [0.17, 0.15, 0.22, 0.32]
  )[index];
  const play = (
    name: keyof typeof field | keyof typeof bank,
    volume: number,
    pitch = 1,
    delay = 0,
  ) => sample(dst, name, volume * 1.5, rate * pitch, at + delay, release);
  if (layered) {
    play(index % 2 ? "slice2" : "slice1", 0.79);
    play("tear", heavy ? 0.57 : 0.39, 1.15);
    play(blue ? "knifeSlice2" : "knifeSlice", heavy ? 0.36 : 0.27, 1.08);
    play(index % 2 ? "edge1" : "edge2", 0.53, 1.1, 0.003);
    play(heavy ? "steel" : "shear", heavy ? 0.48 : 0.26, 1.16, 0.008);
    if (index === 3) play("shear", 0.33, 0.86, 0.024);
    if (blue && index === 1) play("edge2", 0.38, 1.27, 0.057);
    if (armored) play("catch", 0.4, 1.13);
    if (blue && heavy) play("snap", 0.23, 1.6, 0.043);
  } else {
    tone(dst, 8700, 1140, 0.32, 0.16 / rate, "noise", at);
    tone(dst, 3850 * rate, 2980 * rate, 0.09, 0.15, "sine", at + 0.01);
  }
  if (heavy) {
    duck();
    tone(dst, 164, 66, 0.22, 0.13, "sine", at + 0.009);
  }
}
// The windup can be interrupted. Only the battle's release frame may start
// the attack and contact sounds. Preview plays a complete successful strike.
export const skillWind = 0.125;
export function skillSound(
  phase: "wind" | "release" | "preview",
  hero: number,
  x = listener,
  hitX?: number,
  jumps = 0,
) {
  if (!ac || muted || document.hidden) return;
  const dst = channel(x - listener + 480);
  const blue = hero === 1;
  if (phase !== "release") {
    sample(dst, blue ? "pass1" : "pass2", 0.25, blue ? 1.45 : 1.02);
    if (blue) sample(dst, "voltage", 0.47, 2.22);
    else sample(dst, "cinders", 0.32, 1.5, 0, 0.19);
    tone(
      dst,
      blue ? 1300 : 440,
      blue ? 6500 : 1900,
      0.33,
      0.16,
      "noise",
      0,
      0.09,
    );
    if (phase === "wind") return;
  }
  const at = phase === "preview" ? skillWind : 0;
  if (blue) {
    sample(dst, "sizzle", 0.35, 1.24, at);
    sample(dst, "shear", 0.36, 1.37, at);
    tone(dst, 7500, 740, 0.36, 0.22, "noise", at);
  } else {
    sample(dst, "ignite", 0.58, 1.45, at, 0.46);
    sample(dst, "fireRush", 0.67, 1.28, at);
    sample(dst, "roar", 0.21, 1.43, at + 0.13, 0.58);
    sample(dst, "cinders", 0.39, 1.32, at + 0.17, 0.69);
    tone(dst, 1350, 160, 0.4, 0.52, "noise", at);
  }
  if (phase === "preview") {
    hitX = x;
    jumps = 2;
  }
  if (hitX === undefined) return;
  const impact = channel(hitX - listener + 480);
  sample(impact, blue ? "slice1" : "slice2", 0.97, blue ? 1.24 : 0.91, at);
  sample(impact, "tear", 0.7, blue ? 1.36 : 0.95, at + 0.004);
  sample(
    impact,
    blue ? "edge2" : "steel",
    0.53,
    blue ? 1.22 : 0.91,
    at + 0.012,
  );
  tone(impact, blue ? 198 : 147, 54, 0.4, blue ? 0.18 : 0.29, "sine", at);
  if (blue) {
    sample(impact, "sparkGap", 0.65, 1.31, at + 0.012);
    sample(impact, "voltage", 0.31, 0.86, at + 0.074, 0.44);
    sample(impact, "ring2", 0.25, 1.5, at + 0.027, 0.2);
    tone(impact, 2430, 560, 0.072, 0.116, "sine", at + 0.036);
    for (const d of [0.04, 0.078, 0.129, 0.215])
      tone(impact, 5400, 520, 0.34, 0.056, "noise", at + d);
    // Keep chain accents short and bounded in a packed crowd.
    for (let i = 0; i < Math.min(3, jumps); i++) {
      const d = at + 0.055 * (i + 1);
      sample(impact, "sizzle", 0.26, 1.63 + i * 0.2, d, 0.083);
      tone(impact, 6800, 710, 0.31, 0.066, "noise", d);
    }
  } else {
    sample(impact, "sub", 0.29, 1.63, at + 0.013, 0.33);
    tone(impact, 4500, 410, 0.23, 0.16, "noise", at);
  }
}

// Timing comes from Battle, including interruptions, parries and boss frenzy.
// Gate repeated voices per phase so a crowd can't bury a separate warning.
type Clip = [
  keyof typeof field | keyof typeof bank,
  number,
  number,
  number?,
  number?,
];
const enemyCues: Record<
  EnemyAttack,
  { wind: Clip[]; strike: Clip[]; hit: Clip[] }
> = {
  blade: {
    wind: [
      ["shear", 0.26, 0.76],
      ["cloth2", 0.23, 0.94],
    ],
    strike: [
      ["pass2", 0.44, 1.04],
      ["knifeSlice2", 0.3, 1.22, 0.012],
    ],
    hit: [
      ["slice2", 0.83, 0.92],
      ["tear", 0.52, 0.98],
      ["edge1", 0.39, 0.93, 0.008],
    ],
  },
  shield: {
    wind: [
      ["rattle", 0.42, 0.74],
      ["steel", 0.31, 0.75, 0.05],
    ],
    strike: [
      ["pass1", 0.49, 0.7],
      ["rattle", 0.32, 0.91, 0.028],
    ],
    hit: [
      ["dropLeather", 0.52, 0.8],
      ["anvil", 0.32, 0.79, 0.009, 0.3],
      ["hard3", 0.55, 0.93],
    ],
  },
  wolf: {
    wind: [
      ["tension", 0.19, 0.56, 0, 0.27],
      ["cloth1", 0.38, 1.12],
    ],
    strike: [
      ["pass1", 0.4, 1.46],
      ["rip", 0.28, 1.83, 0.009, 0.2],
    ],
    hit: [
      ["tear", 0.68, 1.34],
      ["slice1", 0.58, 1.6, 0.036],
      ["tear", 0.51, 1.18, 0.074],
    ],
  },
  captain: {
    wind: [
      ["rattle", 0.34, 0.62],
      ["ring2", 0.32, 0.52, 0.04],
    ],
    strike: [
      ["pass2", 0.53, 0.64],
      ["anvil", 0.45, 0.57, 0.014, 0.56],
      ["rock", 0.36, 1.47, 0.026, 0.48],
    ],
    hit: [
      ["hard4", 0.65, 0.72],
      ["sub", 0.4, 0.95],
      ["twigs", 0.22, 0.95, 0.02, 0.26],
    ],
  },
  arrow: {
    wind: [
      ["feathers", 0.41, 0.95],
      ["tension", 0.18, 0.66, 0.072],
    ],
    strike: [
      ["whistle", 0.42, 1.27],
      ["pass1", 0.33, 1.48],
      ["feathers", 0.27, 1.25, 0.021],
    ],
    hit: [
      ["tear", 0.46, 1.12],
      ["twigs", 0.49, 1.85, 0, 0.22],
      ["dropLeather", 0.48, 0.93],
    ],
  },
  orb: {
    wind: [
      ["bless", 0.24, 0.58, 0, 0.69],
      ["wraith", 0.32, 0.91, 0, 0.55],
    ],
    strike: [
      ["wraith", 0.47, 1.22, 0, 0.66],
      ["gale", 0.2, 1.56, 0, 0.44],
    ],
    hit: [
      ["shatter", 0.47, 1.32],
      ["sub", 0.37, 1.32],
      ["voltage", 0.19, 0.82, 0.04],
    ],
  },
  summon: {
    wind: [
      ["wraith", 0.37, 0.74, 0, 0.64],
      ["ring1", 0.34, 0.42, 0.03, 0.62],
    ],
    strike: [
      ["wraith", 0.64, 0.86],
      ["bless", 0.32, 0.71, 0.08, 0.89],
      ["sub", 0.33, 0.98],
    ],
    hit: [],
  },
  sweep: {
    wind: [
      ["shear", 0.46, 0.49],
      ["ring1", 0.29, 0.54, 0.047, 0.59],
    ],
    strike: [
      ["gale", 0.59, 1.49, 0, 0.58],
      ["pass2", 0.52, 0.61],
      ["edge2", 0.25, 0.59, 0.055],
      ["pass1", 0.36, 0.72, 0.086],
    ],
    hit: [
      ["slice2", 0.76, 0.66],
      ["tear", 0.49, 0.77],
      ["steel", 0.39, 0.68, 0.012],
      ["sub", 0.44, 1.1],
    ],
  },
  charge: {
    wind: [
      ["anvil", 0.32, 0.46, 0, 0.61],
      ["rattle", 0.37, 0.71, 0.13],
      ["gale", 0.36, 1.8, 0.2, 0.48],
    ],
    strike: [
      ["gale", 0.61, 1.39, 0, 0.59],
      ["rattle", 0.4, 0.85],
      ["sub", 0.32, 1.13],
    ],
    hit: [
      ["hard1", 0.72, 0.72],
      ["anvil", 0.31, 0.65, 0.012, 0.37],
      ["dropLeather", 0.39, 0.84],
    ],
  },
  spikes: {
    wind: [
      ["twigs", 0.47, 0.84],
      ["rock", 0.26, 0.68, 0, 0.65],
    ],
    strike: [
      ["heave", 0.67, 0.98],
      ["shatter", 0.44, 0.89, 0.044],
      ["sub", 0.51, 0.77],
    ],
    hit: [
      ["hard2", 0.54, 0.83],
      ["twigs", 0.46, 1.45],
      ["tear", 0.36, 0.9, 0.017],
    ],
  },
};
export function enemySound(
  kind: EnemyAttack,
  phase: "wind" | "strike" | "hit",
  x: number,
) {
  if (!ac || muted || document.hidden) return;
  const key = kind + phase,
    now = ac.currentTime;
  if (now - (throttled.get(key) ?? -1) < (phase === "wind" ? 0.15 : 0.065))
    return;
  throttled.set(key, now);
  const dst = channel(x - listener + 480);
  for (const [name, volume, rate, delay, release] of enemyCues[kind][phase])
    sample(dst, name, volume, rate, delay, release);
  const magic = kind === "orb" || kind === "summon";
  const large =
    kind === "captain" ||
    kind === "charge" ||
    kind === "spikes" ||
    kind === "sweep";
  if (phase === "wind") {
    if (magic) {
      tone(dst, 128, 322, 0.094, 0.74, "sine", 0, 0.42);
      tone(dst, 370, 2300, 0.27, 0.76, "noise", 0, 0.43);
    } else if (kind === "wolf") {
      for (const freq of [94, 143, 186])
        tone(dst, freq, freq * 0.57, 0.055, 0.26, "triangle", 0, 0.05);
      tone(dst, 560, 168, 0.57, 0.28, "noise", 0, 0.08);
    } else if (kind === "arrow")
      tone(dst, 320, 692, 0.051, 0.54, "triangle", 0, 0.36);
    else
      tone(
        dst,
        large ? 135 : 730,
        large ? 590 : 2800,
        large ? 0.36 : 0.18,
        large ? 0.49 : 0.28,
        "noise",
        0,
        large ? 0.24 : 0.08,
      );
  } else if (phase === "strike") {
    if (kind === "arrow") tone(dst, 480, 115, 0.15, 0.145, "triangle");
    if (magic) tone(dst, 415, 59, 0.16, 0.56, "sine");
    if (large) tone(dst, 101, 39, 0.32, 0.48, "sine");
    tone(dst, large ? 1020 : 4300, 170, 0.34, large ? 0.51 : 0.26, "noise");
  } else {
    tone(dst, large ? 124 : 182, 53, large ? 0.42 : 0.29, large ? 0.35 : 0.18);
    tone(dst, 3400, 550, 0.23, 0.14, "noise");
  }
}

export function sound(k: string, x = listener) {
  if (!ac || muted || document.hidden) return;
  if (ac.currentTime - (throttled.get(k) ?? -1) < (k === "step" ? 0.08 : 0.038))
    return;
  throttled.set(k, ac.currentTime);
  const dst = channel(x - listener + 480);
  const hit = (n: string, v: number, r = 1, d = 0) => sample(dst, n, v, r, d);
  const pitch = between(0.92, 1.08);
  const note = (
    f: number,
    end: number,
    v: number,
    len: number,
    kind: OscillatorType | "noise" = "sine",
    d = 0,
  ) => tone(dst, f * pitch, end * pitch, v, len, kind, d);
  if (k === "porcelain" || k === "wood" || k === "stone" || k === "chest") {
    if (k === "chest") {
      hit("metalLatch", 0.49, 0.88);
      hit("handleCoins2", 0.45, 1.07, 0.09);
      hit("bless", 0.22, 1.26, 0.09);
    } else if (k === "stone") {
      hit("rock", 0.48, 1.32);
      hit("crack2", 0.42, 0.65);
    } else if (k === "porcelain") {
      hit("shard1", 0.61, 0.77);
      hit("shard2", 0.35, 1.28, 0.08);
      hit("shard1", 0.15, 0.92, 0.21);
    } else {
      hit(pick(["crack1", "crack2"]), 0.57, 0.7);
      hit("chop", 0.53, 0.82);
      hit("dropLeather", 0.27, 1, 0.08);
    }
    note(970, 115, 0.17, 0.23, "noise");
    return;
  }
  if (k === "heal") {
    hit("bless", 0.46, 1.18);
    note(730, 1096, 0.08, 0.47);
    return;
  }
  if (k === "quake" || k === "roar" || k === "rush") {
    duck();
    if (k === "quake") {
      hit("rock", 0.85, 0.84);
      hit("hard2", 0.69, 0.69);
      hit("sub", 0.49, 1.03, 0.06);
    } else {
      hit("gale", 0.84, k === "roar" ? 0.64 : 1.3);
      hit("rock", 0.38, 0.84, 0.19);
    }
    note(163, 41, 0.4, 0.74);
    return;
  }
  if (k === "bell") {
    duck();
    for (const [freq, v] of [
      [97, 0.32],
      [193, 0.24],
      [288, 0.19],
      [422, 0.14],
      [584, 0.08],
      [881, 0.05],
    ]) {
      note(freq * 1.012, freq, v, 3.6);
      note(freq, freq * 0.997, v * 0.52, 2.6, "sine", 0.38);
    }
    hit("metalPot3", 0.21, 0.53);
    return;
  }
  if (k === "pickup") {
    hit("handleCoins2", 0.13, 1.5);
    note(1046, 1046, 0.07, 0.24);
    note(1568, 1568, 0.06, 0.3, "sine", 0.07);
    return;
  }
  if (k === "stream") {
    hit("cloth1", 0.18, 1.35);
    note(1010, 244, 0.17, 0.27, "noise");
    note(590, 1420, 0.07, 0.19, "sine", 0.04);
    return;
  }
  if (k === "menu") {
    note(920, 710, 0.1, 0.135);
    hit("metalClick", 0.08, 1.5);
    return;
  }
  if (k === "guard" || k === "parry") {
    const perfect = k === "parry";
    hit("ring2", 0.67, perfect ? 1.15 : 0.9);
    hit("steel", 0.39, perfect ? 1.3 : 0.89);
    hit("ring1", perfect ? 0.48 : 0.22, perfect ? 1.07 : 0.88, 0.012);
    if (!feedback.layers || !mixer.field) note(3030, 2700, 0.18, 0.21);
    if (perfect) {
      duck();
      hit("catch", 0.18, 1.4, 0.046);
      note(2100, 2110, 0.15, 0.77, "sine", 0.02);
      note(240, 62, 0.41, 0.34);
    }
    return;
  }
  // One pressure wave per cast, regardless of the number of targets.
  if (k === "inferno" || k === "tempest" || k === "fusion") {
    const both = k === "fusion";
    duck();
    if (k !== "tempest") {
      hit("ignite", both ? 0.64 : 0.95, 0.91);
      hit("roar", both ? 0.31 : 0.5, 0.82, 0.034);
      hit("cinders", 0.45, 1.06, 0.39);
      hit("flare2", both ? 0.29 : 0.54, 1.26, 0.012);
      note(750, 130, 0.42, 1.16, "noise", 0.025);
    }
    if (k !== "inferno") {
      const delay = both ? 0.115 : 0;
      hit("clap", 0.94, both ? 0.87 : 1, delay);
      hit("roll", 0.68, 0.95, delay + 0.13);

      for (const d of [0, 0.08, 0.21])
        note(7300, 440, 0.33, 0.18, "noise", delay + d);
    }
    hit("sub", both ? 0.59 : 0.4, both ? 0.77 : 1, 0.026);
    note(k === "inferno" ? 124 : 94, 36, 0.51, both ? 1.1 : 0.68);
    return;
  }
  if (["heavy", "hurt", "boom", "land"].includes(k)) {
    const big = k === "boom",
      hard = big || k === "heavy" || k === "land";
    const rate = k === "land" ? 0.77 : k === "hurt" ? 0.92 : 1;
    const take = 1 + Math.floor(Math.random() * 5);
    // Transient on contact, body a few milliseconds later, then debris and tail.
    hit((hard ? "hard" : "light") + take, hard ? 0.79 : 0.7, rate);
    hit(
      k === "hurt" ? "dropLeather" : k === "land" ? "bookClose" : "chop",
      hard ? 0.44 : 0.29,
      hard ? 0.79 : 1.08,
      0.008,
    );
    note(
      hard ? 137 : 214,
      hard ? 42 : 68,
      hard ? 0.52 : 0.27,
      hard ? 0.36 : 0.17,
    );
    note(5100, 390, hard ? 0.28 : 0.21, hard ? 0.22 : 0.13, "noise");
    if (k !== "land" && k !== "hurt") {
      hit(
        pick(["metalPot1", "metalPot2", "metalPot3"]),
        hard ? 0.24 : 0.14,
        hard ? 0.84 : 1.49,
        0.017,
      );
      hit(
        pick(["crack1", "crack2"]),
        hard ? 0.27 : 0.12,
        hard ? 0.78 : 1.25,
        0.025,
      );
    }
    if (hard) {
      if (k !== "land") duck();
      hit("sub", big ? 0.6 : 0.27, big ? 0.86 : 1.48, 0.019);
      hit("hard" + ((take % 5) + 1), 0.26, 0.71, 0.039);
    }
    if (big) {
      hit("blast", 0.53, 0.89, 0.033);
      hit("rock", 0.38, 1.07, 0.09);
    }
    return;
  }
  if (k === "win") {
    hit("bless", 0.37, 0.93);
    [293, 440, 587, 880].forEach((f, i) =>
      tone(dst, f, f, 0.1, 1.8, "sine", i * 0.15),
    );
    return;
  }
  if (k === "resonance") {
    sample(dst, "ignite", 0.45, 1.3, 0.035, 0.39);
    sample(dst, "sizzle", 0.38, 1.04, 0.06, 0.38);
    note(121, 42, 0.42, 0.41);
    return;
  }
  if (k === "kindle" || k === "leader") {
    // Two lighter cues before the shared finishing blow.
    if (k === "kindle") hit("ignite", 0.77, 1.18);
    else sample(dst, "clap", 0.51, 1.32, 0, 0.46);
    note(k === "kindle" ? 960 : 6800, 120, 0.33, 0.46, "noise");
    note(125, 46, 0.31, 0.34);
    return;
  }
  if (k === "charge" || k === "emberCharge" || k === "staticCharge") {
    if (k === "emberCharge") sample(dst, "cinders", 0.34, 1.34, 0, 0.48);
    if (k === "staticCharge")
      for (const d of [0.04, 0.18, 0.28, 0.34, 0.38])
        note(6800, 860, 0.26, 0.074, "noise", d);
    duck();
    hit("gale", 0.3, 1.68);
    tone(dst, 180, 3900, 0.46, 0.52, "noise", 0, 0.42);
    tone(dst, 52, 128, 0.19, 0.53, "sine", 0, 0.39);
    return;
  }
  if (k === "step") {
    hit("footstep0" + Math.floor(Math.random() * 10), 0.15);
    note(440, 82, 0.075, 0.1, "noise");
    return;
  }
  if (k === "dash" || k === "jump") {
    if (k === "dash") hit("gale", 0.26, 2.21);
    hit(pick(["cloth1", "cloth2", "cloth3", "cloth4"]), 0.45);
    hit(pick(["clothBelt", "clothBelt2"]), 0.21, 1.4);
  } else if (k === "raise") {
    hit(pick(["drawKnife1", "drawKnife2"]), 0.48, 0.83);
    hit(pick(["beltHandle1", "beltHandle2"]), 0.16);
  } else {
    hit(pick(["knifeSlice", "knifeSlice2"]), 0.54, k === "swift" ? 1.62 : 0.95);
    hit("cloth3", 0.24, 1.21, 0.013);
  }
  note(5900, 200, 0.16, k === "swift" ? 0.13 : 0.24, "noise");
  note(640, 80, 0.066, 0.17);
}
export function unlock() {
  if (ac) {
    if (ac.state === "suspended") void ac.resume();
    return;
  }
  ac = new AudioContext();
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 5;
  comp.attack.value = 0.003;
  comp.release.value = 0.15;
  master = ac.createGain();
  master.gain.value = muted ? 0 : 0.64;
  master.connect(comp).connect(ac.destination);
  mixer = initMusic(ac, master);
  noise = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate);
  const a = noise.getChannelData(0);
  for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  void audioBytes("foley")
    .then(async (data) => {
      if (data) {
        foley = await ac.decodeAudioData(data);
        loaded = true;
      }
    })
    .catch(() => console.warn("Foley unavailable, synthetic fallback active"));
}
for (const event of ["pointerdown", "keydown"])
  window.addEventListener(event, unlock, { once: true });

document.addEventListener("visibilitychange", () => {
  if (ac)
    master.gain.setTargetAtTime(
      document.hidden || muted ? 0 : 0.64,
      ac.currentTime,
      0.03,
    );
});
