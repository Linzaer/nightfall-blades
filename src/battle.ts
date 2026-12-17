import { duration, formation, impact, recover } from "./fusion";
import { gearHit, bonded } from "./gear";
import { enemyAttack, prepare, type EnemyAttack } from "./enemy";
import { Swing } from "./swing";
import { general } from "./general";
import { Road, rise, width } from "./road";
import { Effects, ultimateWind } from "./fx";
import { feedback } from "./feedback";
import {
  sound,
  enemySound,
  listen,
  bladeSound,
  skillSound,
  skillWind,
} from "./sound";
import type { State } from "./input";
export const clamp = (x: number, a: number, b: number) =>
  Math.min(b, Math.max(a, x));
export const colors = ["#ff723a", "#52efff", "#da81ff"];
export const heroes = ["赤焰", "苍雷", "影卫"];
const dist = (a: Fighter, b: Fighter) =>
  Math.hypot(a.x - b.x, (a.y - b.y) * 1.6);
export class Fighter {
  phase = 0;
  perks = new Set<number>();
  gear = [-1, -1, -1];
  bag: number[] = [];
  tempo = 0;
  counter = 0;
  evade = 0;
  pursuit = 0;
  launchedBy = -1;
  rising = 0;
  morph = 0;
  ward = false;
  air = false;
  second = false;
  lives = 1;
  stats = { kills: 0, damage: 0, combo: 0, parries: 0, saves: 0, coins: 0 };
  left = 40;
  right = 920;
  perched = false;
  prevX = 0;
  prevY = 0;
  prevZ = 0;
  boss = false;
  spikes: number[] = [];
  kind = 0;
  pattern = 0;
  frenzy = false;
  charge = 0;
  summoned = false;
  swing?: Swing;
  recoil = 0;
  stop = 0;
  down = 0;
  thrown = false;
  slammed = false;
  bounce = false;
  fallen = 0;
  hp = 125;
  max = 125;
  rage = 20;
  cd = 0;
  cdDash = 0;
  dir = 1;
  z = 0;
  vz = 0;
  vx = 0;
  stun = 0;
  inv = 0;
  blink = 0;
  dash = 0;
  dashY = 0;
  combo = 0;
  chain = 0;
  count = 0;
  walk = 0;
  guard = 0;
  attack = 0;
  wind = 0;
  windMax = 1;
  move = 0;
  delay = 0;
  mark = -1;
  marked = 0;
  rescue = 0;
  used = false;
  pending = 0;
  queue = 0;
  step = 0;
  constructor(
    public type: number,
    public x: number,
    public y: number,
    public elite = false,
  ) {}
  tick(dt: number) {
    for (const k of [
      "down",
      "counter",
      "evade",
      "pursuit",
      "rising",
      "morph",
      "cd",
      "cdDash",
      "stun",
      "inv",
      "blink",
      "dash",
      "attack",
      "delay",
      "marked",
      "chain",
      "queue",
    ] as const)
      this[k] = Math.max(0, this[k] - dt);
    if (!this.attack) this.swing = undefined;
    if (!this.blink) this.recoil = 0;
    if (!this.chain) {
      this.combo = 0;
      this.count = 0;
    }
    if (!this.queue) this.pending = 0;
    if ((this.z && !this.perched) || this.vz) {
      this.vz -= 1430 * dt;
      this.z = Math.max(0, this.z + this.vz * dt);
      if (!this.z) this.vz = 0;
    }
    this.x += this.vx * dt;
    this.vx *= Math.exp(-9 * dt);
    this.walk = 0;
  }
  bounds() {
    this.x = clamp(this.x, this.left, this.right);
    this.y = clamp(this.y, 383, 503);
  }
}
export class Battle {
  road?: Road;
  get center() {
    return this.road?.center ?? 480;
  }

  players: Fighter[] = [];
  foes: Fighter[] = [];
  fx = new Effects();
  demo = false;
  rate = 1;
  fps = 0;
  showFps = false;
  elapsed = 0;
  unions = 0;
  wave = 1;
  wait = 0;
  banner = 1.6;
  time = 0;
  focusTime = 0;
  finish = 0;
  perfect = 0;
  assists = 0;
  kills = 0;
  fallen: Fighter[] = [];
  fusion = 0;
  formation = { x: 480, y: 440, left: 0 };
  flash = 0;
  shakeDir = 1;
  vibrate: (slot: number, amplitude: number, ms: number) => void = () => {};
  lights: {
    x: number;
    y: number;
    t: number;
    len: number;
    r: number;
    col: string;
  }[] = [];
  fragments: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    t: number;
    col: string;
  }[] = [];
  delayed: { t: number; fire: () => void }[] = [];
  flare(x: number, y: number, col: string, r: number, len = 0.26) {
    this.lights.push({ x, y, t: len, len, r, col });
  }
  spray(x: number, y: number, dir: number, col: string, n = 12) {
    for (let i = 0; i < n; i++)
      this.fragments.push({
        x,
        y,
        vx: (Math.random() - 0.32) * dir * 480,
        vy: -Math.random() * 295 - 34,
        t: 0.24 + Math.random() * 0.35,
        col: i % 4 ? col : "#fff3bd",
      });
    if (this.fragments.length > 240)
      this.fragments.splice(0, this.fragments.length - 240);
  }
  kick(n: number, dir: number) {
    if (n >= this.shake) {
      this.shake = n;
      this.shakeDir = dir;
    }
  }
  pauseHit(p: Fighter, f: Fighter, seconds: number) {
    if (feedback.stop) {
      p.stop = Math.max(p.stop, seconds);
      f.stop = Math.max(f.stop, seconds);
    }
    this.vibrate(
      this.players.indexOf(p),
      Math.min(1, seconds * 7),
      seconds * 1050,
    );
  }
  advance(f: Fighter, dt: number) {
    const step = Math.max(0, dt - f.stop);
    f.stop = Math.max(0, f.stop - dt);
    if (!step) return 0;
    const high = f.z;
    f.tick(step);
    if (high && !f.z) {
      if (f.thrown) {
        if (!f.bounce) {
          if (f.slammed) {
            this.fx.add("slam", f.x, f.y);
            this.kick(7, f.dir);
            f.slammed = false;
          } else {
            this.fx.add("dust", f.x, f.y);
            this.kick(4, f.dir);
          }
          sound("land", f.x);
          this.spray(f.x, f.y, 1, "#a1987f", 7);
          f.vz = 125;
          f.bounce = true;
          f.stun = 0.38;
        } else {
          f.thrown = false;
          f.down = 0.19;
          f.rising = 0.32;
          f.stun = 0.3;
        }
      } else if (f.type !== 2) {
        this.fx.add("dust", f.x, f.y);
        sound("step", f.x);
      }
    }
    if (f.thrown && f.z > 8 && !f.bounce && Math.abs(f.vx) > 100) {
      const dir = Math.sign(f.vx);
      const wall = f.x < f.left || f.x > f.right;
      const target = this.foes.find(
        (o) =>
          o !== f &&
          o.hp &&
          !o.boss &&
          !o.thrown &&
          !o.down &&
          Math.abs(o.y - f.y) < 33 &&
          (o.x - f.x) * dir > 0 &&
          Math.abs(o.x - f.x) < 55,
      );
      if (wall || target) {
        this.fx.add("blunt", f.x, f.y - f.z, dir);
        sound("heavy", f.x);
        this.kick(6, dir);
        f.vx = wall ? -dir * 250 : 0;
        if (target) {
          target.stun = 0.54;
          target.wind = target.attack = 0;
          target.thrown = true;
          target.bounce = false;
          target.vz = 248;
          target.vx = dir * 95;
          target.blink = 0.085;
          this.text(target, "撞倒");
        }
      }
    }
    f.bounds();
    return step;
  }
  beginFusion() {
    this.unions++;
    this.fusion = duration;
    this.formation = formation(this);
    // Merging casts replaces the solo windup before its release.
    this.fx.active = this.fx.active.filter(
      (e) => e.key !== "chargeUp" && e.key !== "runes",
    );
    this.special = 0;
    for (const a of this.players) {
      a.attack = a.wind = a.guard = a.stun = a.stop = a.pending = a.vx = 0;
      a.inv = 2.05;
      a.rage = 0;
      a.dir = a.type === this.formation.left ? 1 : -1;
      a.swing = undefined;
      a.combo = a.dash = 0;
      this.fx.add("runes", a.x, a.y, 1, a.type);
      this.vibrate(this.players.indexOf(a), 0.35, 470);
    }
    this.fx.add("magic", this.formation.x, this.formation.y);
    sound("charge");
  }
  fusionTick(dt: number) {
    const before = this.fusion;
    this.fusion = Math.max(0, before - dt);
    const beat = (at: number) => before > at && this.fusion <= at;
    const { x, y, left } = this.formation;
    const dir = left === 0 ? 1 : -1;
    if (beat(1.8)) {
      this.fx.add("ring", x - 244 * dir, y, dir, 0);
      this.fx.add("bolt", x + 244 * dir, y - 118, -dir, 1);
      sound("kindle", x - 244 * dir);
      sound("leader", x + 244 * dir);
    }
    if (beat(1.23)) {
      this.fx.add("implosion", x, y - 66);
      bladeSound("swing", 0, 3, x - 210 * dir);
      bladeSound("swing", 1, 2, x + 210 * dir);
    }
    if (beat(impact)) {
      this.flash = 0.07;
      this.kick(12, dir);
      sound("fusion", x);
      this.fx.add("fireWave", x, y);
      this.fx.lightning(
        x,
        y,
        this.foes.filter((f) => f.hp),
      );
      this.fx.add("plasma", x, y - 58);
      this.fx.add("quake", x, y);
      for (const p of this.players) {
        this.vibrate(this.players.indexOf(p), 1, 370);
        p.move = 10;
        p.attack = 0.29;
      }
      for (const f of this.foes)
        if (f.hp) this.damage(f, 285, f.x >= x ? 1 : -1, true, "fusion");
      this.flare(x, y - 64, "#fff1a8", 315, 0.44);
    }
  }
  impulse = 0;
  impactZoom = 0;
  shake = 0;
  special = 0;
  caster = 0;
  // The second input can join up to and including 450 ms after the first.
  get linking() {
    return (
      this.special >= 0.84 - 0.45 - 1e-8 &&
      this.players.some(
        (p) => p.type === this.caster && p.hp && p.move === 10 && p.wind > 0,
      )
    );
  }
  result = "";
  god = false;
  infinite = false;
  slow = false;
  hide = false;
  revive = 0;
  floats: { x: number; y: number; t: number; label: string; c: string }[] = [];
  constructor(
    public training: boolean,
    first: number,
    two: boolean,
    public mode: "arena" | "road" | "endless" = "arena",
    public difficulty = 1,
    public section = 0,
  ) {
    this.players.push(new Fighter(first, 330, 435));
    this.refill(this.players[0]);
    if (two) this.join();
    if (mode === "road") {
      this.road = new Road(this);
      this.fx.slope = rise;
    } else this.spawnWave();
  }
  refill(p: Fighter) {
    p.lives = [3, 1, 0][this.difficulty];
    p.used = !p.lives;
  }
  join() {
    if (this.players.length === 2) return;
    const a = this.players[0],
      b = new Fighter(1 - a.type, clamp(a.x - 85, a.left, a.right), a.y + 22);
    this.refill(b);
    b.left = a.left;
    b.right = a.right;
    b.inv = 1.6;
    if (this.revive) {
      this.revive = 0;
      this.raise(a);
    }
    this.players.push(b);
    this.fx.add("heal", b.x, b.y);
    if (this.foes.length && !this.training && !this.road) this.spawn();
  }
  spawn(elite = false) {
    if (this.road) {
      this.road.spawn(this.center + 288, this.foes.length, elite);
      return;
    }
    const n = this.foes.length % 8,
      x = n % 2 ? 78 + (n >> 1) * 115 : 835 - (n >> 1) * 105;
    const f = new Fighter(2, x, 405 + ((n * 53) % 90), elite);
    f.dir = x > 480 ? -1 : 1;
    f.max = f.hp =
      (elite ? 330 : 86 + this.wave * 8) * (this.players.length > 1 ? 1.23 : 1);
    if (this.mode === "endless") {
      f.kind = elite ? 5 : (this.wave + n - 1) % Math.min(5, this.wave);
      f.max = f.hp = Math.round(
        f.hp * [0.75, 1, 1.35][this.difficulty] * (1 + this.wave * 0.045),
      );
      if (elite && this.wave % 10 === 0) {
        f.boss = true;
        f.max = f.hp *= 2;
      }
    }
    f.delay = 1 + n * 0.16;
    this.foes.push(f);
    this.fx.add(elite ? "portal" : "shade", x, f.y, 1, 2);
    if (elite) this.fx.add("hex", x, f.y, 1, 2);
  }
  spawnWave() {
    if (this.mode === "endless") {
      const count = Math.min(
        8,
        2 + Math.floor(this.wave / 2) + this.players.length - 1,
      );
      for (let i = 0; i < count; i++) this.spawn(!(this.wave % 5) && !i);
      if (this.wave > 1)
        for (const p of this.players)
          if (p.hp) p.hp = Math.min(p.max, p.hp + 19);
      this.banner = 1.5;
      return;
    }
    const n = this.training
      ? 1
      : [2, 4, 3][this.wave - 1] + (this.players.length > 1 ? 1 : 0);
    for (let i = 0; i < n; i++) this.spawn(this.wave === 3 && !i);
    this.banner = 1.5;
  }
  text(f: Fighter, label: string, c = "#ffe8aa") {
    this.floats.push({
      x: f.x,
      y: f.y - f.z - (f.elite ? 164 : 121),
      label,
      t: 0.73,
      c,
    });
  }
  update(dt: number, inputs: State[]) {
    if (
      this.result ||
      this.road?.progress.choosing ||
      (this.road && this.road.progress.vendor >= 0)
    )
      return;
    listen(this.center);
    this.elapsed += dt;
    this.finish = Math.max(0, this.finish - dt);
    if (this.focusTime > 0) {
      this.focusTime = Math.max(0, this.focusTime - dt);
      dt *= 0.38;
    }
    if (this.slow) dt *= 0.3;
    this.flash = Math.max(0, this.flash - dt);
    if (this.fusion) this.fusionTick(dt);
    this.special = Math.max(0, this.special - dt);
    if (this.fusion > impact) dt *= 0.56;
    else if (this.fusion > recover) dt *= 0.34;
    if (this.special > 0.33) dt *= 0.42;
    this.time += dt;
    this.fx.step(dt);
    this.delayed = this.delayed.filter((e) => {
      e.t -= dt;
      if (e.t <= 0) e.fire();
      return e.t > 0;
    });
    this.fallen = this.fallen.filter((f) => {
      f.fallen -= dt;
      this.advance(f, dt);
      if (f.fallen <= 0)
        this.fx.add(f.elite ? "mana" : "death", f.x, f.y - f.z, 1, 2);
      return f.fallen > 0;
    });
    this.lights = this.lights.filter((g) => (g.t -= dt) > 0);
    this.fragments = this.fragments.filter((v) => {
      v.x += v.vx * dt;
      v.y += v.vy * dt;
      v.vy += 785 * dt;
      return (v.t -= dt) > 0;
    });
    this.impactZoom = Math.max(0, this.impactZoom - dt * 6);
    this.impulse *= Math.exp(-dt * 24);
    this.shake = Math.max(0, this.shake - dt * 45);
    this.banner = Math.max(0, this.banner - dt);
    this.floats = this.floats.filter((n) => {
      n.t -= dt;
      n.y -= dt * 51;
      return n.t > 0;
    });
    if (this.revive) {
      this.revive = Math.max(0, this.revive - dt);
      if (!this.revive) this.raise(this.players[0]);
      return;
    }
    if (this.road?.ending) {
      this.road.step(dt, inputs);
      return;
    }
    for (const p of this.players) p.rescue = Math.max(0, p.rescue - dt);
    this.players.forEach((p, i) => {
      p.prevX = p.x;
      p.prevY = p.y;
      p.prevZ = p.z;
      const local = this.advance(p, dt);
      if (this.fusion > recover) return;
      if (p.hp && local) this.control(p, inputs[i], local);
      else if (p.hp) {
        const next = [10, 9, 5, 4].find((k) => inputs[i].hit[k]);
        if (next) {
          p.pending = next;
          p.queue = p.swing ? p.attack + 0.06 : 0.24;
        }
      }
      p.bounds();
    });
    for (const f of this.foes) {
      if (!f.hp) continue;
      if (this.fusion > impact) continue;
      const local = this.advance(f, dt);
      if (local) this.enemy(f, local);
      f.bounds();
    }
    const units = [...this.players, ...this.foes].filter((f) => f.hp);
    for (const a of units)
      for (const b of units)
        if (
          a !== b &&
          Math.abs(a.y - b.y) < 27 &&
          Math.abs(a.x - b.x) < 53 &&
          !a.stop &&
          !a.dash &&
          !a.z &&
          !b.z
        ) {
          a.x += (a.x < b.x ? -1 : 1) * dt * 80;
          a.bounds();
        }
    this.foes = this.foes.filter((f) => f.hp > 0);
    this.advanceShots(dt);
    this.road?.step(dt, inputs);
    if (!this.players.some((p) => p.hp)) {
      if (this.players.length === 1 && !this.players[0].used) {
        this.revive = 1.35;
        this.players[0].used = true;
      } else this.result = "败北";
    } else if (!this.road && !this.foes.length) {
      this.wait += dt;
      if (this.wait > 1.5) {
        this.wait = 0;
        if (!this.training && ++this.wave > 3 && this.mode !== "endless") {
          this.result = "胜利";
          sound("win");
        } else this.spawnWave();
      }
    } else this.wait = 0;
  }
  raise(p: Fighter) {
    p.hp = p.max * 0.4;
    p.used = --p.lives <= 0;
    p.inv = 2;
    p.rescue = 0;
    this.fx.add("bloom", p.x, p.y);
    this.fx.add("petals", p.x, p.y);
    sound("win");
  }
  assist() {
    this.assists++;
    if (bonded(this, 11))
      for (const a of this.players) {
        a.hp = Math.min(a.max, a.hp + 8);
        this.fx.add("heal", a.x, a.y);
      }
  }
  control(p: Fighter, { held: h, hit: b }: State, dt: number) {
    if (this.infinite || this.training) {
      p.rage = 100;
      p.cd = 0;
    }
    const dx = Number(!!h[3]) - Number(!!h[2]),
      dy = Number(!!h[1]) - Number(!!h[0]);
    const key = [10, 9, 5, 4].find((k) => b[k]);
    if (key) {
      p.pending = key;
      p.queue = p.swing ? Math.max(0.2, p.attack + 0.06) : 0.2;
    }
    if (p.stun) return;
    if (
      p.wind <= 0 &&
      (p.pending === 4 || p.pending === 5) &&
      (p.counter || p.pursuit)
    ) {
      const riposte = !!p.counter;
      const target = this.foes
        .filter(
          (f) =>
            f.hp &&
            dist(f, p) < (riposte ? 274 : 230) &&
            (riposte || f.thrown || f.z > 15),
        )
        .sort((a, b) => dist(p, a) - dist(p, b))[0];
      if (target) {
        const slam = !riposte && (p.pending === 5 || p.move === 13);
        p.dir = target.x >= p.x ? 1 : -1;
        p.guard = p.dash = p.pending = p.attack = p.combo = 0;
        p.swing = undefined;
        p.pursuit = p.counter = 0;
        p.inv = Math.max(p.inv, 0.24);
        p.vx = 0;
        p.attack = 0.22;
        p.move = riposte ? 12 : slam ? 14 : 13;
        p.x += p.dir * clamp(Math.abs(target.x - p.x) - 81, 0, 141);
        p.bounds();
        if (!riposte) {
          p.perched = false;
          p.z = Math.max(34, target.z);
          p.vz = slam ? -440 : 210;
        }
        const assist =
          !riposte && target.launchedBy !== -1 && target.launchedBy !== p.type;
        if (assist) this.assist();
        this.text(
          p,
          riposte
            ? "破势反击"
            : assist
              ? "双刃接力"
              : slam
                ? "凌空坠击"
                : "飞燕追斩",
          colors[p.type],
        );
        this.fx.add(
          riposte ? "double" : slam ? "heavy" : "lift",
          p.x,
          p.y - p.z,
          p.dir,
          p.type,
        );
        this.fx.add(
          slam ? "blunt" : "crit",
          target.x,
          target.y - target.z,
          p.dir,
          p.type,
        );
        this.pauseHit(p, target, slam ? 0.105 : 0.075);
        bladeSound("hit", p.type, slam ? 3 : 2, target.x);
        this.damage(
          target,
          (riposte ? 52 : slam ? 42 : 26) + (assist ? 22 : 0),
          p.dir,
          true,
          p.type,
        );
        if (!target.elite && !riposte && (target.hp || slam)) {
          // An input buffered during hit stop can land before the first physics step.
          target.z = Math.max(34, target.z);
          target.slammed = slam;
          target.launchedBy = p.type;
          target.vz = slam ? -690 : 260;
          target.vx = p.dir * (slam ? 320 : 235);
          if (slam) {
            for (const ally of this.players) ally.pursuit = 0;
          } else p.pursuit = 0.39;
        }
        p.rage = Math.min(100, p.rage + 14);
        return;
      }
    }
    if (p.wind > 0) {
      if (p.swing) {
        const s = p.swing;
        const a = 1 - p.wind / s.wind,
          b = Math.min(1, a + dt / s.wind);
        if (a < s.cut.start && b >= s.cut.start)
          bladeSound("swing", p.type, s.index, p.x);
        p.x += p.dir * (s.offset(b) - s.offset(a));
        p.bounds();
        if (p.wind <= dt) p.attack = s.recovery;
      }
      p.wind -= dt;
      if (p.wind <= 0) this.strike(p);
      return;
    }
    if (p.attack) return;
    if (p.dash > 0) {
      p.x += p.dir * dt * 635;
      p.y += p.dashY * dt * 260;
      if (!p.pending) return;
      p.dash = 0;
      p.move = 7;
      bladeSound("swing", p.type, 0, p.x);
      p.pending = 0;
      p.attack = 0.26;
      this.strike(p);
      return;
    }
    if (dx) p.dir = dx;
    if (h[8] && (!p.z || p.perched)) {
      p.guard += dt;
      const ally = this.players.find(
        (a) => !a.hp && !a.used && dist(p, a) < 106,
      );
      if (ally) {
        ally.rescue += dt * 2;
        if (ally.rescue >= 2) {
          p.stats.saves++;
          this.raise(ally);
        }
      }
      return;
    }
    p.guard = 0;
    if (!p.cdDash) p.second = false;
    if (b[7] && (!p.cdDash || (p.perks.has(12) && !p.second))) {
      p.dash = 0.18;
      p.evade = 0.115;
      p.inv = 0.26;
      p.second = !!p.cdDash;
      p.cdDash = p.perks.has(15) ? 0.36 : p.gear[1] === 4 ? 0.405 : 0.54;
      if (p.perks.has(4)) this.pulse(p, p.x, p.y, 112, 22, "flurry");
      if (p.perks.has(9))
        for (let i = 0; i < 3; i++) {
          const x = p.x + i * 45 * p.dir,
            y = p.y;
          this.delayed.push({
            t: i * 0.085,
            fire: () => this.pulse(p, x, y, 83, 10, "fire"),
          });
        }
      p.dashY = dy;
      this.fx.add("dust", p.x, p.y - p.z);
      this.spray(p.x, p.y - p.z, -p.dir, colors[p.type]);
      if (p.type) this.fx.add("arc", p.x, p.y - p.z, p.dir);
      sound("dash", p.x);
      return;
    }
    if (!p.z || p.perched) p.air = false;
    if (b[6] && (!p.z || p.perched || (p.perks.has(3) && !p.air))) {
      if (p.z && !p.perched) p.air = true;
      p.perched = false;
      p.vz = 565;
      this.fx.add("dust", p.x, p.y - p.z);
      sound("jump", p.x);
    }
    if (p.pending) {
      const move = p.pending;
      p.pending = 0;
      if ((move === 9 && p.cd) || (move === 10 && p.rage < 100)) {
        this.text(p, move === 9 ? "冷却中" : "怒气不足");
        return;
      }
      const near = this.foes
        .filter((f) => f.hp)
        .sort((a, b) => dist(p, a) - dist(p, b))[0];
      if (!dx && near && dist(p, near) < 300) p.dir = near.x < p.x ? -1 : 1;
      p.move = move === 5 && dy < 0 ? 11 : move;
      if (move === 4) p.combo = (p.combo % 3) + 1;
      else p.combo = 0;
      p.chain = 0.88;
      if (move === 9 && p.perks.has(16)) p.rage = Math.min(100, p.rage + 12);
      if (move === 9) p.cd = p.gear[2] === 8 ? 3.12 : 4;
      if (move === 10) {
        p.rage = 0;
        if (p.type !== this.caster && this.linking) {
          this.beginFusion();
          return;
        }
        this.special = 0.84;
        this.fx.add("runes", p.x, p.y, 1, p.type);
        this.fx.add(
          "chargeUp",
          p.x + 12 * p.dir,
          p.y - p.z - 24,
          p.dir,
          p.type,
        );
        sound(p.type ? "staticCharge" : "emberCharge", p.x);
        this.vibrate(this.players.indexOf(p), 0.27, 290);
        this.caster = p.type;
        p.inv = 1.3;
      }
      const fast = move === 4;
      if ((!p.z || p.perched) && !p.vz && (p.move === 4 || p.move === 5)) {
        const s = (p.swing = new Swing(
          fast ? p.combo - 1 : 3,
          p.perks.has(0) ? 1.2 : 1,
          p.type === 1,
        ));
        p.wind = s.wind;
        p.attack = s.wind + s.recovery;
        p.vx = 0;
        return;
      }
      p.wind = fast
        ? p.type
          ? 0.05
          : 0.067
        : move === 10
          ? ultimateWind
          : move === 9
            ? skillWind
            : p.type
              ? 0.113
              : 0.166;
      p.attack =
        p.wind + (fast ? (p.type ? 0.119 : 0.148) : p.type ? 0.226 : 0.282);
      if (p.perks.has(0)) {
        p.wind /= 1.2;
        p.attack /= 1.2;
      }
      if (!p.z) p.vx = p.dir * (fast ? 155 : 210);
      if (move === 9) skillSound("wind", p.type, p.x);
      else bladeSound("swing", p.type, fast ? p.combo - 1 : 3, p.x);
      return;
    }
    if (dx || dy) {
      p.walk = 1;
      p.step += dt;
      const speed =
        ((this.road?.wet(p) ? 0.56 : 1) * (p.type ? 269 : 249)) /
        Math.hypot(dx, dy);
      p.x += dx * speed * dt;
      p.y += dy * speed * 0.68 * dt;
      if ((!p.z || p.perched) && p.step % 0.28 < dt) {
        sound("step", p.x);
        this.spray(p.x, p.y - p.z, -p.dir, "#76b694", 2);
      }
    }
  }
  pulse(
    p: Fighter,
    x: number,
    y: number,
    range: number,
    n: number,
    key: "flurry" | "fire" | "bolt" | "quake" | "meteor" | "zap",
  ) {
    this.fx.add(key, x, y, p.dir, p.type);
    for (const f of this.foes)
      if (f.hp && Math.hypot(f.x - x, (f.y - y) * 1.35) < range)
        this.damage(f, n, f.x < x ? -1 : 1, false, p.type);
  }
  strike(p: Fighter) {
    const ult = p.move === 10,
      skill = p.move === 9,
      big = p.move === 5 || p.move === 11 || p.combo === 3;
    const x = p.x,
      y = p.y - p.z,
      dir = p.dir,
      t = p.type;
    const reach =
      p.swing?.reach ??
      (ult
        ? 1000
        : skill
          ? t
            ? 310
            : p.perks.has(6)
              ? 387
              : 235
          : big
            ? 162
            : 140);

    const cut =
      p.move === 11
        ? "lift"
        : p.move === 7
          ? "stab"
          : big
            ? t
              ? "spin"
              : "heavy"
            : p.combo === 2
              ? "double"
              : t
                ? "stab"
                : "slash";
    // The thrust asset originates 40 px above ground. The extended hand is at 64.
    const trail = p.swing?.blue && p.move === 5 ? "slash" : cut;
    if (!ult)
      this.fx.add(
        trail,
        x,
        y - ((p.swing?.blue || skill) && trail === "stab" ? 24 : 0),
        dir,
        t,
      );
    if (skill) {
      this.flare(x + dir * 86, y - 54, colors[t], 198, 0.29);
      if (t) {
        p.vx = dir * 1040;
        p.inv = 0.32;
      } else {
        const crests = p.perks.has(6) ? 5 : 3;
        for (let n = 0; n < crests; n++) {
          const fire = () =>
            this.fx.add("fireCrest", x + dir * (58 + 76 * n), y, dir);
          if (n === 0) fire();
          else this.delayed.push({ t: 0.07 * n, fire });
        }
      }
    }
    if (big && p.z > 12 && !p.perched) {
      p.vz = -640;
      this.fx.add(t ? "bolt" : "slam", x + dir * 70, p.y);
    }
    if (p.move === 5 || p.move === 11) {
      if (p.perks.has(5))
        this.delayed.push({
          t: 0.14,
          fire: () => this.pulse(p, x + dir * 168, p.y, 163, 18, "quake"),
        });
      if (p.perks.has(11))
        this.delayed.push({
          t: 0.24,
          fire: () => this.pulse(p, x + dir * 164, p.y, 110, 28, "bolt"),
        });
    }
    if (ult && (p.perks.has(8) || p.perks.has(13)))
      for (let i = 0; i < (t ? 6 : 3); i++) {
        const cx = this.center;
        this.delayed.push({
          t: 0.32 * (1 + i),
          fire: () =>
            this.pulse(
              p,
              t ? cx : cx + (i - 1) * 230,
              444,
              t ? 345 : 198,
              t ? 14 : 37,
              t ? "bolt" : "meteor",
            ),
        });
      }
    this.road?.smash(p, reach);
    const targets = this.foes.filter(
      (f) =>
        f.hp &&
        (ult ||
          ((f.x - x) * dir >= -45 &&
            Math.abs(f.x - x) <= reach &&
            Math.abs(p.y - f.y) <= (skill ? 87 : 51) &&
            Math.abs(p.z - f.z) <= 118)),
    );
    if (ult) {
      sound(t ? "tempest" : "inferno", x);
      this.kick(8, dir);
      this.flash = 0.085;
      this.flare(x, y - 65, colors[t], 310, 0.56);
      if (t) {
        this.fx.add("storm", x, y);
        this.fx.lightning(x, y, targets);
      } else {
        this.fx.add("tornado", x, y);
        this.fx.add("fireWave", x, y);
      }
    }
    const direct = targets.length;
    if (skill && t && direct) {
      let prev = targets[0];
      for (let n = 0; n < (p.perks.has(10) ? 5 : 2); n++) {
        const next = this.foes
          .filter((f) => f.hp && !targets.includes(f) && dist(prev, f) < 220)
          .sort((a, b) => dist(a, prev) - dist(b, prev))[0];
        if (!next) break;
        targets.push(next);
        prev = next;
      }
    }
    if (skill && t) this.fx.dash(x, y, dir, targets, direct);
    let contact: Fighter | undefined;
    for (const f of targets) {
      if (!f.hp) continue;
      if (f.kind === 2 && f.dir === -dir && !big && !skill && !ult && !f.stun) {
        this.fx.add("block", f.x, f.y, f.dir);
        sound("guard", f.x);
        this.text(f, "重击破盾");
        continue;
      }
      contact ??= f;
      if (ult) this.fx.add(t ? "bolt" : "fire", f.x, f.y);
      const reaction = f.marked && f.mark !== t;
      f.mark = t;
      f.marked = 1.65;
      p.count++;
      p.stats.combo = Math.max(p.stats.combo, p.count);
      if (p.perks.has(2)) p.hp = Math.min(p.max, p.hp + 2);
      if (p.perks.has(7))
        for (const delay of [0.5, 1, 1.5])
          this.delayed.push({
            t: delay,
            fire: () => {
              if (f.hp && this.foes.includes(f)) {
                this.fx.add("fire", f.x, f.y);
                this.damage(f, 4, dir, false, t, true);
              }
            },
          });
      p.chain = 1.12;
      const launch = big || skill || ult;
      this.pauseHit(
        p,
        f,
        p.swing?.cut.stop ??
          (ult
            ? 0.16
            : skill
              ? 0.11
              : big
                ? p.combo === 3
                  ? 0.085
                  : 0.1
                : p.combo === 2
                  ? 0.05
                  : 0.035),
      );
      this.damage(
        f,
        (ult ? 118 : skill ? 57 : big ? (t ? 32 : 39) : t ? 16 : 19) +
          (reaction ? 25 : 0),
        dir,
        launch,
        t,
        false,
        p.swing,
        skill ? (t && f === contact ? "zap" : "spark") : undefined,
        skill || ult,
      );
      if (f.hp && !f.elite && launch && !ult && !skill) {
        f.launchedBy = p.type;
        for (const partner of this.players)
          if (partner.hp) partner.pursuit = 0.55;
      }
      if (!ult) p.rage = Math.min(100, p.rage + (big ? 17 : 11));
      if (reaction) {
        if (skill) {
          this.fx.add("resonance", f.x, f.y - f.z - 58, dir);
          sound("resonance", f.x);
        } else {
          this.fx.add("boom", f.x, f.y);
          if (!ult) sound("boom", f.x);
        }
        this.text(f, "火雷共鸣", "#fff291");
        if (this.players.length === 2 && skill) {
          this.assist();
          this.fx.add("plasma", f.x, f.y - f.z - 54);
          for (const ally of this.players)
            if (ally.hp) {
              ally.cd = Math.max(0, ally.cd - 0.8);
              ally.rage = Math.min(100, ally.rage + 10);
            }
        }
        f.marked = 0;
        for (const other of this.foes)
          if (other !== f && other.hp && dist(other, f) < 176)
            this.damage(
              other,
              24,
              dir,
              true,
              t,
              false,
              undefined,
              skill ? "spark" : undefined,
            );
      }
    }
    if (skill) skillSound("release", t, x, contact?.x, targets.length - direct);
    if (contact) {
      if (p.swing) {
        // PixelFX supplies the trail and ground effects.
        // Keep just one target flash, with the larger burst for standalone heavy.
        const heavyAttack = p.move === 5;
        const shock = p.swing.blue && big;
        this.fx.add(
          shock ? "zap" : heavyAttack ? "crit" : "spark",
          contact.x,
          contact.y - contact.z - (shock ? 56 : 0),
          dir,
          t,
          shock ? 0.05 : heavyAttack ? 0.079 : 0,
        );
        this.flare(
          contact.x,
          contact.y - contact.z - 60,
          colors[t],
          big ? 135 : 110,
          0.15,
        );
        this.impulse =
          dir * (p.swing.blue ? [3, 4, 5, 7] : [3, 4, 6, 8])[p.swing.index];
        if (big) {
          this.impactZoom = shock && !heavyAttack ? 0.72 : 1;
        }
      }
      if (!skill && !ult)
        bladeSound(
          "hit",
          t,
          p.move === 4 ? Math.max(0, p.combo - 1) : p.move === 7 ? 0 : 3,
          contact.x,
          contact.elite || contact.kind === 2,
        );
      if (!p.swing && big) {
        this.fx.add("leaves", x + dir * 85, p.y, dir);
        this.fx.add("dirt", x + dir * 93, p.y);
      }
    }
  }
  damage(
    f: Fighter,
    n: number,
    d: number,
    launch: boolean,
    source: number | "fusion",
    burn = false,
    swing?: Swing,
    skillImpact?: "spark" | "zap",
    elemental = false,
  ) {
    if (!f.hp) return;
    // Resolve both loadouts, but apply one hit, one reaction and one drop.
    const joint = source === "fusion";
    const owner = joint
      ? this.players[(this.unions - 1) % 2]
      : (this.players.find((p) => p.type === source) ?? this.players[0]);
    const t = joint ? owner.type : source;
    let crit = false;
    if (joint) {
      const other = this.players.find((p) => p !== owner)!;
      const a = gearHit(this, owner, Math.ceil(n / 2), true);
      const b = gearHit(this, other, Math.floor(n / 2), true);
      n = a.damage + b.damage;
      crit = a.crit || b.crit;
      const dealt = Math.min(n, f.hp);
      const share = Math.round((dealt * a.damage) / n);
      owner.stats.damage += share;
      other.stats.damage += dealt - share;
    } else {
      if (!burn && owner.hp && owner.type === t) {
        const result = gearHit(this, owner, n, elemental);
        n = result.damage;
        crit = result.crit;
      }
      owner.stats.damage += Math.min(f.hp, n);
    }
    if (crit) this.fx.add("crit", f.x, f.y - f.z - 52, d, t);
    f.hp = Math.max(0, f.hp - n);
    f.blink = launch ? 0.104 : 0.064;
    if (!burn && !f.boss) {
      f.stun = f.elite ? 0.14 : launch ? 0.6 : 0.3;
      f.wind = f.attack = f.down = f.rising = f.charge = 0;
      f.dir = -d;
      f.vx = d * (launch ? (f.elite ? 345 : 920) : 124);
      if (launch && !f.elite) {
        f.slammed = false;
        f.launchedBy = -1;
        f.vz = swing ? 475 : 436;
        f.thrown = true;
        f.bounce = false;
      }
    }
    f.recoil = swing ? d * (launch ? 1 : 0.62) : 0;
    this.kick(swing ? (launch ? 4 : 1) : launch ? 7 : 2, d);
    const x = f.x,
      y = f.y - f.z;
    if (!swing) {
      if (skillImpact === "zap") this.fx.add("zap", x, y - 58, d, t, 0.05);
      else if (skillImpact === "spark") this.fx.add("spark", x, y - 18, d, t);
      else this.fx.add(launch ? "crit" : "spark", x, y, d, t);
      this.flare(x, y - 60, colors[t], skillImpact ? 103 : launch ? 178 : 93);
    }
    this.spray(x, y - 50, d, colors[t], launch ? 20 : 8);
    this.text(
      f,
      (crit ? "暴击 " : "") + n,
      crit || launch ? "#ffd171" : "#fff",
    );
    if (!f.hp) {
      if (f.elite) this.fx.add("small", x, y);
      f.fallen = f.boss ? 1.48 : launch ? 0.98 : 0.65;
      if (f.boss) {
        this.finish = 1.68;
        this.focusTime = 0.71;
        this.kick(12, d);
        this.flash = 0.1;
        this.fx.add("implosion", f.x, f.y - 86);
        sound("bell", f.x);
        this.delayed.push({
          t: 0.29,
          fire: () => {
            this.fx.add("plasma", f.x, f.y - 72);
            this.fx.add("petals", f.x, f.y - 65);
            this.kick(10, d);
            sound("quake", f.x);
          },
        });
      }
      f.thrown = true;
      f.vz = launch ? 420 : 180;
      f.stun = 1.4;
      this.fallen.push(f);
      this.kills++;
      owner.stats.kills++;
      if (owner.hp && owner.perks.has(14))
        owner.hp = Math.min(owner.max, owner.hp + 3);
      if (owner.hp && owner.gear[1] === 10)
        owner.hp = Math.min(owner.max, owner.hp + 6);
      if (this.road) this.road.drop(f);
    }
  }
  shots: {
    x: number;
    y: number;
    v: number;
    t: number;
    spell: boolean;
  }[] = [];
  hitHero(a: Fighter, n: number) {
    if (this.god || this.training) return false;
    if (a.gear[1] === 13 && a.hp <= a.max * 0.6) n *= 0.72;
    if (a.ward) {
      a.ward = false;
      this.fx.add("shield", a.x, a.y);
      a.inv = 1;
      sound("guard", a.x);
      return true;
    }
    a.hp = Math.max(
      0,
      a.hp -
        Math.round(
          n *
            (this.mode === "endless" ? 1 + 0.04 * (this.wave - 1) : 1) *
            [0.6, 1, 1.5][this.difficulty] *
            (a.perks.has(1) ? 0.85 : 1) *
            (a.gear[1] === 3
              ? 0.82
              : a.gear[1] === 5 && a.hp < a.max / 2
                ? 0.65
                : 1),
        ),
    );
    return false;
  }
  avoid(a: Fighter) {
    if (!a.inv) return false;
    if (a.evade > 0) {
      a.evade = 0;
      a.counter = 0.74;
      this.perfect++;
      if (a.gear[2] === 12) a.hp = Math.min(a.max, a.hp + 12);
      if (a.perks.has(17)) a.ward = true;
      this.focusTime = 0.3;
      this.text(a, "瞬身 · 可反击", "#97faff");
      this.fx.add("arc", a.x, a.y - a.z, a.dir, 1);
      this.fx.add("petals", a.x, a.y - a.z - 46);
      sound("parry", a.x);
      a.rage = Math.min(100, a.rage + 14);
      this.vibrate(this.players.indexOf(a), 0.38, 74);
    }
    return true;
  }
  hurt(a: Fighter, amount: number, dir: number, attack?: EnemyAttack) {
    if (!a.hp || a.z > 56 || this.avoid(a)) return;
    if (a.guard) {
      if (a.guard < 0.22 && attack) {
        a.stats.parries++;
        if (a.gear[2] === 15) a.rage = 100;
        a.counter = 0.78;
        this.focusTime = 0.22;
        a.inv = 0.23;
        a.rage = Math.min(100, a.rage + 28);
        this.text(a, "完美格挡");
        this.fx.add("parry", a.x, a.y, a.dir);
        sound("parry", a.x);
        return;
      }
      this.fx.add("block", a.x, a.y, a.dir);
      sound("guard", a.x);
      return;
    }
    if (this.hitHero(a, amount)) return;
    a.inv = 0.75;
    a.stun = 0.2;
    a.wind = a.attack = 0;
    a.vx = dir * 250;
    a.blink = 0.1;
    if (attack) this.enemyImpact(a, dir, attack);
    else {
      this.fx.add("spark", a.x, a.y, dir, 2);
      sound("hurt", a.x);
    }
    this.kick(4, dir);
  }
  private enemyImpact(a: Fighter, dir: number, attack: EnemyAttack) {
    const y = a.y - a.z,
      heavy =
        attack === "shield" || attack === "captain" || attack === "charge";
    if (attack === "orb") this.fx.add("zap", a.x, y - 54, dir, 2, 0.05);
    else if (heavy) this.fx.add("blunt", a.x, y - 14, dir, 2);
    else
      this.fx.add(
        "spark",
        a.x,
        y - 14,
        dir,
        attack === "arrow" || attack === "wolf" ? -1 : 2,
      );
    this.flare(
      a.x,
      y - 54,
      heavy ? "#ffa851" : "#dc76ff",
      heavy ? 140 : 96,
      0.14,
    );
    enemySound(attack, "hit", a.x);
  }
  advanceShots(dt: number) {
    this.shots = this.shots.filter((s) => {
      s.x += dt * s.v;
      s.t -= dt;
      const a = this.players.find(
        (a) =>
          a.hp &&
          a.z < 56 &&
          Math.abs(a.x - s.x) < 27 &&
          Math.abs(a.y - s.y) < 36,
      );
      if (a)
        this.hurt(
          a,
          s.spell ? 15 : 10,
          Math.sign(s.v),
          s.spell ? "orb" : "arrow",
        );
      return !a && s.t >= 0;
    });
  }
  specialEnemy(f: Fighter, p: Fighter, dt: number) {
    if (f.kind !== 1 && f.kind !== 4) return false;
    const spell = f.kind === 4,
      dx = p.x - f.x,
      dy = p.y - f.y;
    if (!f.wind) f.dir = dx < 0 ? -1 : 1;
    if (f.wind > 0) {
      f.wind -= dt;
      if (f.wind > 0) return true;
      f.wind = 0;
      f.attack = 0.33;
      f.delay = (spell ? 2.45 : 1.6) * [1.4, 1, 0.72][this.difficulty];
      if (spell && !f.summoned && this.foes.length < 6) {
        f.summoned = true;
        if (this.road) this.road.spawn(f.x + f.dir * 78, 1, false, 0);
        else {
          this.spawn();
          this.foes.at(-1)!.kind = 0;
        }
        this.fx.add("tendrils", f.x, f.y);
        const raised = this.foes.at(-1)!;
        this.fx.add("hex", raised.x, raised.y);
        this.flare(raised.x, raised.y - 46, "#a655ed", 129, 0.36);
        enemySound("summon", "strike", f.x);
      } else {
        if (this.section === 2) this.fx.add("lance", f.x, f.y - 52, f.dir);
        this.shots.push({
          x: f.x,
          y: f.y,
          v: f.dir * (spell ? 290 : 475),
          spell,
          t: 1.85,
        });
        this.flare(
          f.x + f.dir * 33,
          f.y - 54,
          spell ? "#ad68ff" : "#ffbb60",
          spell ? 119 : 65,
          0.17,
        );
        enemySound(spell ? "orb" : "arrow", "strike", f.x);
      }
    } else if (Math.abs(dx) > 405 || Math.abs(dy) > 22) {
      if (Math.abs(dx) > 405) f.x += f.dir * dt * 104;
      f.y += clamp(dy, -dt * 66, dt * 66);
      f.walk = 1;
      f.step += dt;
    } else if (!f.delay)
      prepare(
        f,
        spell ? 0.86 : 0.58,
        spell && !f.summoned && this.foes.length < 6
          ? "summon"
          : enemyAttack(f),
      );
    else if (Math.abs(dx) < 180) {
      f.x -= f.dir * dt * 60;
      f.walk = 1;
      f.step += dt;
    }
    return true;
  }
  enemy(f: Fighter, dt: number) {
    if (f.stun || f.attack || f.thrown || f.rising) return;
    const p = this.players
      .filter((a) => a.hp)
      .sort((a, b) => dist(f, a) - dist(f, b))[0];
    if (!p) return;
    if (f.boss) {
      general(this, f, p, dt);
      return;
    }
    if (f.kind && this.specialEnemy(f, p, dt)) return;
    const reach = f.kind === 3 ? 126 : f.elite ? 143 : 108;
    if (f.wind > 0) {
      f.wind -= dt;
      if (f.wind > 0) return;
      if (f.kind === 3) {
        f.vx = f.dir * 690;
        f.vz = 244;
      }
      f.attack = 0.32;
      f.delay = (f.elite ? 0.85 : 1.25) * [1.4, 1, 0.72][this.difficulty];
      const attack = enemyAttack(f);
      if (attack === "wolf") {
        this.fx.add("claw", f.x + f.dir * 28, f.y, f.dir);
        this.fx.add("dust", f.x, f.y, -f.dir);
      } else if (attack === "captain") {
        this.fx.add("hammer", f.x + f.dir * 56, f.y, f.dir, 2);
        this.flare(f.x + f.dir * 110, f.y - 15, "#eb94ff", 116, 0.2);
      } else if (attack === "shield") {
        this.fx.add("sweep", f.x, f.y - 10, f.dir, 2);
        this.fx.add("dirt", f.x + f.dir * 42, f.y, f.dir);
      } else this.fx.add("slash", f.x, f.y, f.dir, 2);
      enemySound(attack, "strike", f.x);
      for (const a of this.players) {
        if (
          !a.hp ||
          a.z > 55 ||
          Math.abs(a.y - f.y) > 44 ||
          Math.abs(a.x - f.x) > reach + 20 ||
          (a.x - f.x) * f.dir < -18 ||
          this.avoid(a)
        )
          continue;
        if (a.guard) {
          const parry = a.guard < 0.22;
          this.fx.add(parry ? "parry" : "block", a.x, a.y, a.dir);
          sound(parry ? "parry" : "guard", a.x);
          this.pauseHit(a, f, parry ? 0.13 : 0.04);
          this.spray(a.x, a.y - 66, a.dir, "#ffca57", parry ? 28 : 7);
          if (parry) {
            this.kick(5, a.dir);
            this.flash = 0.06;
            this.flare(a.x, a.y - 60, "#fff9ab", 187);
          }
          if (parry) {
            a.stats.parries++;
            if (a.gear[2] === 15) a.rage = 100;
            a.counter = 0.78;
            this.focusTime = 0.22;
            f.stun = 1.25;
            a.rage = Math.min(100, a.rage + 28);
            this.text(a, "完美格挡");
          }
          continue;
        }
        if (this.hitHero(a, f.elite ? 24 : 11)) continue;
        a.inv = 0.74;
        a.stun = 0.22;
        a.blink = 0.13;
        a.wind = a.attack = 0;
        a.vx = f.dir * 340;
        this.enemyImpact(a, f.dir, attack);
        this.kick(4, f.dir);
        this.pauseHit(a, f, 0.064);
        this.spray(a.x, a.y - 55, f.dir, "#db69ff");
      }
      return;
    }
    const dx = p.x - f.x,
      dy = p.y - f.y;
    f.dir = dx < 0 ? -1 : 1;
    if (Math.abs(dx) < reach && Math.abs(dy) < 34) {
      if (!f.delay) prepare(f, f.kind === 3 ? 0.32 : f.elite ? 0.48 : 0.65);
    } else {
      const speed =
        (f.kind === 3
          ? 182
          : f.kind === 2
            ? 64
            : f.elite
              ? 108
              : 74 + Math.min(50, this.wave * 8)) * dt;
      f.walk = 1;
      f.step += dt * 0.72;
      if (Math.abs(dx) > reach * 0.68) f.x += f.dir * speed;
      f.y += clamp(dy, -speed * 0.62, speed * 0.62);
    }
  }
}
