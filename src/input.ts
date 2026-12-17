export const names = [
  "上",
  "下",
  "左",
  "右",
  "轻击",
  "重击",
  "跳跃",
  "闪避",
  "格挡 / 救援",
  "元素技能",
  "大招",
  "暂停",
];
export const defaults = [
  "KeyW KeyS KeyA KeyD KeyF KeyG Space KeyH KeyR KeyT KeyY Escape".split(" "),
  "ArrowUp ArrowDown ArrowLeft ArrowRight KeyJ KeyK KeyL Semicolon KeyU KeyI KeyO Escape".split(
    " ",
  ),
];
export const standard = [
  "12",
  "13",
  "14",
  "15",
  "2",
  "3",
  "0",
  "1",
  "4",
  "5",
  "7",
  "9",
];
export const showKey = (s: string) =>
  s
    .replace("Key", "")
    .replace("ArrowUp", "↑")
    .replace("ArrowDown", "↓")
    .replace("ArrowLeft", "←")
    .replace("ArrowRight", "→")
    .replace("Semicolon", ";")
    .replace("Escape", "Esc")
    .replace("Digit", "");
export const padLabels = [
  "A",
  "B",
  "X",
  "Y",
  "LB",
  "RB",
  "LT",
  "RT",
  "Back",
  "Start",
  "LS",
  "RS",
  "↑",
  "↓",
  "←",
  "→",
];
export type State = { held: boolean[]; hit: boolean[] };
export const blank = (): State => ({ held: [], hit: [] });
export class Inputs {
  keys = new Set<string>();
  taps = new Set<string>();
  raw = new Set<string>();
  pads: Gamepad[] = [];
  old = new Map<number, Set<string>>();
  data: Record<string, string[]> = JSON.parse(localStorage.tbBindings || "{}");
  dead = +(localStorage.tbDead || 0.25);
  states = new Map<number, State>();
  constructor() {
    window.addEventListener("keydown", (e) => {
      if (e.metaKey || e.altKey || e.ctrlKey || e.repeat) return;
      if (
        ["Space", "Tab", "Enter", "Backspace", ...defaults[1]].includes(e.code)
      )
        e.preventDefault();
      this.keys.add(e.code);
      this.taps.add(e.code);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.taps.clear();
    });
  }
  get devices() {
    return [-2, -1, ...this.pads.map((p) => p.index)];
  }
  label(i: number) {
    return i < 0 ? (i === -2 ? "键盘左区" : "键盘右区") : "手柄 " + (i + 1);
  }
  id(i: number) {
    return i < 0
      ? "keys" + i
      : "pad" + this.pads.find((p) => p.index === i)?.id;
  }
  mapping(i: number) {
    return this.data[this.id(i)] ?? (i < 0 ? defaults[i + 2] : standard);
  }
  set(i: number, m: string[]) {
    this.data[this.id(i)] = m;
    localStorage.tbBindings = JSON.stringify(this.data);
  }
  get(i: number) {
    return this.states.get(i) ?? blank();
  }
  pressed(k: string) {
    return this.raw.has(k);
  }
  poll() {
    this.raw = this.taps;
    this.taps = new Set();
    this.states.clear();
    for (const i of [-2, -1]) {
      const map = this.mapping(i);
      this.states.set(i, {
        held: map.map((k) => this.keys.has(k) || this.raw.has(k)),
        hit: map.map((k) => this.raw.has(k)),
      });
    }
    this.pads = Array.from(navigator.getGamepads?.() ?? []).filter(
      (p): p is Gamepad => !!p && p.connected,
    );
    const changes = new Map<number, string[]>();
    for (const p of this.pads) {
      const on = new Set<string>();
      p.buttons.forEach((b, k) => {
        if (b.pressed || b.value > 0.55) on.add(String(k));
      });
      p.axes.forEach((n, k) => {
        if (Math.abs(n) > this.dead) on.add("轴" + k + (n > 0 ? "+" : "-"));
      });
      const prev = this.old.get(p.index) ?? new Set();
      changes.set(
        p.index,
        [...on].filter((k) => !prev.has(k)),
      );
      const map = this.mapping(p.index);
      const read = (s: Set<string>) =>
        map.map(
          (k, j) =>
            s.has(k) ||
            (j < 4 &&
              k === standard[j] &&
              s.has(["轴1-", "轴1+", "轴0-", "轴0+"][j])),
        );
      const held = read(on),
        last = read(prev);
      this.states.set(p.index, {
        held,
        hit: held.map((h, i) => h && !last[i]),
      });
      this.old.set(p.index, on);
    }
    for (const i of this.old.keys())
      if (!this.states.has(i)) this.old.delete(i);
    return changes;
  }
}
