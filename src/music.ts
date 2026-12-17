import { themes } from "./chapter";
import field from "./field.json";
import { mix } from "./feedback";

const tracks = [
  "menu",
  "trail",
  "duel",
  "siege",
  "shadow",
  "temple",
  "summit",
  "forge",
  "eclipse",
] as const;
type Track = (typeof tracks)[number];
type Bed = Track | "wind" | "river" | "embers" | "birds";
type Bus = keyof typeof mix;
type Scene =
  | "menu"
  | "story"
  | "explore"
  | "combat"
  | "elite"
  | "boss"
  | "rage"
  | "pause"
  | "result";
type SoundFile = Track | "field" | "foley";
export function audioBytes(name: SoundFile) {
  const inline = getComputedStyle(document.documentElement)
    .getPropertyValue("--" + name)
    .trim();
  const path =
    name === "foley"
      ? "./foley.wav"
      : "./audio/" + name + (name === "field" ? ".wav" : ".mp3");
  return fetch(inline ? inline.slice(4, -1).replaceAll('"', "") : path)
    .then((r) => {
      if (!r.ok) throw Error(path);
      return r.arrayBuffer();
    })
    .catch(() => null);
}
export let audioReady = false;
let scene: Scene = "menu",
  zone = 0,
  section = 0;
let mixer: Mixer | undefined;
export function scoreMode(mode: Scene, area = 0, part = 0) {
  section = part;
  scene = mode;
  zone = area;
  mixer?.refresh();
}
export function initMusic(ac: AudioContext, master: GainNode) {
  mixer = new Mixer(ac, master);
  return mixer;
}
const soundscapes = [
  // wind, stream, embers, birds, ominous drone
  [0.24, 0.015, 0, 0.12, 0.08],
  [0.12, 0.37, 0, 0.09, 0.035],
  [0.35, 0.035, 0, 0.03, 0.3],
  [0.17, 0, 0.39, 0.012, 0.38],
  [0.39, 0, 0.22, 0, 0.48],
];
class Mixer {
  buses: Record<Bus, GainNode>;
  beds = new Map<Bed, GainNode>();
  field?: AudioBuffer;
  duck: GainNode;
  private signature = "";
  private nextCall = 0;
  constructor(
    public ac: AudioContext,
    master: GainNode,
  ) {
    this.duck = ac.createGain();
    this.duck.connect(master);
    this.buses = {
      music: ac.createGain(),
      effects: ac.createGain(),
      ambient: ac.createGain(),
    };
    this.buses.music.connect(this.duck);
    this.buses.effects.connect(master);
    this.buses.ambient.connect(master);
    // A short stereo reflection tail makes impacts audible between drum beats.
    const room = ac.createConvolver(),
      ir = ac.createBuffer(2, Math.floor(ac.sampleRate * 0.94), ac.sampleRate);
    for (let k = 0; k < 2; k++) {
      const a = ir.getChannelData(k);
      for (let i = 0; i < a.length; i++) {
        const t = i / ac.sampleRate;
        if (t > 0.021) a[i] = (Math.random() * 2 - 1) * Math.exp(-6.8 * t);
      }
    }
    room.buffer = ir;
    const wet = ac.createGain();
    wet.gain.value = 0.22;
    const filter = ac.createBiquadFilter();
    filter.frequency.value = 5100;
    this.buses.effects
      .connect(filter)
      .connect(room)
      .connect(wet)
      .connect(master);
    this.refresh();
    void this.load();
  }
  private async load() {
    const names = [...tracks, "field" as const];
    const files = await Promise.all(
      names.map(async (k) => {
        const data = await audioBytes(k);
        if (data)
          try {
            return await this.ac.decodeAudioData(data);
          } catch {}
        console.warn("Audio unavailable", k);
      }),
    );
    this.field = files.at(-1);
    const at = this.ac.currentTime + 0.055;
    const add = (
      key: Bed,
      buf: AudioBuffer,
      bus: Bus,
      start: number,
      len: number,
      speed = 1,
      pan = 0,
    ) => {
      const src = this.ac.createBufferSource(),
        g = this.ac.createGain(),
        p = this.ac.createStereoPanner();
      src.buffer = buf;
      src.playbackRate.value = speed;
      src.loop = true;
      src.loopStart = start;
      src.loopEnd = Math.min(buf.duration, start + len);
      g.gain.value = 0;
      p.pan.value = pan;
      src.connect(g).connect(p).connect(this.buses[bus]);
      src.start(at, start);
      this.beds.set(key, g);
    };
    for (const [i, key] of tracks.entries()) {
      const buf = files[i];
      if (buf)
        add(key, buf, "music", 0, buf.duration, key === "menu" ? 0.89 : 1);
    }
    if (this.field)
      for (const [key, speed, pan] of [
        ["wind", 0.87, -0.24],
        ["river", 1, 0.24],
        ["birds", 0.79, -0.52],
        ["embers", 0.9, 0.18],
      ] as const) {
        const [start, len] = field[key];
        add(key, this.field, "ambient", start, len, speed, pan);
      }
    audioReady = files.every(Boolean);
    this.signature = "";
    this.refresh();
  }
  refresh() {
    const time = this.ac.currentTime;
    const sig = [
      scene,
      zone,
      section,
      mix.music,
      mix.ambient,
      mix.effects,
    ].join("/");
    if (sig !== this.signature) {
      this.signature = sig;
      for (const key of Object.keys(this.buses) as Bus[])
        this.buses[key].gain.setTargetAtTime(mix[key] / 100, time, 0.03);
      const [wind, river, embers, birds, shadow] = section
        ? [
            [],
            [0.13, 0, 0.055, 0, 0.37],
            [0.48, 0.06, 0, 0.03, 0.12],
            [0.11, 0, 0.56, 0, 0.28],
            [0.35, 0.09, 0.05, 0, 0.44],
          ][section]
        : soundscapes[zone];
      const menu = scene === "menu",
        paused = scene === "pause" || scene === "result",
        story = scene === "story";
      const boss = scene === "rage" || scene === "boss",
        fighting = boss || scene === "combat" || scene === "elite";
      const env = paused ? 0.24 : menu ? 0.52 : 1;
      const levels: Record<Bed, number> = {
        menu: menu ? 0.38 : 0,
        temple: 0,
        summit: 0,
        forge: 0,
        eclipse: 0,
        trail:
          menu || story
            ? 0
            : paused
              ? 0.13
              : boss
                ? 0.29
                : fighting
                  ? 0.48
                  : 0.62,
        duel: fighting ? (boss ? 0.57 : 0.49) : 0,
        siege:
          scene === "rage" ? 0.72 : boss ? 0.56 : scene === "elite" ? 0.32 : 0,
        shadow: menu || paused ? 0 : story ? 0.55 : shadow,
        wind: env * wind,
        river: env * river,
        embers: env * embers,
        birds: env * birds,
      };
      if (section && !menu) {
        levels[themes[section]] = story ? 0.33 : levels.trail;
        levels.trail = 0;
      }
      for (const [k, g] of this.beds) {
        g.gain.setTargetAtTime(
          levels[k],
          time,
          paused
            ? 0.09
            : k === "menu"
              ? 0.16
              : k === "duel" && fighting
                ? 0.15
                : 0.43,
        );
      }
    }
    if (
      this.field &&
      time > this.nextCall &&
      !pausedScene(scene) &&
      !document.hidden
    ) {
      this.nextCall = time + 3 + Math.random() * 5;
      if (zone >= 3 || section) return;
      const name =
        zone === 1 ? "frog" : Math.random() < 0.55 ? "cricket2" : "birdNight";
      const [start, len] = field[name],
        s = this.ac.createBufferSource(),
        g = this.ac.createGain(),
        p = this.ac.createStereoPanner();
      s.buffer = this.field;
      s.playbackRate.value =
        (name === "birdNight" ? 0.54 : 0.8) + Math.random() * 0.25;
      g.gain.value = name === "cricket2" ? 0.026 : 0.045;
      p.pan.value = Math.random() * 1.6 - 0.8;
      s.connect(g).connect(p).connect(this.buses.ambient);
      s.start(time, start, len);
    }
  }
}
const pausedScene = (s: Scene) => s === "pause" || s === "result";
