// FFmpeg, plus the raw downloads described in docs/audio.md.
import { execFileSync } from "node:child_process";
import { writeFileSync, copyFileSync } from "node:fs";
import { join } from "node:path";
const root = process.argv[2];
const rate = 32000,
  out = [],
  index = {};
let samples = 0;
function normalize(a, loop) {
  let peak = 0.00001;
  for (const v of a) peak = Math.max(peak, Math.abs(v));
  if (loop) {
    // Crossfade head into tail and rotate. Loop endpoints are adjacent samples.
    const overlap = Math.min(rate, Math.floor(a.length / 5));
    for (let i = 0; i < overlap; i++) {
      const u = (i / overlap) * Math.PI * 0.5;
      a[a.length - overlap + i] =
        a[a.length - overlap + i] * Math.cos(u) + a[i] * Math.sin(u);
    }
    a = a.subarray(overlap);
  } else {
    const at = Math.max(
      0,
      a.findIndex((v) => Math.abs(v) > peak * 0.085) - Math.floor(rate * 0.008),
    );
    a = a.subarray(at);
  }
  const buf = Buffer.alloc(a.length * 2);
  for (let i = 0; i < a.length; i++) {
    const fade = loop ? 1 : Math.min(1, i / 30, (a.length - 1 - i) / 800);
    buf.writeInt16LE(
      Math.round(
        Math.max(-1, Math.min(1, (a[i] / peak) * 0.88 * fade)) * 32767,
      ),
      i * 2,
    );
  }
  return buf;
}
function add(
  key,
  source,
  limit = 4,
  loop = false,
  start = 0,
  filter = "highpass=f=32",
) {
  const bytes =
    typeof source === "string"
      ? execFileSync(
          "ffmpeg",
          [
            "-v",
            "error",
            "-ss",
            String(start),
            "-i",
            join(root, source),
            "-t",
            String(limit),
            "-af",
            filter,
            "-ar",
            String(rate),
            "-ac",
            "1",
            "-f",
            "f32le",
            "-",
          ],
          { maxBuffer: 4e6 },
        )
      : Buffer.from(source.buffer);
  const data = normalize(
    new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4),
    loop,
  );
  index[key] = [samples / rate, data.length / 2 / rate];
  out.push(data, Buffer.alloc(320));
  samples += data.length / 2 + 160;
}
const combat = {
  light1:
    "01_combat_melee/impact_punch_medium_000_48kHz_16bit_0.36s_bd322da3_s02.wav",
  light2:
    "01_combat_melee/impact_punch_medium_001_48kHz_16bit_0.35s_bfeb7339_s02.wav",
  light3:
    "01_combat_melee/impact_punch_medium_002_48kHz_16bit_0.42s_212c5895_s02.wav",
  light4:
    "01_combat_melee/impact_punch_medium_003_48kHz_16bit_0.36s_a434f34d_s02.wav",
  light5:
    "01_combat_melee/impact_punch_medium_004_48kHz_16bit_0.44s_0fa50bbe_s02.wav",
  hard1:
    "01_combat_melee/impact_punch_heavy_000_48kHz_16bit_0.65s_8fb58ba7_s02.wav",
  hard2:
    "01_combat_melee/impact_punch_heavy_001_48kHz_16bit_0.54s_fb104b0a_s02.wav",
  hard3:
    "01_combat_melee/impact_punch_heavy_002_48kHz_16bit_0.46s_565485a1_s02.wav",
  hard4:
    "01_combat_melee/impact_punch_heavy_003_48kHz_16bit_0.47s_2546df80_s02.wav",
  hard5:
    "01_combat_melee/impact_punch_heavy_004_48kHz_16bit_0.54s_b437d453_s02.wav",
  shard1: "03_explosions_destruction/BreakGlass_01_s01.wav",
  shard2: "03_explosions_destruction/BreakGlass_02_s01.wav",
  crack1: "03_explosions_destruction/Break_01_s01.wav",
  crack2: "03_explosions_destruction/Break_02_s01.wav",
  blast:
    "03_explosions_destruction/explosion_crunch_000_48kHz_16bit_0.78s_e875be4e_s04.wav",
  sub: "03_explosions_destruction/low_frequency_explosion_001_48kHz_16bit_1s_a63b8c61_s04.wav",
  rock: "04_magic_spells/Earth Spell Impact 2_s07.wav",
  snap: "04_magic_spells/ElectroZap_s01.wav",
  flare1: "04_magic_spells/Fire Spell Impact 1_s06.wav",
  flare2: "04_magic_spells/Fire Spell Impact 5_s06.wav",
  bless: "04_magic_spells/Healing Spell Impact 10_s08.wav",

  gale: "04_magic_spells/Wind Spell Impact 1_s07.wav",
};
for (const [key, file] of Object.entries(combat)) add(key, file);
for (const k of ["birdNight", "frog", "cricket2"])
  add(k, "birdsCrickets/" + k + ".wav");
add("river", "park_ambience_river.wav", 7, true);
add("birds", "park_ambience_birds.wav", 7.5, true);
let seed = 401;
const random = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
// Clustered, high-passed noise discharges followed by a soft rumble.
const arc = new Float32Array(rate * 1.32);
for (const [at, strength] of [
  [0, 1],
  [0.016, 0.72],
  [0.059, 0.58],
  [0.083, 0.34],
  [0.19, 0.46],
  [0.24, 0.47],
  [0.45, 0.28],
  [0.65, 0.14],
]) {
  let lp = 0,
    sub = 0;
  const offset = Math.round(at * rate);
  for (let i = 0; i < arc.length - offset; i++) {
    const t = i / rate,
      raw = random() * 2 - 1;
    lp += (raw - lp) * 0.65;
    sub += (lp - sub) * 0.042;
    arc[i + offset] +=
      strength *
      ((raw - lp) * Math.exp(-68 * t) +
        lp * 0.5 * Math.exp(-32 * t) +
        sub * 1.5 * Math.exp(-7 * t));
  }
}
add("arc", arc);
for (const name of ["wind", "embers"]) {
  const a = new Float32Array(rate * 13);
  let low = 0,
    mid = 0,
    deep = 0,
    crackle = 0;
  for (let i = 0; i < a.length; i++) {
    const t = i / rate,
      hiss = random() * 2 - 1;
    mid += (hiss - mid) * 0.36;
    low += (mid - low) * 0.057;
    deep += (low - deep) * 0.019;
    if (random() < 0.00026) crackle = 0.2 + random() ** 3;
    crackle *= 0.994;
    a[i] =
      name === "wind"
        ? (low - deep + 0.08 * (mid - low)) *
          (0.62 +
            0.18 * Math.sin(1.7 * t) +
            0.14 * Math.cos(3.25 * t) +
            0.06 * Math.sin(17 * t))
        : (deep + 0.16 * low + 0.018 * hiss + mid * crackle) *
          (0.87 + 0.11 * Math.sin(4 * t));
  }
  add(name, a, 13, true);
}
// Tinysized CC0. Isolate the passing air, short cutting transients and ringing
// metal separately. Trim secondary knocks so a single hit reads as one stroke.
const blades = [
  ["pass1", "tube-plastic-whoosh-01.wav", 0, 0.205, 110],
  ["pass2", "tube-plastic-whoosh-02.wav", 0, 0.195, 110],
  ["slice1", "seax-unsheathe-01.wav", 0.056, 0.22, 140],
  ["slice2", "seax-unsheathe-02.wav", 0.108, 0.215, 140],
  ["tear", "knife-unsheathe-02.wav", 0.156, 0.156, 235],
  ["edge1", "handsaw-knife-scrape-01.wav", 0.373, 0.235, 440],
  ["edge2", "handsaw-knife-scrape-02.wav", 0.21, 0.2, 440],
  ["shear", "metal-knife-scrape-01.wav", 0.416, 0.34, 425],
  ["steel", "sword-clash-03.wav", 0.204, 0.285, 265],
  ["catch", "sword-clash-05.wav", 0.014, 0.35, 220],
  ["ring1", "sword-clash-01.wav", 0, 0.64, 160],
  ["ring2", "sword-clash-04.wav", 0, 0.37, 160],
];
for (const [key, file, start, length, hz] of blades)
  add(key, "sfx-cc0/" + file, length, false, start, "highpass=f=" + hz);
// CC0 field recordings. Keep the first pressure wave and let the tails
// decay independently of the short combat samples.
add(
  "ignite",
  "elements/186374_2421128-hq.mp3",
  1.45,
  false,
  1.06,
  "highpass=f=36,afade=t=out:st=0.55:d=0.88",
);
add(
  "roar",
  "elements/483313_2524442-hq.mp3",
  2,
  false,
  0.55,
  "highpass=f=55,lowpass=f=5600,afade=t=in:d=0.10,afade=t=out:st=0.55:d=1.43",
);
add(
  "cinders",
  "elements/fire-1.wav",
  2.32,
  false,
  0,
  "highpass=f=460,afade=t=out:st=0.9:d=1.4",
);
add(
  "clap",
  "elements/570351_9786444-hq.mp3",
  2.65,
  false,
  2.74,
  "highpass=f=35,afade=t=out:st=1:d=1.62",
);
add(
  "roll",
  "elements/347853_57789-hq.mp3",
  3,
  false,
  0.95,
  "highpass=f=32,lowpass=f=2400,afade=t=out:st=1.2:d=1.78",
);

// Short elemental attacks from lentikula's Basic Spell Impacts (CC0).
// Separate the build-up from the strike so the latter follows the hit frame.
add(
  "fireRush",
  "04_magic_spells/Fire Spell Impact 3_s06.wav",
  0.93,
  false,
  0.21,
  "highpass=f=75,afade=t=out:st=0.45:d=0.46",
);
add(
  "voltage",
  "04_magic_spells/Lightning Spell Impact 1_s06.wav",
  0.42,
  false,
  0.028,
  "highpass=f=630,lowpass=f=8800,afade=t=out:st=0.31:d=0.10",
);
add(
  "sparkGap",
  "04_magic_spells/Lightning Spell Impact 2_s06.wav",
  0.74,
  false,
  0.935,
  "highpass=f=110,afade=t=out:st=0.22:d=0.51",
);
add(
  "sizzle",
  "04_magic_spells/Lightning Spell Impact 2_s06.wav",
  0.47,
  false,
  0.215,
  "highpass=f=700,lowpass=f=10000,afade=t=out:st=0.30:d=0.16",
);

// Enemy cues. Keep a short transient for contact and separate longer
// textures for the approach. All are CC0 from the existing local packs.
const enemyFoley = [
  ["feathers", "arrow-feathers-01.wav", 0.48, 250],
  ["tension", "quiver-leather-squeeze-01.wav", 0.43, 95],
  ["whistle", "tin-whistle-whoosh-01.wav", 0.48, 200],
  ["anvil", "metal-hammer-hit-02.wav", 0.86, 100],
  ["twigs", "wood-twigs-break-02.wav", 0.75, 110],
  ["rip", "cover-paper-tear-01.wav", 0.74, 120],
  ["rattle", "handcuffs-metal-lock-01.wav", 0.55, 135],
];
for (const [key, file, length, hz] of enemyFoley)
  add(key, "sfx-cc0/" + file, length, false, 0, "highpass=f=" + hz);
add(
  "heave",
  "04_magic_spells/Earth Spell Impact 1_s07.wav",
  1.23,
  false,
  0.18,
  "highpass=f=46,afade=t=out:st=0.62:d=0.59",
);
add(
  "wraith",
  "04_magic_spells/Plant Spell Impact 2_s07.wav",
  1.52,
  false,
  0,
  "highpass=f=88,afade=t=out:st=0.87:d=0.63",
);
add(
  "shatter",
  "04_magic_spells/Ice Spell Impact 1_s06.wav",
  0.94,
  false,
  0.24,
  "highpass=f=145,afade=t=out:st=0.47:d=0.45",
);

execFileSync(
  "ffmpeg",
  [
    "-v",
    "error",
    "-y",
    "-f",
    "s16le",
    "-ar",
    String(rate),
    "-ac",
    "1",
    "-i",
    "-",
    "public/audio/field.wav",
  ],
  { input: Buffer.concat(out) },
);
writeFileSync("src/field.json", JSON.stringify(index, null, 2) + "\n");
copyFileSync(join(root, "menu_1.mp3"), "public/audio/menu.mp3");
execFileSync("ffmpeg", [
  "-v",
  "error",
  "-y",
  "-i",
  join(root, "dark_place.ogg"),
  "-ar",
  "32000",
  "-b:a",
  "112k",
  "public/audio/shadow.mp3",
]);
