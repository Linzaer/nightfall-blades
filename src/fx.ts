import { bossSweep, threats, type Threats } from "./enemy";
import * as splash from "pixelfx/fx/water/splash";
import * as ripples from "pixelfx/fx/water/ripples";
import * as bubbles from "pixelfx/fx/water/bubbles";
import * as mist from "pixelfx/fx/weather/fog";
import * as bugs from "pixelfx/fx/weather/fireflies";
import * as autumn from "pixelfx/fx/weather/falling-leaves";
import * as stars from "pixelfx/fx/weather/shooting-stars";
import * as bat from "pixelfx/fx/critters/bat";
import * as butterfly from "pixelfx/fx/critters/butterfly";
import * as bird from "pixelfx/fx/critters/bird";
import * as wisp from "pixelfx/fx/critters/wisp";
import * as frog from "pixelfx/fx/critters/frog";
import * as chest from "pixelfx/fx/pickups/chest-open";
import * as collect from "pixelfx/fx/pickups/collect-burst";
import * as loot from "pixelfx/fx/pickups/loot-beam";
import * as xp from "pixelfx/fx/pickups/xp-orb";
import * as toxin from "pixelfx/fx/nature/poison-cloud";
import * as spike from "pixelfx/fx/nature/earth-spike";
import * as thorns from "pixelfx/fx/nature/thorns";
import * as root from "pixelfx/fx/nature/root-snare";
import * as spore from "pixelfx/fx/nature/spore-burst";
import * as voidOrb from "pixelfx/fx/shadow/void-orb";
import * as tendrils from "pixelfx/fx/shadow/shadow-tendrils";
import * as claw from "pixelfx/fx/melee/claw-swipe";
import * as hammer from "pixelfx/fx/melee/hammer-smash";
import * as sweep from "pixelfx/fx/melee/spear-sweep";
import * as campfire from "pixelfx/fx/fire/campfire";
import * as meteor from "pixelfx/fx/fire/meteor";
import * as torch from "pixelfx/fx/fire/torch";
import * as shield from "pixelfx/fx/holy/divine-shield";
import * as coin from "pixelfx/fx/ui/coin-collect";
import * as confetti from "pixelfx/fx/ui/confetti";
import * as barrel from "pixelfx/fx/explosions/barrel-explosion";
import * as arrow from "pixelfx/fx/projectiles/arrow";
import * as drop from "pixelfx/fx/spawn/coin-drop";
import {
  painterFor,
  createFrame,
  createFx,
  composite,
  clearFrame,
} from "pixelfx";
import * as slash from "pixelfx/fx/melee/sword-slash";
import * as double from "pixelfx/fx/melee/double-slash";
import * as heavy from "pixelfx/fx/melee/heavy-cleave";
import * as lift from "pixelfx/fx/melee/uppercut";
import * as spark from "pixelfx/fx/impacts/hit-spark";
import * as block from "pixelfx/fx/impacts/shield-block";
import * as parry from "pixelfx/fx/impacts/parry";
import * as dust from "pixelfx/fx/impacts/heavy-landing";
import * as fire from "pixelfx/fx/fire/flame-pillar";
import * as ring from "pixelfx/fx/fire/fire-ring";
import * as bolt from "pixelfx/fx/lightning/lightning-strike";
import * as zap from "pixelfx/fx/lightning/zap-hit";
import * as burst from "pixelfx/fx/lightning/thunderclap";
import * as death from "pixelfx/fx/spawn/poof";
import * as heal from "pixelfx/fx/holy/heal-aoe";
import * as boom from "pixelfx/fx/explosions/big-explosion";
import * as crit from "pixelfx/fx/impacts/crit-hit";
import * as slam from "pixelfx/fx/impacts/ground-slam";
import * as blunt from "pixelfx/fx/impacts/blunt-hit";
import * as spin from "pixelfx/fx/melee/spin-slash";
import * as stab from "pixelfx/fx/melee/thrust";
import * as flurry from "pixelfx/fx/melee/dagger-flurry";
import * as reap from "pixelfx/fx/melee/scythe-reap";
import * as dirt from "pixelfx/fx/explosions/dirt-explosion";
import * as implosion from "pixelfx/fx/explosions/implosion";
import * as plasma from "pixelfx/fx/explosions/plasma-explosion";
import * as small from "pixelfx/fx/explosions/small-explosion";
import * as tornado from "pixelfx/fx/fire/fire-tornado";
import * as arc from "pixelfx/fx/lightning/spark-arc";
import * as chargeUp from "pixelfx/fx/lightning/charge-up";
import * as storm from "pixelfx/fx/lightning/storm-cloud";
import * as hex from "pixelfx/fx/shadow/hex-sigil";
import * as shade from "pixelfx/fx/shadow/shadow-flames";
import * as magic from "pixelfx/fx/arcane/magic-circle-cast";
import * as runes from "pixelfx/fx/arcane/rune-circle";
import * as mana from "pixelfx/fx/arcane/mana-burst";
import * as petals from "pixelfx/fx/holy/feather-burst";
import * as bloom from "pixelfx/fx/nature/healing-bloom";
import * as quake from "pixelfx/fx/nature/quake";
import * as portal from "pixelfx/fx/spawn/spawn-portal";
import * as leaves from "pixelfx/fx/nature/leaf-storm";
import { fireWave, discharge } from "./ultimate";
import { fireCrest, boltDash, resonance } from "./skill";
import * as smite from "pixelfx/fx/holy/smite";
import * as pillar from "pixelfx/fx/holy/holy-pillar";
import * as halo from "pixelfx/fx/holy/halo";
import * as spirit from "pixelfx/fx/fire/spirit-flame";
import * as icicles from "pixelfx/fx/ice/icicle-fall";
import * as crystal from "pixelfx/fx/ice/ice-crystal";
import * as frost from "pixelfx/fx/ice/frost-nova";
import * as flakes from "pixelfx/fx/ice/snowflake-burst";
import * as lance from "pixelfx/fx/ice/ice-lance";
import * as iceBurst from "pixelfx/fx/ice/ice-shatter";
import * as iceSpikes from "pixelfx/fx/ice/ice-spikes";
import * as inferno from "pixelfx/fx/fire/fire-breath";
import * as darkBurst from "pixelfx/fx/shadow/dark-explosion";
import * as singularity from "pixelfx/fx/shadow/black-hole";
import * as soul from "pixelfx/fx/shadow/necro-skulls";
import * as hands from "pixelfx/fx/shadow/grasping-hands";
import * as gateRift from "pixelfx/fx/arcane/portal";
import * as sunburst from "pixelfx/fx/holy/sunburst";
import * as curse from "pixelfx/fx/shadow/curse";
import * as fall from "pixelfx/fx/arcane/star-fall";
export const modules = {
  smite,
  pillar,
  halo,
  spirit,
  icicles,
  crystal,
  frost,
  flakes,
  lance,
  iceBurst,
  iceSpikes,
  inferno,
  darkBurst,
  singularity,
  soul,
  hands,
  gateRift,
  sunburst,
  curse,
  fall,
  bossSweep,
  fireCrest,
  resonance,
  boltDash,
  chargeUp,
  fireWave,
  discharge,
  splash,
  ripples,
  bubbles,
  mist,
  bugs,
  autumn,
  stars,
  bat,
  butterfly,
  bird,
  wisp,
  frog,
  chest,
  collect,
  loot,
  xp,
  toxin,
  spike,
  thorns,
  root,
  spore,
  voidOrb,
  tendrils,
  claw,
  hammer,
  sweep,
  campfire,
  meteor,
  torch,
  shield,
  coin,
  confetti,
  barrel,
  arrow,
  drop,
  crit,
  slam,
  blunt,
  spin,
  stab,
  flurry,
  reap,
  dirt,
  implosion,
  plasma,
  small,
  tornado,
  arc,
  storm,
  hex,
  shade,
  magic,
  runes,
  mana,
  petals,
  bloom,
  quake,
  portal,
  leaves,
  slash,
  double,
  heavy,
  lift,
  spark,
  block,
  parry,
  dust,
  fire,
  ring,
  bolt,
  zap,
  burst,
  death,
  heal,
  boom,
};
export const palettes = [
  ["#521025", "#b71812", "#ff4b18", "#ffb13f", "#fff2a7", "#fff"],
  ["#121256", "#1540cc", "#158eff", "#4beaff", "#d0ffff", "#fff"],
  ["#210c46", "#6b1aaf", "#ac36f2", "#df73ff", "#ffdfff", "#fff"],
];
export type Effect = keyof typeof modules;
type Instance = {
  fx: ReturnType<typeof createFx>;
  key: Effect;
  back: boolean;
  speed: number;
  life: number;
  stagger?: boolean;
  sky?: { canvas: HTMLCanvasElement; tick: number };
};
const behind = new Set<Effect>([
  "smite",
  "pillar",
  "halo",
  "spirit",
  "icicles",
  "crystal",
  "frost",
  "flakes",
  "lance",
  "iceBurst",
  "iceSpikes",
  "inferno",
  "darkBurst",
  "singularity",
  "soul",
  "hands",
  "gateRift",
  "sunburst",
  "curse",
  "fall",
  "fireCrest",
  "resonance",
  "boltDash",
  "chargeUp",
  "fireWave",
  "discharge",
  "splash",
  "ripples",
  "bubbles",
  "mist",
  "bugs",
  "autumn",
  "stars",
  "bat",
  "butterfly",
  "bird",
  "wisp",
  "frog",
  "chest",
  "loot",
  "xp",
  "toxin",
  "spike",
  "thorns",
  "root",
  "spore",
  "voidOrb",
  "tendrils",
  "campfire",
  "meteor",
  "torch",
  "shield",
  "barrel",
  "drop",
  "bolt",
  "ring",
  "fire",
  "burst",
  "slam",
  "dirt",
  "tornado",
  "storm",
  "hex",
  "magic",
  "shade",
  "runes",
  "implosion",
  "bloom",
  "quake",
  "portal",
  "leaves",
  "heal",
  "plasma",
  "boom",
  "dust",
  "small",
  "death",
  "petals",
  "mana",
]);
// Advance to the contact pose on the same beat as damage. Startup is animated by the fighter.
const contact: Partial<Record<Effect, number>> = {
  claw: 0.064,
  sweep: 0.1,
  hammer: 0.15,
  slash: 0.06,
  heavy: 0.335,
  lift: 0.076,
  double: 0.06,
  stab: 0.07,
  spin: 0.17,
  reap: 0.14,
  flurry: 0.05,
  bolt: 0.76,
  ring: 0.32,
  fire: 0.55,
  burst: 0.12,
};
export const ultimateWind = 0.23;
function weatherMask(bottom: number) {
  const mask = new Float32Array(320 * 180);
  for (let y = 0; y < 180; y++) {
    const vertical = Math.min(1, y / 15, (179 - y) / bottom);
    for (let x = 0; x < 320; x++) {
      const edge = Math.min(vertical, x / 36, (319 - x) / 36);
      mask[y * 320 + x] = edge * edge * (3 - 2 * edge);
    }
  }
  return mask;
}
const meadowMask = weatherMask(42),
  skyMask = weatherMask(18);
export class Effects {
  slope = (x: number) => 0;
  frame = createFrame(600, 270);
  buffer = document.createElement("canvas");
  image = new ImageData(600, 270);
  active: Instance[] = [];
  readonly enabled = true;
  constructor() {
    this.buffer.width = 600;
    this.buffer.height = 270;
  }
  add(
    key: Effect,
    x: number,
    y: number,
    dir = 1,
    color = -1,
    age = contact[key] ?? 0,
  ) {
    if (this.active.length >= 32) this.active.shift();
    const fx = createFx(modules[key], {
      ...(key === "tornado" ? { height: 125 } : {}),
      ...(key === "chargeUp" ? { charge: ultimateWind * 2.25 } : {}),
      ...(key === "burst" ||
      key === "chargeUp" ||
      key === "halo" ||
      key === "curse"
        ? {
            actor: {
              mask: { w: 0, h: 0 },
              w: 0,
              h: 0,
              x: 0,
              y: key === "curse" ? -58 : 0,
            },
          }
        : {}),
      x: x / 2,
      y: (y - this.slope(x)) / 2,
      flip: dir < 0,
      seed: Math.floor(Math.random() * 1000),
      ...(color >= 0 ? { palette: palettes[color] } : {}),
    });
    if (age) fx.update(age);
    const life =
      key === "arc"
        ? 0.18
        : key === "shade"
          ? 0.65
          : key === "leaves"
            ? 0.65
            : key === "runes"
              ? 1.45
              : 1.05;
    this.active.push({
      key,
      fx,
      back: behind.has(key),
      // Two players entering a passage produce two banks on the same tick.
      stagger:
        key === "mist" &&
        this.active.some((e) => e.key === "mist" && e.fx.t === 0),
      speed: fx.meta.loop ? 1 : fx.meta.duration > 2 ? 2.25 : 1.46,
      life,
    });
    return fx;
  }
  dash(
    x: number,
    y: number,
    dir: number,
    targets: { x: number; y: number; z: number }[],
    direct: number,
  ) {
    const fx = this.add("boltDash", x, y - 64, dir);
    fx.options.direct = direct;
    fx.options.nodes = targets.map((f) => ({
      x: (f.x / 2 - fx.options.x) * dir,
      y: (f.y - f.z - this.slope(f.x) - 58) / 2 - fx.options.y,
    }));
  }
  lightning(x: number, y: number, targets: { x: number; y: number }[]) {
    const fx = this.add("discharge", x, y);
    const nodes = [
      { x: 0, y: -32 },
      ...targets.slice(0, 8).map((f) => ({
        x: f.x / 2 - fx.options.x,
        y: (f.y - this.slope(f.x) - 58) / 2 - fx.options.y,
      })),
    ];
    fx.options.nodes = nodes.sort((a, b) => a.x - b.x);
  }
  step(dt: number) {
    for (const e of this.active) {
      e.fx.update(dt * e.speed);
      if (e.fx.meta.loop && (e.life -= dt) <= 0) e.fx.stop();
    }
    this.active = this.active.filter((e) => !e.fx.done());
  }
  // PixelFX weather is authored as a 320 × 180 scene. Keep its local
  // matte and fade separate so they never tint the world or other effects.
  private sky = createFrame(320, 180);
  private skyImage = new ImageData(320, 180);
  private weather(ctx: CanvasRenderingContext2D, e: Instance) {
    const { key, fx } = e;
    const ox = Math.round(fx.options.x) - fx.meta.origin[0],
      oy = Math.round(fx.options.y) - fx.meta.origin[1];
    // Only the weather texture runs at its authored rate. Keep camera,
    // opacity and combat in sync with every display frame.
    if (!fx.t) return;
    // Alternate the two fog updates on a 60 Hz display, including initial noise generation.
    const tick = Math.floor(fx.t * fx.meta.fps + (e.stagger ? 0 : 0.5) + 1e-7);
    if (e.stagger && tick === 0) return;
    if (!e.sky) {
      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 180;
      e.sky = { canvas, tick: -1 };
    }
    const sky = e.sky;
    if (sky.tick !== tick) {
      const frame = this.sky;
      frame.ox = ox;
      frame.oy = oy;
      clearFrame(frame);
      const meadow = key === "bugs" || key === "autumn";
      fx.draw(frame, meadow ? "front" : undefined);
      const rgba = this.skyImage.data;
      composite(frame, rgba, null, 0.7);
      const mask = meadow ? meadowMask : skyMask;
      for (let i = 0; i < mask.length; i++) rgba[i * 4 + 3] *= mask[i];
      sky.canvas.getContext("2d")!.putImageData(this.skyImage, 0, 0);
      sky.tick = tick;
    }
    ctx.save();
    ctx.globalAlpha = 0.84 * Math.min(1, fx.t / 0.32);
    ctx.drawImage(sky.canvas, ox * 2, oy * 2, 640, 360);
    ctx.restore();
  }
  draw(ctx: CanvasRenderingContext2D, back?: boolean, battle?: Threats) {
    const showThreats =
      battle &&
      (back
        ? battle.foes.some((f) => f.hp && (f.wind > 0 || f.charge > 0))
        : battle.shots.length > 0);
    if (
      !this.enabled ||
      (!showThreats &&
        !this.active.some((e) => back === undefined || e.back === back))
    )
      return;
    let painted = false;
    for (const e of this.active) {
      if (back !== undefined && back !== e.back) continue;
      if (["bugs", "autumn", "mist", "stars"].includes(e.key))
        this.weather(ctx, e);
      else {
        if (!painted) clearFrame(this.frame);
        e.fx.draw(this.frame);
        painted = true;
      }
    }
    if (showThreats) {
      if (!painted) clearFrame(this.frame);
      threats(painterFor(this.frame), battle, this.slope, !!back);
    }
    if (!painted && !showThreats) return;
    composite(this.frame, this.image.data, null, back ? 0.6 : 0.8);
    this.buffer.getContext("2d")!.putImageData(this.image, 0, 0);
    ctx.save();
    ctx.globalAlpha = back ? 0.84 : 0.96;
    ctx.drawImage(this.buffer, this.frame.ox * 2, 0, 1200, 540);
    ctx.restore();
  }
}
