import type { Road } from "./road";
import { items } from "./gear";
import { chapter } from "./chapter";

export type Snapshot = ReturnType<Road["capture"]>;
const format = "nightfall-blades";
const version = 1;
export const maxBytes = 512 * 1024;
export type Lamp = Snapshot & { version: number; savedAt: number };
export type Transfer = {
  format: string;
  version: number;
  lamps: Lamp[];
  badges: number[];
  scores: Record<string, number>;
};
const lampKey = (n: number) => "tb-lamp-v7-" + n;
const historyKey = (n: number) => "tb-lamp-history-" + n;
function check(ok: unknown): asserts ok {
  if (!ok) throw Error("invalid");
}
function checkVersion(v: unknown) {
  if (typeof v === "number" && v > version) throw Error("newer");
  check(v === version);
}
function object(v: unknown): Record<string, unknown> {
  check(v && typeof v === "object" && !Array.isArray(v));
  return v as Record<string, unknown>;
}
function list(v: unknown, max: number, min = 0): unknown[] {
  check(Array.isArray(v) && v.length <= max && v.length >= min);
  return v;
}
function number(v: unknown, max = 1e10, min = 0) {
  check(typeof v === "number" && v >= min && v <= max);
  return v;
}
function int(v: unknown, max = 1e10, min = 0) {
  check(Number.isSafeInteger(v));
  return number(v, max, min);
}
function bool(v: unknown) {
  check(typeof v === "boolean");
  return v;
}

// v0.7 had no section. v0.8.x added it but still had no schema marker.
// Reconstruct every field instead of passing imported objects to Fighter.
function migrate(raw: unknown, team?: number): Lamp {
  const s = object(raw);
  if (s.version === undefined) {
    s.section ??= 0;
    s.savedAt = 0;
    s.version = 1;
  }
  checkVersion(s.version);
  const section = int(s.section, chapter.length - 1);
  const players = list(s.players, 2, 1).map((value) => {
    const p = object(value),
      stats = object(p.stats);
    const bag = list(p.bag, items.length).map((id) =>
      int(id, items.length - 1),
    );
    const gear = list(p.gear, 3, 3).map((value, slot) => {
      const id = int(value, items.length - 1, -1);
      check(id === -1 || (bag.includes(id) && items[id][1] === slot));
      return id;
    });
    return {
      type: int(p.type, 1),
      gear,
      bag,
      perks: list(p.perks, 18).map((id) => int(id, 13 + section)),
      ward: bool(p.ward),
      rage: number(p.rage, 100),
      tempo: int(p.tempo),
      stats: {
        kills: int(stats.kills),
        damage: number(stats.damage),
        combo: int(stats.combo),
        parries: int(stats.parries),
        saves: int(stats.saves),
        coins: int(stats.coins),
      },
    };
  });
  check(team === undefined || players.length === team);
  return {
    version,
    savedAt: int(s.savedAt, 8640000000000000),
    players,
    section,
    zone: int(s.zone, chapter[section].places.length - 1),
    difficulty: int(s.difficulty, 2),
    elapsed: number(s.elapsed),
    unions: int(s.unions),
    assists: int(s.assists),
    perfect: int(s.perfect),
    gold: int(s.gold),
    xp: number(s.xp),
    level: int(s.level, 100000, 1),
    kills: int(s.kills),
    found: list(s.found, 64).map((x) => number(x, 19200)),
    pending: list(s.pending, 128).map((v) => {
      check(v === "境界提升" || v === "统领秘卷");
      return v;
    }),
    events: list(s.events, 64).map((value) => {
      const e = object(value);
      return {
        x: number(e.x, 19200),
        merchant: bool(e.merchant),
        used: bool(e.used),
        item: int(e.item, items.length - 1),
      };
    }),
    props: list(s.props, 512, 1).map((value) => {
      const p = object(value);
      return {
        x: number(p.x, 20000),
        y: number(p.y, 540),
        z: number(p.z, 540),
        id: int(p.id, 18),
        gone: bool(p.gone),
        cd: number(p.cd),
      };
    }),
  };
}

function current(n: number) {
  const raw = localStorage.getItem(lampKey(n));
  return raw === null ? undefined : migrate(JSON.parse(raw), n);
}
export function readLamp(n: number) {
  try {
    const lamp = current(n);
    if (lamp && !lamp.savedAt) {
      // Keep unknown save dates unknown, even after migration.
      const key = lampKey(n);
      const json = JSON.stringify(lamp);
      try {
        if (localStorage.getItem(key) !== json) localStorage.setItem(key, json);
      } catch {
        /* Still readable when full. */
      }
    }
    return lamp;
  } catch {
    return undefined;
  }
}
// Only shown when readLamp returned no playable checkpoint.
export function lampStatus(n: number) {
  try {
    if (!current(n)) return "未存档";
  } catch (error) {
    if (error instanceof Error && error.message === "newer")
      return "请升级游戏";
  }
  return "存档损坏";
}
export function historyFor(n: number): Lamp[] {
  const raw = localStorage.getItem(historyKey(n));
  return raw === null ? [] : list(JSON.parse(raw), 3).map((v) => migrate(v, n));
}

// Prepare all writes before touching storage. Restore earlier values if a
// later setItem fails (e.g. quota reached while importing a second slot).
function commit(changes: Map<string, string>) {
  const undo = new Map<string, string | null>();
  try {
    for (const [key, value] of changes) {
      const old = localStorage.getItem(key);
      if (old === value) continue;
      localStorage.setItem(key, value);
      undo.set(key, old);
    }
  } catch (error) {
    for (const [key, old] of [...undo].reverse()) {
      if (old === null) localStorage.removeItem(key);
      else localStorage.setItem(key, old);
    }
    throw error;
  }
}
function stageLamp(changes: Map<string, string>, lamp: Lamp, recovery = false) {
  const n = lamp.players.length;
  let old: Lamp | undefined;
  try {
    old = current(n);
  } catch (error) {
    if (!recovery || (error instanceof Error && error.message === "newer"))
      throw error;
    // Only an explicit recovery can replace an unreadable local slot.
    const raw = localStorage.getItem(lampKey(n));
    if (raw !== null) changes.set("tb-lamp-damaged-" + n, raw);
  }
  const history = historyFor(n);
  const identity = (s: Lamp) => JSON.stringify({ ...s, savedAt: 0 });
  const next = identity(lamp);
  if (old && identity(old) === next) return;
  if (old) {
    const previous = identity(old);
    const keep = history.filter(
      (h) => identity(h) !== previous && identity(h) !== next,
    );
    changes.set(historyKey(n), JSON.stringify([old, ...keep].slice(0, 3)));
  }
  changes.set(lampKey(n), JSON.stringify(lamp));
}
export function writeLamp(s: Snapshot) {
  try {
    const changes = new Map<string, string>();
    stageLamp(changes, migrate({ ...s, version, savedAt: Date.now() }));
    commit(changes);
    return true;
  } catch {
    return false;
  }
}
export function restoreLamp(lamp: Lamp) {
  const changes = new Map<string, string>();
  stageLamp(changes, migrate(lamp), true);
  commit(changes);
}

const scoreKey = /^tb-score-(road(?:-s[1-4])?|endless)-[012]-[12]$/;
export function parseTransfer(raw: string, badgeCount: number): Transfer {
  check(raw.length <= maxBytes);
  const data = object(JSON.parse(raw));
  // Also accept a single unwrapped checkpoint from an older browser.
  if (data.format === undefined && data.players)
    return { format, version, lamps: [migrate(data)], badges: [], scores: {} };
  check(data.format === format);
  checkVersion(data.version);
  const lamps = list(data.lamps, 2).map((l) => migrate(l));
  check(new Set(lamps.map((l) => l.players.length)).size === lamps.length);
  const badges = list(data.badges, badgeCount).map((i) =>
    int(i, badgeCount - 1),
  );
  const scores: Record<string, number> = {};
  for (const [key, value] of Object.entries(object(data.scores))) {
    check(scoreKey.test(key));
    scores[key] = int(value);
  }
  check(lamps.length + badges.length + Object.keys(scores).length > 0);
  return { format, version, lamps, badges, scores };
}
export function exportProgress(badgeCount: number) {
  const lamps = [current(1), current(2)].filter(Boolean);
  const badges = Array.from({ length: badgeCount }, (_, i) => i).filter(
    (i) => localStorage.getItem("tb-badge-" + i) === "1",
  );
  const scores = Object.fromEntries(
    Object.keys(localStorage)
      .filter((k) => scoreKey.test(k))
      .map((k) => [k, Number(localStorage.getItem(k))]),
  );
  if (!lamps.length && !badges.length && !Object.keys(scores).length) return;
  const json = JSON.stringify({ format, version, lamps, badges, scores });
  parseTransfer(json, badgeCount);
  return json;
}
export function importProgress(data: Transfer) {
  const changes = new Map<string, string>();
  for (const lamp of data.lamps) stageLamp(changes, lamp, true);
  for (const i of data.badges) changes.set("tb-badge-" + i, "1");
  for (const [key, value] of Object.entries(data.scores)) {
    const old = Number(localStorage.getItem(key));
    if (
      !old ||
      (key.includes("endless") ? value > old : value > 0 && value < old)
    )
      changes.set(key, String(value));
  }
  commit(changes);
}
