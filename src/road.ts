import { chapter } from "./chapter";
import { writeLamp, type Snapshot } from "./archive";
import { equip, items } from "./gear";
import { Battle, Fighter, clamp } from "./battle";
import { Progress } from "./progress";
import { sound } from "./sound";
import type { State } from "./input";
export const names = chapter[0].places;
export const maps = ["moon", "bridge", "fog", "village", "gate"];
export const starts = [0, 2880, 6720, 11520, 16320, 19200];
export const width = starts.at(-1)!;
export const sector = (x: number) => starts.slice(1).findIndex((n) => x < n);
export const secrets = [2440, 7520, 13630, 15750];
export const ledges = [1120, 3660, 5350, 7440, 8110, 9910, 12020, 14530, 17100];
export function rise(x: number) {
  if (x > 12400 && x < 13800)
    return (
      Math.floor(Math.min(1, (x - 12400) / 245, (13800 - x) / 245) * 5) * 9
    );
  const d = Math.abs(x - 4850);
  return Math.min(54, Math.max(0, (1100 - d) * 0.15));
}

// y is lane depth. z is relative to the terrain directly under each foot.
// A level deck therefore has different local heights on the two sides of a hill.
export const deck = { y: 438, halfWidth: 138, halfDepth: 24, height: 80 };
export const deckHeight = (center: number, x: number) =>
  deck.height + rise(center) - rise(x);
export function deckAt(x: number, y: number, platforms = ledges) {
  if (Math.abs(y - deck.y) >= deck.halfDepth) return;
  return platforms.find((center) => Math.abs(x - center) < deck.halfWidth);
}

export type Prop = {
  x: number;
  y: number;
  id: number;
  z: number;
  gone: boolean;
  cd: number;
};
export class Road {
  free = false;
  reinforce = false;
  ending = 0;
  left = 0;
  zoom = 1;
  zone = 0;
  lock = 0;
  next = 0;
  signal = 0;
  notice = "";
  hold = false;
  get center() {
    return this.left + 480 / this.zoom;
  }
  get right() {
    return this.left + 960 / this.zoom;
  }
  encounters = [
    480, 1880, 3350, 4520, 5880, 7160, 8040, 9280, 10500, 11900, 12840, 14100,
    15250, 16780, 17800, 18440,
  ];
  battles = [
    1880, 4520, 5880, 8040, 9280, 10500, 12840, 14100, 15250, 16780, 18440,
  ];
  props: Prop[] = [];
  found = new Set<number>();
  progress: Progress;
  events = [2660, 6490, 10110, 16140, 17600].map((x, i) => ({
    x,
    merchant: i === 1 || (i > 1 && Math.random() < 0.42),
    used: false,
    item: Math.floor(Math.random() * 12),
  }));
  visit = -1;
  nearby(p: Fighter) {
    return this.events.findIndex(
      (e) => !e.used && Math.abs(e.x - p.x) < 84 && p.hp > 0,
    );
  }
  resolveEvent(gift: boolean) {
    const e = this.events[this.visit],
      g = this.progress,
      p = this.b.players[g.vendor];
    if (!e || e.used || e.merchant || !p?.hp) return false;
    if (gift) {
      if (p.hp <= 20) return false;
      p.hp -= 20;
      equip(g, p, e.item, 0);
      this.message("获得 " + items[e.item][0]);
    } else {
      for (const a of this.b.players)
        if (a.hp) a.hp = Math.min(a.max, a.hp + 34);
      g.gold += 20;
      this.message("队伍休整  ·  铜钱 +20");
    }
    e.used = true;
    return true;
  }
  checkpoint = 0;
  restore = () => {};
  drops: {
    x: number;
    y: number;
    z?: number;
    id: number;
    n: number;
    t: number;
  }[] = [];
  fields: { x: number; y: number; life: number; tick: number; type: number }[] =
    [];
  ambient = 0;
  cycle = 0;
  platforms = ledges;
  passages = secrets;
  get part() {
    return chapter[this.b.section];
  }
  dialogue = 0;
  traps: { x: number; y: number; t: number; boss: boolean }[] = [];
  trapClock = 3;
  constructor(public b: Battle) {
    if (b.section) {
      const routes = [
        [],
        [
          580, 1650, 3480, 4960, 5980, 7640, 8880, 10500, 12200, 13680, 15250,
          17200, 18440,
        ],
        [
          680, 2020, 3690, 4650, 5960, 7260, 8380, 9750, 10500, 12800, 14650,
          15250, 17100, 18440,
        ],
        [
          560, 1480, 3320, 4840, 6060, 7990, 9450, 10500, 12000, 13400, 15250,
          16900, 18440,
        ],
        [
          550, 1750, 3420, 4980, 5890, 7270, 8480, 10500, 12150, 13740, 15250,
          17300, 18440,
        ],
      ];
      this.platforms = [
        ledges,
        [1430, 3120, 5450, 8040, 9740, 12300, 14650, 17370],
        [830, 2120, 3890, 4980, 5650, 7800, 9110, 10130, 12370, 14110, 17620],
        [1070, 3580, 5580, 7540, 8660, 9270, 11640, 14890, 17340],
        [1260, 1970, 3930, 5240, 7680, 8400, 10380, 11930, 14250, 15000, 17050],
      ][b.section];
      this.passages = [
        2440,
        7040 + b.section * 241,
        13100 + b.section * 385,
        15750,
      ];
      this.encounters = routes[b.section];
      this.battles = this.encounters.filter(
        (x, i) =>
          [10500, 15250, 18440].includes(x) || (i % 3 !== 0 && x < 16320),
      );
      for (const e of this.events)
        e.item = Math.floor(Math.random() * (12 + b.section));
    }
    this.progress = new Progress(b);
    const prop = (x: number, y: number, id: number, z = 0) =>
      this.props.push({ x, y, id, z, gone: false, cd: 0 });
    for (const x of this.platforms)
      prop(x + 22, deck.y, 3, deckHeight(x, x + 22));
    for (const x of starts.slice(0, -1)) {
      prop(x + 68, 472, 4);
      prop(x + 140, 392, 5);
      prop(x + 475, 398, 8);
      prop(x + 580, 475, 0);
      prop(x + 813, 394, 1);
      prop(x + 1580, 410, 2);
      prop(x + 1650, 409, 0);
      prop(x + 2060, 464, x === 0 || x === 6720 ? 6 : 7);
    }
    for (const [x, y] of [
      [2150, 402],
      [3980, 485],
      [4950, 446],
      [8540, 417],
      [9300, 481],
      [11180, 443],
      [13500, 480],
      [14660, 413],
      [17750, 412],
    ])
      prop(x, y, 14);
    for (const x of [1370, 4150, 7760, 12300, 15310, 18000]) prop(x, 395, 7);
    for (const x of [8200, 12490, 12560, 14810, 15520, 17010]) prop(x, 475, 2);
    for (const x of [4280, 6930, 14340, 17530]) prop(x, 480, 3);

    for (const x of [725, 1490, 2350, 7660, 8630, 9520, 10840, 11050])
      prop(x, x % 3 ? 481 : 395, 6);
    for (const x of [4340, 4880, 5620, 6210]) prop(x, 438, 17);
    for (const x of [12520, 13240, 13930, 14980, 15820]) {
      prop(x, 466, 15);
      prop(x + 76, 466, 16);
    }
    for (const x of b.section ? this.platforms.slice(-3, -1) : [12020, 14530])
      prop(x - 79, 438, 18, deck.height);
    if (b.section) {
      this.props = this.props.filter(
        (o) => ![6, 7, 14, 15, 16, 17].includes(o.id),
      );
      for (const x of starts.slice(0, -1)) {
        prop(
          x + 940 + 115 * b.section,
          485,
          b.section === 3 ? 2 : b.section === 1 ? 7 : 1,
        );
        if (x !== 16320)
          prop(x + 1720 + 68 * b.section, 395, b.section === 1 ? 1 : 0);
      }
    }
    for (const p of b.players) p.right = width - 50;
    this.save(0);
  }
  message(s: string, t = 2) {
    this.notice = s;
    this.signal = t;
  }
  wet(p: Fighter) {
    return (
      !p.z &&
      this.zone === 1 &&
      this.props.some(
        (o) =>
          o.id === 17 &&
          o.gone &&
          Math.abs(p.x - o.x) < 58 &&
          Math.abs(p.y - o.y) < 36,
      )
    );
  }
  smash(p: Fighter, reach: number) {
    const skill = p.move === 9 || p.move === 10;
    if (!this.b.section && skill && p.type === 1 && sector(p.x) === 1) {
      this.fields.push({
        x: p.x + 120 * p.dir,
        y: p.y,
        life: 0.95,
        tick: 0,
        type: 1,
      });
      this.message("雨幕导雷  ·  水面连锁", 1.15);
    }
    for (const o of this.props)
      if (
        !o.gone &&
        ![4, 5, 18].includes(o.id) &&
        (o.id !== 14 || (skill && p.type === 1)) &&
        (o.id !== 17 ||
          skill ||
          p.move === 5 ||
          p.move === 11 ||
          p.combo === 3) &&
        Math.abs(o.y - p.y) < 58 &&
        (!o.z || p.perched) &&
        Math.abs(o.z - p.z) < 65 &&
        (o.x - p.x) * p.dir >= -35 &&
        Math.abs(o.x - p.x) < reach
      ) {
        if (skill && p.type === 0 && [0, 6, 15, 16, 17].includes(o.id)) {
          this.fields.push({ x: o.x, y: o.y, life: 2.1, tick: 0, type: 0 });
          this.b.fx.add("campfire", o.x, o.y);
        }
        this.break(o, p.type);
      }
  }
  break(o: Prop, type: number) {
    if (o.gone) return;
    const b = this.b;
    o.gone = true;
    const { x, y, id, z } = o;
    b.fx.add(
      id === 2
        ? "barrel"
        : id === 3
          ? "chest"
          : id === 6
            ? "autumn"
            : id === 7
              ? "spore"
              : "dirt",
      x,
      y - z,
    );
    b.spray(x, y - z - 30, 1, id === 6 ? "#80c951" : "#f8b84a");
    sound(
      id === 2
        ? "boom"
        : id === 3
          ? "chest"
          : id === 1
            ? "porcelain"
            : id === 7
              ? "stone"
              : "wood",
      x,
    );
    if (id === 6) this.b.fx.add("leaves", x, y - 49, 1);
    if (id === 17) {
      b.fx.add("splash", x, y);
      this.message("桥板断裂  ·  涉水减速", 1.3);
    }
    if (id === 14) {
      b.fx.add("zap", x, y);
      this.message("雷击破除地刺", 1.3);
    }
    if (id === 2) {
      for (const f of b.foes)
        if (f.hp && Math.hypot(f.x - x, f.y - y) < 184)
          b.damage(f, 72, f.x > x ? 1 : -1, true, type);
      for (const other of this.props)
        if (
          !other.gone &&
          !other.z &&
          ![4, 5, 14, 18].includes(other.id) &&
          Math.hypot(other.x - x, other.y - y) < 150
        )
          this.break(other, type);
    } else this.reward(x, y, id === 3 ? 32 : 6, id === 3 || id === 1, z);
  }
  reward(x: number, y: number, value: number, heal = false, z = 0) {
    this.drops.push({
      x,
      y,
      z,
      id: 10,
      n: Math.ceil(value * [1.4, 1, 0.75][this.b.difficulty]),
      t: 0,
    });
    this.b.fx.add("drop", x, y - z);
    if (heal && this.b.players.some((p) => p.hp && p.hp < p.max))
      this.drops.push({ x: x + 26, y, z, id: 9, n: 24, t: 0 });
  }
  drop(f: Fighter) {
    this.reward(
      f.x,
      f.y,
      f.elite ? 28 : 5,
      f.elite || Math.random() < [0.45, 0.26, 0.16][this.b.difficulty],
    );
    this.drops.push({
      x: f.x - 16,
      y: f.y,
      id: 11,
      n: f.elite ? 35 : this.b.players.length === 2 ? 6 : 7,
      t: 0,
    });
    this.b.fx.add("xp", f.x, f.y);
    if (f.elite && !f.boss) this.progress.pending.push("统领秘卷");
  }
  pickup(dt: number) {
    this.drops = this.drops.filter((o) => {
      o.t += dt;
      const d = (a: Fighter) => Math.hypot(a.x - o.x, a.y - o.y);
      const a = this.b.players
        .filter((p) => p.hp && (o.id !== 9 || p.hp < p.max))
        .sort((a, b) => d(a) - d(b))[0];
      if (!a || o.t < 0.24) return true;
      const dist = d(a);
      if (dist > (o.id === 9 ? 148 : 240) && !(o.id !== 9 && o.t > 1.2))
        return true;
      if (dist > 26) {
        const m = Math.min(1, (dt * Math.max(770, dist * 5)) / dist);
        o.x += (a.x - o.x) * m;
        o.y += (a.y - o.y) * m;
        if (o.z) o.z += (a.z - o.z) * m;
        return true;
      }
      if (o.id === 9) a.hp = Math.min(a.max, a.hp + o.n);
      if (o.id === 10) {
        this.progress.gold += o.n;
        a.stats.coins += o.n;
      }
      if (o.id === 11) this.progress.gain(o.n);
      if (o.id === 9) sound("heal", a.x);
      if (o.id === 10) sound("pickup", a.x);
      this.b.fx.add(
        o.id === 9 ? "heal" : o.id === 10 ? "coin" : "collect",
        a.x,
        a.y - a.z,
      );
      return false;
    });
  }
  preview(stop: number) {
    const last = this.part.places.length;
    const zone = Math.min(stop, last) - 1;
    this.resetAt(zone);
    this.save(zone);
    if (stop <= last) return;
    // Cross the final trigger on the next tick so normal boss scaling, FX and music run.
    this.next = this.encounters.length - 1;
    this.left = width - 960;
    this.b.players.forEach(
      (p, i) => (p.x = this.encounters[this.next] + 20 + i * 65),
    );
    this.b.banner = 0;
  }
  resetAt(zone: number) {
    const b = this.b,
      x = starts[zone];
    this.zone = zone;
    this.dialogue = 0;
    this.traps = [];
    this.trapClock = 3;
    this.ambient = 0;
    this.next = this.encounters.findIndex((n) => n >= x);
    this.lock = 0;
    this.free = false;
    this.ending = 0;
    this.reinforce = false;
    this.left = x;
    this.zoom = 1;
    this.visit = -1;
    this.fields = [];
    this.drops = [];
    b.foes = [];
    b.fallen = [];
    b.fx.active = [];
    b.delayed = [];
    b.shots = [];
    b.floats = [];
    b.lights = [];
    b.fragments = [];
    b.result = "";
    b.revive = b.special = b.fusion = b.shake = b.flash = 0;
    b.focusTime = b.finish = 0;
    b.banner = 2;
    this.progress.offers = [];
    this.progress.vendor = -1;
    b.players = b.players.map((old, i) => {
      const p = new Fighter(old.type, x + 185 - i * 75, 438 + i * 20);
      p.right = width - 50;
      p.inv = 2;
      b.refill(p);
      p.stats = old.stats;
      p.perks = old.perks;
      p.ward = old.ward;
      p.gear = old.gear;
      p.bag = old.bag;
      p.tempo = old.tempo;
      return p;
    });
  }
  capture(zone: number) {
    const b = this.b,
      g = this.progress;
    return structuredClone({
      zone,
      section: b.section,
      difficulty: b.difficulty,
      elapsed: b.elapsed,
      events: this.events,
      unions: b.unions,
      assists: b.assists,
      perfect: b.perfect,
      gold: g.gold,
      level: g.level,
      xp: g.xp,
      pending: g.pending,
      props: this.props,
      found: [...this.found],
      kills: b.kills,
      players: b.players.map((p) => ({
        type: p.type,
        perks: [...p.perks],
        stats: p.stats,
        ward: p.ward,
        rage: p.rage,
        gear: p.gear,
        bag: p.bag,
        tempo: p.tempo,
      })),
    });
  }
  save(zone: number, persist = false) {
    const snapshot = this.capture(zone);
    this.install(snapshot);
    return (
      persist &&
      !this.b.demo &&
      !this.b.god &&
      !this.b.infinite &&
      writeLamp(snapshot)
    );
  }
  install(snapshot: Snapshot) {
    this.checkpoint = snapshot.zone;
    this.restore = () => {
      const s = structuredClone(snapshot),
        b = this.b,
        g = this.progress;
      this.resetAt(s.zone);
      this.props = s.props;
      this.events = s.events;
      this.found = new Set(s.found);
      b.elapsed = Math.max(b.elapsed, s.elapsed);
      b.kills = s.kills;
      b.unions = s.unions;
      b.assists = s.assists;
      b.perfect = s.perfect;
      g.gold = s.gold;
      g.xp = s.xp;
      g.level = s.level;
      g.pending = s.pending;
      b.players.forEach((p, i) => {
        const state = s.players[i];
        if (state) Object.assign(p, state, { perks: new Set(state.perks) });
        else
          Object.assign(p, new Fighter(p.type, p.x, p.y), {
            right: width - 50,
            inv: 2,
          });
        b.refill(p);
      });
      this.message("从石灯继续");
    };
  }
  get atLamp() {
    return (
      !this.lock &&
      this.zone === this.checkpoint &&
      this.next === this.encounters.findIndex((n) => n >= starts[this.zone]) &&
      this.b.players.every(
        (p) => p.hp && Math.abs(p.x - starts[this.zone]) < 460,
      )
    );
  }
  blocked = false;
  resolveDeck(p: Fighter) {
    const x = deckAt(p.x, p.y, this.platforms);
    const supported = p.perched;
    p.perched = false;
    if (x === undefined) return;
    const top = deckHeight(x, p.x);
    if (
      p.vz <= 0 &&
      (supported || (p.prevZ >= deckHeight(x, p.prevX) && p.z <= top))
    ) {
      p.z = top;
      p.vz = 0;
      p.perched = true;
      p.air = false;
      if (!supported) {
        this.b.fx.add("dust", p.x, p.y - top);
        sound("step", p.x);
      }
      return;
    }
    if (p.z >= top) return;
    // Stop at the face crossed this frame. Sliding along it still lets players
    // walk around the platform, and jumping clears it from either direction.
    if (
      Math.abs(p.prevX - x) >= deck.halfWidth &&
      Math.abs(p.prevY - deck.y) < deck.halfDepth
    ) {
      p.x = x + Math.sign(p.prevX - x) * deck.halfWidth;
      p.vx = 0;
    } else {
      p.y = deck.y + (p.prevY < deck.y ? -1 : 1) * deck.halfDepth;
    }
    if (!p.z && p.hp) {
      this.blocked = true;
      if (p.prevX === p.x && p.prevY === p.y) p.walk = 0;
    }
  }
  // An interrupted wave or a checkpoint restore must not leave an invisible hit.
  hazards(dt: number) {
    const b = this.b,
      part = this.part;
    if (!b.section) return;
    if (!this.lock || !b.foes.length) {
      this.traps = [];
      this.trapClock = 3;
      return;
    }
    if (!b.foes.some((f) => f.boss) && (this.trapClock -= dt) <= 0) {
      this.trapClock = 5.4;
      const targets = b.players.filter((p) => p.hp);
      for (const p of targets) {
        if (this.traps.some((t) => Math.abs(t.x - p.x) < 110)) continue;
        this.traps.push({ x: p.x, y: p.y, t: 1.12, boss: false });
      }
      if (b.section === 3) {
        for (const t of [0.12, 0.62])
          b.delayed.push({ t, fire: () => sound("stone") });
      }
    }
    this.traps = this.traps.filter((o) => {
      if (o.boss && !b.foes.some((f) => f.boss)) return false;
      o.t -= dt;
      if (b.section === 4)
        for (const p of b.players) {
          const dx = o.x - p.x;
          if (!p.z && !p.dash && Math.abs(dx) < 178)
            p.x += clamp(dx, -47, 47) * dt;
        }
      if (o.t > 0) return true;
      const x = o.x,
        y = o.y;
      b.fx.add(o.boss ? part.burst : part.hazard, x, y);
      if (b.section === 3) sound("stone", x);
      sound(["", "bell", "porcelain", "boom", "tempest"][b.section], x);
      for (const a of b.players) {
        if (
          !a.hp ||
          Math.abs(a.x - x) > 63 ||
          Math.abs(a.y - y) > 48 ||
          a.z > 56
        )
          continue;
        const hp = a.hp;
        b.hurt(a, o.boss ? 22 : 12, a.x > x ? 1 : -1, "spikes");
        if (a.hp < hp && a.hp) {
          if (b.section === 1) {
            a.rage = Math.max(0, a.rage - 12);
            b.fx.add("curse", a.x, a.y);
          }
          if (b.section === 2) {
            a.stun = Math.max(a.stun, 0.48);
            b.fx.add("iceBurst", a.x, a.y);
          }
        }
      }
      return false;
    });
  }
  environment(dt: number) {
    const b = this.b;
    this.fields = this.fields.filter((o) => {
      o.tick -= dt;
      if (o.tick <= 0) {
        o.tick = 0.43;
        b.fx.add(o.type ? "arc" : "torch", o.x, o.y);
        for (const f of b.foes)
          if (
            f.hp &&
            Math.hypot(f.x - o.x, (f.y - o.y) * 1.35) < (o.type ? 234 : 119)
          ) {
            b.damage(
              f,
              o.type ? 10 : 7,
              f.x < o.x ? -1 : 1,
              false,
              o.type,
              true,
            );
            if (o.type) b.fx.add("zap", f.x, f.y - 56);
          }
      }
      return (o.life -= dt) > 0;
    });
    if ((this.ambient -= dt) <= 0) {
      this.ambient = 1.44;
      const list = [
        ["bugs", "autumn", "bird", "butterfly"],
        ["bubbles", "ripples", "frog", "bird"],
        ["mist", "wisp", "bat", "toxin"],
        ["torch", "campfire", "bat", "autumn"],
        ["stars", "wisp", "mist", "torch"],
      ] as const;
      const key = (b.section ? this.part.air : list[this.zone])[
        this.cycle++ % 4
      ];
      const x = this.center + Math.sin(this.cycle * 13) * 282;
      b.fx.add(
        key,
        x,
        key === "bat" || key === "stars" || key === "bird"
          ? 165
          : key === "wisp" || key === "butterfly"
            ? 302
            : 378,
      );
    }
    for (const p of b.players)
      if (
        p.hp &&
        p.walk &&
        !p.z &&
        !b.section &&
        p.x > 3270 &&
        p.x < 3770 &&
        p.step % 0.42 < dt
      ) {
        b.fx.add("splash", p.x, p.y);
        sound("stream", p.x);
      }
    for (const o of this.props) {
      if (
        o.gone ||
        [4, 5].includes(o.id) ||
        o.x < this.left - 130 ||
        o.x > this.right + 130
      )
        continue;
      o.cd = Math.max(0, o.cd - dt);
      if (o.id === 18) {
        if (
          b.players.some((p) => p.hp && p.perched && Math.abs(p.x - o.x) < 26)
        ) {
          o.gone = true;
          b.fx.add("runes", o.x, o.y - o.z);
          sound("bell", o.x);
          this.props.push({
            x: o.x + 275,
            y: 395,
            id: 3,
            z: 0,
            gone: false,
            cd: 0,
          });
          this.message("檐上机关  ·  东侧暗匣开启");
        }
      } else if (o.id === 14) {
        if (
          !o.cd &&
          b.players.some(
            (p) => p.hp && Math.abs(p.x - o.x) < 65 && Math.abs(p.y - o.y) < 42,
          )
        ) {
          o.cd = 2.1;
          b.fx.add("spike", o.x, o.y);
          b.delayed.push({
            t: 0.23,
            fire: () => {
              if (o.gone) return;
              for (const a of b.players)
                if (Math.abs(a.x - o.x) < 61 && Math.abs(a.y - o.y) < 44)
                  b.hurt(a, 14, 1);
            },
          });
        }
      } else {
        if (o.id === 3) {
          const p = b.players.find(
            (p) =>
              p.hp &&
              Math.abs(p.x - o.x) < 53 &&
              Math.abs(p.y - o.y) < 63 &&
              (!o.z || p.perched) &&
              Math.abs(p.z - o.z) < 38,
          );
          if (p) this.break(o, p.type);
          else if (!o.z && !o.cd) {
            b.fx.add("loot", o.x, o.y - o.z);
            o.cd = 3;
          }
        } else if (
          [...b.foes, ...b.fallen].some(
            (f) =>
              f.thrown && Math.abs(f.x - o.x) < 53 && Math.abs(f.y - o.y) < 55,
          )
        )
          this.break(o, 0);
      }
    }
  }
  spawn(x: number, n: number, elite = false, kind = 0) {
    const b = this.b;
    const f = new Fighter(2, x, 398 + ((n * 37) % 91), elite);
    f.kind = elite ? 5 : kind;
    f.dir = x > this.center ? -1 : 1;
    f.left = 50;
    f.right = width - 50;
    f.hp = f.max = Math.round(
      (1 + b.section * 0.065) *
        [0.75, 1, 1.35][b.difficulty] *
        (elite ? 320 : 95 + this.zone * 10) *
        (b.players.length > 1 ? 1.48 : 1) *
        (1 + 0.083 * this.zone),
    );
    f.delay = 0.85;
    b.foes.push(f);
    b.fx.add(
      b.section === 2 ? "flakes" : b.section === 3 ? "torch" : "shade",
      x,
      f.y,
      1,
      b.section === 0 ? 2 : -1,
    );
    return f;
  }
  step(dt: number, inputs: State[]) {
    const b = this.b,
      ps = b.players,
      live = ps.filter((p) => p.hp);
    if (!live.length) return;
    if (this.ending) {
      if (b.section === 4)
        for (const stamp of [1.95, 2.35])
          if (this.ending < stamp && this.ending + dt >= stamp) sound("wood");
      this.ending += dt;
      if (
        this.ending >= 3.6 ||
        (this.ending > 0.22 && inputs.some((s) => s.hit[4] || s.hit[6]))
      ) {
        b.result = "胜利";
        sound("win");
      }
      return;
    }
    this.signal = Math.max(0, this.signal - dt);
    this.dialogue = Math.max(0, this.dialogue - dt);
    this.hazards(dt);
    const min = Math.min(...live.map((p) => p.x)),
      max = Math.max(...live.map((p) => p.x));
    const event = this.encounters[this.next];
    if (!this.lock && event !== undefined && max >= event) {
      this.next++;
      const sealed = this.battles.includes(event);
      if (sealed) {
        this.lock = event;
        this.reinforce = event >= 4520 && event < 18440;
        this.message("妖气封路  ·  击败守卫");
      }
      if (event === 18440) {
        const f = this.spawn(event + 449, 1, true);
        f.boss = true;
        f.pattern = 2;
        f.max = f.hp = Math.round(
          (1380 + 250 * b.section) *
            [0.75, 1, 1.35][b.difficulty] *
            (ps.length > 1 ? 1.7 : 1),
        );
        this.message("「" + this.part.challenge + "」", 3);
        b.fx.add("portal", f.x, f.y);
        sound("roar", f.x);
      } else {
        const size =
          (sealed ? 3 + Math.min(2, this.zone) : 1) + (ps.length - 1);
        const kinds = [
          [0],
          [0, 1, 0, 2],
          [3, 0, 4, 3],
          [2, 1, 3, 0, 4],
          [2, 3, 1, 4],
        ][this.zone];
        for (let i = 0; i < size; i++)
          this.spawn(
            event + [382, 525, -185, 632, 215, -101][i],
            i,
            [10500, 15250, 18440].includes(event) && !i,
            b.section
              ? (i + this.zone + b.section + this.next) % 5
              : kinds[i % kinds.length],
          );
      }
    }
    if (this.reinforce && !b.foes.length) {
      this.reinforce = false;
      this.message("伏兵现身", 1.45);
      for (let i = 0; i < this.zone + 1 + ps.length; i++)
        this.spawn(
          this.lock + (i % 2 ? 640 : -171),
          i,
          false,
          (this.zone + i) % Math.min(5, this.zone + 2),
        );
    }
    if (this.lock && !b.foes.length) {
      this.lock = 0;
      this.message("封印已破   ›   继续向前");
      sound("win");
    }
    const low = this.lock ? Math.min(this.lock - 225, min + dt * 350) : 50,
      high = this.lock ? this.lock + 684 : width - 50;
    for (const f of [...ps, ...b.foes]) {
      f.left = low;
      f.right = high;
      f.bounds();
    }
    if (!this.lock) b.foes = b.foes.filter((f) => f.x > min - 740);
    this.hold = max - min >= 912;
    this.blocked = false;
    for (const f of b.foes) {
      if (!f.z && deckAt(f.x, f.y, this.platforms) !== undefined)
        f.y = deck.y + (f.y < deck.y ? -1 : 1) * deck.halfDepth;
    }
    for (const p of ps) {
      if (live.length === 2) p.x = clamp(p.x, max - 915, min + 915);
      if (!p.hp && Math.abs(p.x - live[0].x) > 690) p.x = live[0].x - 70;
      this.resolveDeck(p);
    }
    const mid = (min + max) / 2;
    const z = clamp(960 / (max - min + 315), 0.8, 1);
    this.zoom += (z - this.zoom) * Math.min(1, dt * 7);
    this.zoom = Math.min(this.zoom, 960 / (max - min + 162));
    const half = 480 / this.zoom;
    const desired = this.lock
      ? this.lock + 228
      : mid + clamp(half - (max - min) / 2 - 110, 0, 110);
    if (!this.free)
      this.left = clamp(
        clamp(
          this.left + (desired - half - this.left) * Math.min(1, dt * 6),
          max - 2 * half + 78,
          min - 78,
        ),
        0,
        width - half * 2,
      );
    const zone = sector(clamp(mid, 0, width - 1));
    if (zone !== this.zone) {
      this.dialogue = zone > this.checkpoint ? 3.2 : 0;
      this.zone = zone;
      b.banner = 1.9;
    }
    for (const x of this.passages) {
      if (this.found.has(x) || this.lock) continue;
      const a = ps.find(
        (p, i) =>
          p.hp && Math.abs(x - p.x) < 57 && p.y < 390 && inputs[i].held[0],
      );
      if (a) {
        this.found.add(x);
        this.message("发现密道  ·  获得藏宝", 2.5);
        for (const p of ps) {
          p.x = x + 294;
          p.y = 398;
          b.fx.add(b.section ? "gateRift" : "mist", p.x, p.y);
        }
        if (x === 2440 || x === 15750) {
          this.lock = x + 245;
          this.spawn(x + 525, 1, true);
          this.message("密道伏兵  ·  击败藏珍统领");
        }
        this.props.push({
          x: x + 339,
          y: 397,
          z: 0,
          id: 3,
          cd: 0,
          gone: false,
        });
      }
    }
    this.environment(dt);
    this.pickup(dt);
    if (zone > this.checkpoint && min >= starts[zone] + 30 && !this.lock) {
      for (const p of ps) {
        p.hp = Math.min(p.max, p.hp + 42);
        b.refill(p);
        b.fx.add("heal", p.x, p.y);
      }
      const saved = this.save(zone, true);
      sound("bell");
      this.message(
        saved
          ? "石灯已存档  ·  生命与再战次数恢复"
          : "石灯已亮  ·  仅本局可重试",
      );
    }
    if (!this.lock && !b.fusion) {
      const i = ps.findIndex(
        (p, i) =>
          p.hp && Math.abs(p.x - starts[zone] - 140) < 100 && inputs[i].hit[8],
      );
      if (i >= 0) {
        this.visit = -1;
        this.progress.vendor = i;
      } else {
        const j = ps.findIndex(
          (p, j) => inputs[j].hit[8] && this.nearby(p) >= 0,
        );
        if (j >= 0) {
          this.visit = this.nearby(ps[j]);
          this.progress.vendor = j;
        }
      }
    }
    if (this.progress.vendor < 0) this.progress.deal();
    if (min > width - 148 && !this.lock) {
      this.ending = 0.01;
      this.traps = [];
      this.progress.offers = [];
      b.fx.add("confetti", this.center, 267);
      b.fx.add("portal", this.center, 440);
      sound("bell");
    }
  }
}
