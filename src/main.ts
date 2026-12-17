import { lampStatus } from "./saves";
import { createSaveMenu } from "./save-menu";
import { english, localizePanel, toggleLanguage, translate } from "./i18n";
import { chapter, sectionTitle, introTime, sectionFoes } from "./chapter";
import { award, earned, badges, readLamp, type Snapshot } from "./archive";
import { items, slots, equip, bonded } from "./gear";
import { names as places, starts, width } from "./road";
import { eligible, perks, goods, difficultyNames } from "./progress";
import * as Phaser from "phaser";
import { mountUpgrade } from "./upgrade";
import "./style.css";
import {
  art,
  loadArt,
  menuArt,
  fighterArt,
  battleArt,
  backdrop,
  render,
  prologue,
} from "./render";
import { landscape } from "./scenery";
import { Battle, heroes, colors, clamp } from "./battle";
import { Inputs, defaults, standard, names, padLabels, showKey } from "./input";
import { feedback, mix, buzz } from "./feedback";
import {
  bladeSound,
  skillSound,
  sound,
  muted,
  toggle,
  unlock,
  scoreMode,
} from "./sound";

// Vite replaces both flags at build time. A release URL cannot enable tools.
const params = new URLSearchParams(location.search);
const devTools =
  import.meta.env.MODE === "director" ||
  (import.meta.env.DEV && params.get("dev") === "1");
const ui = document.querySelector<HTMLElement>("#ui")!;
localizePanel(ui);
const resize = () =>
  document.documentElement.style.setProperty(
    "--s",
    String(Math.min(innerWidth / 1440, innerHeight / 810)),
  );
resize();
window.addEventListener("resize", resize);
const icons = {
  scroll: "M5 3h13v15H5zM9 7h5M9 11h5M3 18h15a2 2 0 010 4H5a2 2 0 01-2-2z",
  loop: "M12 12C5 1 0 7 2 14S10 16 12 12S20 3 22 10S19 23 12 12Z",
  solo: "M4 21v-2a6 6 0 016-6h4a6 6 0 016 6v2M16 7a4 4 0 11-8 0 4 4 0 018 0Z",
  duo: "M2 20v-2a5 5 0 015-5h4a5 5 0 015 5v2M12.5 7.5a3.5 3.5 0 11-7 0 3.5 3.5 0 017 0ZM16 4a3.5 3.5 0 010 7M18 13q4 1 4 5v2",
  train:
    "M4 3l4 1 12 13-3 3L4 7ZM14 20l6-6m-2 5 3 3M3 22l6-6m-5-2 6 6M14 8l4-4 4-1-1 4-4 4",
  audio: "M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8m3-11q7 7 0 14",
  mute: "M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m0-6-6 6",
  settings:
    "M10 2h4l.65 2.55 2.45 1.4 2.5-.74 2 3.5-1.86 1.85v2.88l1.86 1.85-2 3.5-2.5-.74-2.45 1.4L14 22h-4l-.65-2.55-2.45-1.4-2.5.74-2-3.5 1.86-1.85v-2.88L2.4 8.71l2-3.5 2.5.74 2.45-1.4ZM15.5 12a3.5 3.5 0 11-7 0 3.5 3.5 0 017 0",
  full: "M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6",
  pause: "M8 5v14M16 5v14",
  close: "M5 5l14 14M19 5 5 19",
};
const icon = (k: string) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  icons[k] +
  '"/></svg>';
const input = new Inputs();
const clockText = (s: number) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
let section = 0,
  endless = false,
  story = 0,
  spawnKind = 0,
  zone = 0,
  slot = 0,
  ability = 0,
  record = "";
const enemies = [
  "紫甲影卫",
  "幽冥弓手",
  "铁盾卫",
  "妖狼",
  "招魂术士",
  "重甲统领",
  "镇山鬼将",
];
function saveResult(b: Battle) {
  const key =
    "tb-score-" +
    b.mode +
    (b.section ? "-s" + b.section : "") +
    "-" +
    b.difficulty +
    "-" +
    b.players.length;
  const old = Number(localStorage[key]) || 0;
  const mode = b.mode === "endless";
  const current = mode ? b.wave - 1 : Math.ceil(b.elapsed);
  if (b.demo || b.god || b.infinite) {
    record = "演示对局 · 不计纪录";
    return;
  }
  if (mode ? current > old : b.result === "胜利" && (!old || current < old)) {
    try {
      localStorage[key] = current;
    } catch {
      record = "纪录保存失败，请检查浏览器空间。";
      return;
    }
  }
  const best = Number(localStorage[key]) || 0;
  record = mode
    ? "最佳通关 " + best + " 波"
    : best
      ? "最佳用时 " + clockText(best)
      : "";
}
const cues = [
  ["探索", "explore"],
  ["交战", "combat"],
  ["统领", "elite"],
  ["鬼将", "boss"],
  ["狂暴", "rage"],
  ["主菜单", "menu"],
] as const;
const samples = [
  ["轻击", "hit"],
  ["重击", "heavy"],
  ["完美格挡", "parry"],
  ["破瓷", "porcelain"],
  ["地裂", "quake"],
  ["烈焰斩", "fireSkill"],
  ["雷闪突进", "boltSkill"],
  ["焚天火柱", "inferno"],
  ["万雷天引", "tempest"],
  ["合体", "fusion"],
] as const;
let soundZone = 0,
  cue = 0;
type Page =
  | "testMap"
  | "audio"
  | "director"
  | "upgrade"
  | "memories"
  | "saves"
  | "journal"
  | "gear"
  | "shop"
  | "home"
  | "lobby"
  | "play"
  | "pause"
  | "result"
  | "keys"
  | "debug";
let resume: Snapshot | undefined;
let gearPlayer = 0;
let memory = 0;
let page: Page = "home",
  prior: Page = "home",
  battle: Battle | undefined,
  hero = 0,
  devices = [-2],
  difficulty = 1,
  training = false,
  focus = 0,
  lastDevice = -2,
  editing = -2,
  bind = -1,
  tip = "",
  step = false,
  deviceSig = "";
let updateUpgrade: ReturnType<typeof mountUpgrade> | undefined;
let actions: ((d: number) => void)[] = [];
const button = (
  name: string,
  fun: (d: number) => void,
  cls = "choice",
  pic = "",
  title = "",
) => {
  const id = actions.push(fun) - 1;
  return (
    '<button tabindex="-1" class="' +
    cls +
    (id === focus ? " sel" : "") +
    '" data-i="' +
    id +
    '" title="' +
    title +
    '" aria-label="' +
    (title || name.replace(/<[^>]*>/g, english ? " " : "").trim()) +
    '">' +
    (pic ? icon(pic) : "") +
    name +
    "</button>"
  );
};
const row = (s: string, v: string, f: (d: number) => void, cls = "") =>
  button(s + "<b>‹ " + v + " ›</b>", f, "row " + cls);
const round = (s: string, k: string, f: () => void) =>
  button("", f, "round", k, s);
function select(n: number) {
  focus = (n + actions.length) % actions.length;
  ui.querySelectorAll("button").forEach((el, i) =>
    el.classList.toggle("sel", focus === i),
  );
  ui.querySelector(".gearitem.sel")?.scrollIntoView({ block: "nearest" });
}
function go(to: Page, index = 0, msg = "") {
  if (!devTools && (to === "testMap" || to === "debug" || to === "director"))
    return;
  page = to;
  focus = index;
  tip = msg;
  bind = -1;
  view();
}
function activate(n: number, d = 1) {
  if (page !== "audio") sound("menu");
  actions[n]?.(d);
}
ui.addEventListener("pointermove", (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>("button[data-i]");
  if (b && bind < 0) select(Number(b.dataset.i));
});
ui.addEventListener("click", (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>("button[data-i]");
  if (b) {
    const id = Number(b.dataset.i);
    if (bind >= 0) {
      bind = -1;
      view();
      return;
    }
    select(id);
    activate(id);
  }
});
// Each section has an opening, five playable areas and the boss encounter.
const columns = chapter[0].places.length + 2;
const mapSize = chapter.length * columns;
let testCell = -1;
let adventureDifficulty = difficulty;
let mapReturn: Page = "home";
let mapFocus = 0;
let draft = {
  devices: [-2],
  hero: 0,
  difficulty: 1,
  god: true,
  infinite: true,
};
function openMap() {
  mapReturn = page;
  mapFocus = focus;
  draft = {
    devices: battle ? [...devices] : [lastDevice >= 0 ? lastDevice : -2],
    hero: battle?.players[0].type ?? 0,
    difficulty,
    god: testCell >= 0 ? battle!.god : true,
    infinite: testCell >= 0 ? battle!.infinite : true,
  };
  const area = battle?.road?.zone ?? 0;
  go(
    "testMap",
    battle?.road
      ? section * columns +
          (battle.foes.some((f) => f.boss) ? columns - 1 : area + 1)
      : 1,
  );
}
function startTest(cell: number) {
  if (!draft.devices.every((d) => input.devices.includes(d))) {
    tip = "设备已断开，请在下方切换设备";
    view();
    return;
  }
  if (testCell < 0) adventureDifficulty = difficulty;
  devices = [...draft.devices];
  hero = draft.hero;
  difficulty = draft.difficulty;
  training = endless = false;
  resume = undefined;
  testCell = cell;
  section = Math.floor(cell / columns);
  launch();
}
function testMap() {
  const destinations = chapter
    .map((part, s) => {
      const first = s * columns;
      const opening = button(
        `<small>${english ? `Stage ${s + 1} · ▶ Intro` : `第${"一二三四五"[s]}节 · ▶ 开场`}</small>${part.name}`,
        () => startTest(first),
        "destination opening",
        "",
        part.name + " · 开场",
      );
      const areas = part.places
        .map((place, i) => {
          const n = String(s * part.places.length + i + 1).padStart(2, "0");
          const { img, x, y } = landscape(art, s, i);
          const position = s
            ? `${x > 5 ? 100 : 0}% ${y > 5 ? 100 : 0}%/200% 200%`
            : "center/cover";
          return button(
            `<span style="background:url('${img.src}') ${position}"></span><small>${n}</small>${place}`,
            () => startTest(first + i + 1),
            "destination area",
            "",
            n + " " + place,
          );
        })
        .join("");
      return `<div class="map-line" style="--ink:${part.color}">${opening + areas + button("<small>首领战</small>" + part.boss, () => startTest(first + columns - 1), "destination chief", "", "首领战 · " + part.boss)}</div>`;
    })
    .join("");
  const team = draft.devices;
  function device(i: number, d: number) {
    const options = input.devices.filter((id) => id !== team[1 - i]);
    team[i] = cycle(options, team[i], d);
    tip = "";
    view();
  }
  const settings =
    row("1P", heroes[draft.hero], () => {
      draft.hero = 1 - draft.hero;
      view();
    }) +
    row("人数", team.length === 2 ? "双人" : "单人", () => {
      if (team.length === 2) team.pop();
      else
        team.push(
          input.pads.find((p) => p.index !== team[0])?.index ??
            (team[0] === -2 ? -1 : -2),
        );
      view();
    }) +
    row("难度", difficultyNames[draft.difficulty], (d) => {
      draft.difficulty = cycle([0, 1, 2], draft.difficulty, d);
      view();
    }) +
    row("无限生命", draft.god ? "开" : "关", () => {
      draft.god = !draft.god;
      view();
    }) +
    row("无限技能", draft.infinite ? "开" : "关", () => {
      draft.infinite = !draft.infinite;
      view();
    }) +
    row("1P", input.label(team[0]), (d) => device(0, d)) +
    row("2P", team.length === 2 ? input.label(team[1]) : "加入", (d) =>
      device(1, d),
    );
  return `<div class="scene"><section class="panel test-map">
    <div class="map-heading"><h1>开发选关</h1><span>${battle ? "选择后将结束当前对局，" : "新队伍直接出战，"}不写入石灯、成就和纪录</span></div>
    ${destinations}
    <div class="map-line options">${settings}</div>
    <div class="map-foot"><span>${tip || "0  选关　　[  ]  上一区 / 下一区　　退格  重试　　Tab  演示工具"}</span>
    ${button(battle ? "返回" : "返回主菜单", back, "row center")}
    ${languageButton()}
    </div></section></div>`;
}
function setup(n: number, practice = false, survival = false, lamp?: Snapshot) {
  section = lamp?.section ?? 0;
  resume = lamp;
  if (lamp) difficulty = lamp.difficulty;
  endless = survival;
  training = practice;
  hero = lamp?.players[0].type ?? 0;
  const pads = input.pads.map((p) => p.index);
  devices = [lastDevice >= 0 && pads.includes(lastDevice) ? lastDevice : -2];
  if (n === 2)
    devices.push(
      pads.find((k) => !devices.includes(k)) ?? (devices[0] < 0 ? -1 : -2),
    );
  go("lobby", devices.length * 2);
  // Start only the shared sprites while the player chooses a character.
  // A failed preload is retried by the foreground loader.
  void loadArt(fighterArt).catch(() => {});
}
function cycle(list: number[], val: number, d: number) {
  return list[(list.indexOf(val) + list.length + d) % list.length];
}
function change(i: number, d: number) {
  const dest = cycle(input.devices, devices[i], d),
    j = devices.indexOf(dest);
  if (j !== -1) devices[j] = devices[i];
  devices[i] = dest;
  tip = "";
  view();
}
function available() {
  return devices.every((d) => input.devices.includes(d));
}
// Keep the current menu and its selection intact if the load is cancelled.
let loading: { cancel: () => void } | undefined;
function withArt(keys: typeof menuArt, next: () => void) {
  if (keys.every((key) => art[key])) return next();
  const previousFocus = focus;
  const request = {
    cancel() {
      focus = previousFocus;
      loading = undefined;
      view();
    },
  };
  loading = request;
  showLoad(
    keys,
    () => {
      if (loading !== request) return;
      loading = undefined;
      focus = previousFocus;
      next();
    },
    request,
  );
}
function showLoad(
  keys: typeof menuArt | undefined,
  next: () => void,
  request?: typeof loading,
) {
  actions = [];
  focus = 0;
  const cancel = request
    ? button(english ? "Back" : "返回", request.cancel, "row center")
    : "";
  ui.innerHTML = `<div class="loading"><div role="status">${english ? "Loading" : "载入中"}<progress></progress><span></span></div>${cancel}</div>`;
  const meter = ui.querySelector("progress")!;
  const count = ui.querySelector("span")!;
  loadArt(keys, (done, total) => {
    if (!total) return;
    meter.max = total;
    meter.value = done;
    count.textContent = done + " / " + total;
  }).then(next, () => {
    if (request && loading !== request) return;
    actions = [];
    focus = 0;
    const retry = () => showLoad(keys, next, request);
    ui.innerHTML =
      `<div class="loading"><div role="alert">${english ? "Could not load images" : "图片加载失败"}</div>` +
      button(english ? "Retry" : "重试", retry, "row center") +
      (request
        ? button(english ? "Back" : "返回", request.cancel, "row center")
        : "") +
      "</div>";
  });
}
function launch(restart = true, carry?: Battle) {
  if (!available()) {
    tip = "设备已断开，请重新连接或切换设备";
    view();
    return;
  }
  const required = battleArt(section, !training && !endless);
  if (restart && required.some((key) => !art[key])) {
    withArt(required, () => launch(restart, carry));
    return;
  }
  frozen = false;
  if (restart) {
    if (testCell >= 0 && page !== "testMap" && battle) {
      draft.god = battle.god;
      draft.infinite = battle.infinite;
    }
    battle = new Battle(
      training,
      hero,
      devices.length === 2,
      training ? "arena" : endless ? "endless" : "road",
      difficulty,
      section,
    );
    story = battle.road ? introTime : 0;
    if (testCell >= 0 && battle.road) {
      battle.demo = true;
      battle.god = draft.god;
      battle.infinite = draft.infinite;
      if (carry) testCell = section * columns;
      const stop = testCell % columns;
      if (stop) {
        story = 0;
        battle.road.preview(stop);
      }
    }
    if (carry?.road && battle.road) {
      battle.demo = carry.demo || carry.god || carry.infinite;
      const next = battle.road.progress,
        old = carry.road.progress;
      next.gold = old.gold;
      next.level = old.level;
      next.xp = old.xp;
      battle.players.forEach((p, i) => {
        const prev = carry.players[i];
        p.perks = new Set(prev.perks);
        p.bag = [...prev.bag];
        p.gear = [...prev.gear];
        p.ward = prev.ward;
        p.rage = prev.rage;
      });
      battle.road.save(0, true);
    }
    if (resume && battle.road) {
      battle.road.install(resume);
      battle.road.restore();
      story = 0;
      resume = undefined;
    }
    if (story) sound("bell");
    slot = ability = zone = 0;
    battle.vibrate = (slot, n, t) => {
      if (slot >= 0) buzz(devices[slot], n, t);
    };
  }
  const g = battle?.road?.progress;
  go(g?.choosing ? "upgrade" : g && g.vendor >= 0 ? "shop" : "play");
}
function home() {
  if (testCell >= 0) difficulty = adventureDifficulty;
  testCell = -1;
  battle = undefined;
  resume = undefined;
  go("home");
}
const saveMenu = createSaveMenu(
  button,
  (msg = "") => go("saves", 0, msg),
  () => go("journal"),
  () => page === "saves",
);
function back() {
  if (page === "saves") return saveMenu.back();
  if (page === "testMap") {
    go(mapReturn, mapFocus);
    return;
  }
  if (bind >= 0) {
    bind = -1;
    tip = "";
    view();
    return;
  }
  if (page === "gear") {
    go(battle!.road!.progress.vendor >= 0 ? "shop" : "pause");
    return;
  }
  if (page === "memories") return go("journal");
  if (page === "journal") {
    go(battle ? "pause" : "home");
    return;
  }
  if (page === "shop") {
    battle!.road!.visit = -1;
    battle!.road!.progress.vendor = -1;
    launch(false);
  } else if (page === "upgrade") go("pause");
  else if (page === "keys") go(prior);
  else if (page === "director") go("debug");
  else if (page === "debug") go("pause");
  else if (page === "pause") launch(false);
  else if (page === "play") go("pause");
  else if (page !== "home") home();
}
function keys() {
  prior = page;
  editing = page === "home" || page === "audio" ? -2 : devices[0];
  go("keys");
}
function downloadNotices() {
  const text = document.getElementById("notices")!.textContent!;
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  link.download = "Nightfall-Blades-NOTICES.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
function full() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
function panel(en: string, title: string, html: string, wide = false) {
  return (
    '<div class="scene"><section class="panel ' +
    (wide ? "wide" : "") +
    '"><div class="en">' +
    en +
    "</div><h1>" +
    title +
    "</h1>" +
    html +
    '<div class="tip">' +
    tip +
    "</div></section></div>"
  );
}
const embers = Array.from(
  { length: 55 },
  (_, i) =>
    '<i style="left:' +
    ((i * 129) % 1200) +
    "px;bottom:" +
    ((i * 113) % 575) +
    "px;animation-duration:" +
    (3 + (i % 6)) +
    "s;animation-delay:-" +
    i * 0.713 +
    's"></i>',
).join("");
function mixRows() {
  return (
    [
      ["music", "音乐"],
      ["effects", "音效"],
      ["ambient", "环境音"],
    ] as const
  )
    .map(([k, n]) =>
      row(n, mix[k] + "%", (d) => {
        mix[k] = (mix[k] + 110 + 10 * d) % 110;
        localStorage["tb-" + k] = mix[k];
        view();
      }),
    )
    .join("");
}
function languageButton() {
  const name = english ? "简体中文" : "English";
  return button(
    name,
    () => {
      toggleLanguage();
      view();
    },
    "language",
  );
}
function view() {
  actions = [];
  let out = "";
  if (devTools && page === "testMap") out = testMap();
  else if (page === "home") {
    out =
      '<div class="wash"></div><div class="art"></div><div class="embers">' +
      embers +
      '</div><div class="vignette"></div><img src="' +
      art.title.src +
      '" class="logo" alt="斩夜行"><div class="seal" aria-hidden="true">雷<br>火</div><div class="en titleen">NIGHTFALL BLADES</div><div class="motto">一人执火，一人引雷。双刃出鞘，斩尽长夜。</div>';
    out +=
      '<nav class="home">' +
      button("单人冒险", () => setup(1), "choice", "solo") +
      button("双人冒险", () => setup(2), "choice", "duo") +
      button("无尽挑战", () => setup(1, false, true), "choice", "loop") +
      button("演武训练", () => setup(1, true), "choice", "train") +
      button("游戏设置", () => go("audio"), "choice", "settings") +
      button("江湖录 · 续关", () => go("journal"), "choice", "scroll") +
      "</nav>";
    out +=
      '<div class="tools">' +
      round(muted ? "开启声音" : "关闭声音", muted ? "mute" : "audio", () => {
        toggle();
        view();
      }) +
      round("操作设置", "settings", keys) +
      round("切换全屏", "full", full) +
      languageButton() +
      (devTools ? button("开发选关 · 0", openMap, "dev-link") : "") +
      "</div>";
    out +=
      "<footer><span><kbd>↑</kbd><kbd>↓</kbd> 选择</span><span><kbd>Enter</kbd> 确认</span><span><kbd>Esc</kbd> 返回</span><small>DEMO　·　v0.9.0</small></footer>";
  } else if (page === "audio") {
    const html =
      '<div class="grid">' +
      row("总开关", muted ? "静音" : "开启", () => {
        toggle();
        view();
      }) +
      mixRows() +
      "</div>" +
      '<div class="audition"><h2>场景试听</h2><div class="grid">' +
      row("环境", places[soundZone], (d) => {
        soundZone = (soundZone + d + places.length) % places.length;
        view();
      }) +
      row("配乐", cues[cue][0], (d) => {
        cue = (cue + d + cues.length) % cues.length;
        view();
      }) +
      "</div>" +
      '<div class="grid clips">' +
      samples
        .map(([label, key]) =>
          button(
            label,
            () => {
              if (key === "hit" || key === "heavy")
                bladeSound("preview", 0, key === "hit" ? 0 : 3);
              else if (key === "fireSkill" || key === "boltSkill")
                skillSound("preview", key === "boltSkill" ? 1 : 0);
              else sound(key);
            },
            "row center",
          ),
        )
        .join("") +
      "</div></div>" +
      "<p>" +
      (muted
        ? "当前已静音，请先打开总开关。"
        : "左右调整音量或场景，选择下方音效即可试听。") +
      '</p><div class="grid settings-actions">' +
      button("操作设置", keys, "row center") +
      button("下载许可声明", downloadNotices, "row center") +
      button("返回", back, "row center") +
      "</div>";
    out = panel("SETTINGS", "游戏设置", html, true);
  } else if (page === "lobby") {
    const cards = devices
      .map((dev, i) => {
        const t = i ? 1 - hero : hero;
        return (
          '<section class="card" style="--col:' +
          colors[t] +
          '"><div class="portrait ' +
          (t ? "blue" : "") +
          '"></div><strong>' +
          (i + 1) +
          "P　" +
          heroes[t] +
          "</strong><p>" +
          (t ? "雷闪突进  ·  万雷天引" : "烈焰斩  ·  焚天火柱") +
          "</p>" +
          row("角色", heroes[t], () => {
            if (resume) {
              tip = "续关使用存档中的角色和难度";
              view();
              return;
            }
            hero = 1 - hero;
            view();
          }) +
          row(
            "设备",
            input.label(dev) + (input.devices.includes(dev) ? "" : " 离线"),
            (d) => change(i, d),
          ) +
          "</section>"
        );
      })
      .join("");
    out = panel(
      training
        ? "TRAINING"
        : endless
          ? "SURVIVAL"
          : devices.length === 2
            ? "CO-OP"
            : "SOLO",
      resume ? "续关 · " + chapter[section].places[resume.zone] : "选择侠客",
      '<div class="duel">' +
        cards +
        "</div><nav>" +
        button(resume ? "从石灯出发" : training ? "进入演武场" : "出战", () =>
          launch(),
        ) +
        (!training && !endless && !resume
          ? row(
              "第一章 · 月照归途",
              sectionTitle(section, english),
              (d) => {
                section = cycle([0, 1, 2, 3, 4], section, d);
                view();
              },
              "part",
            )
          : "") +
        (training
          ? ""
          : row("难度", difficultyNames[difficulty], (d) => {
              if (resume) {
                tip = "续关使用存档中的角色和难度";
                view();
                return;
              }
              difficulty = (difficulty + d + 3) % 3;
              view();
            })) +
        button("操作设置", keys) +
        button("返回", back) +
        "</nav><p>↑ ↓ 选择　← → 切换　按手柄任意键连接</p>",
      true,
    );
  } else if (page === "keys") {
    if (!input.devices.includes(editing)) {
      editing = -2;
      bind = -1;
    }
    const map = input.mapping(editing);
    let html = row("输入设备", input.label(editing), (d) => {
      editing = cycle(input.devices, editing, d);
      tip = "";
      view();
    });
    html +=
      '<div class="grid">' +
      names
        .map((n, i) =>
          button(
            n +
              "<b>" +
              (bind === i
                ? "请按键…"
                : editing < 0
                  ? showKey(map[i])
                  : padLabels[+map[i]] || map[i]) +
              "</b>",
            () => {
              bind = i;
              tip = "按下新按键 · Esc 取消";
              view();
            },
            "row test",
          ),
        )
        .join("") +
      "</div>";
    html += row("摇杆死区", Math.round(input.dead * 100) + "%", (d) => {
      input.dead = clampedDead(input.dead + d * 0.05);
      localStorage.tbDead = input.dead;
      view();
    });
    html +=
      '<p id="testing">同时按键测试</p><div class="grid">' +
      button(
        "恢复默认",
        () => {
          input.set(editing, editing < 0 ? defaults[editing + 2] : standard);
          tip = "已重置";
          view();
        },
        "row center",
      ) +
      button("返回", back, "row center") +
      "</div>";
    out = panel("CONTROLS", "操作设置", html, true);
  } else if (page === "upgrade") {
    const g = battle!.road!.progress;
    out = panel(
      "LEVEL  " + g.level,
      g.pending[0],
      '<div class="perks"></div>',
      true,
    );
  } else if (page === "memories") {
    const part = chapter[memory];
    const { img, x, y } = landscape(art, memory, 4);
    const position = memory
      ? `${x > 5 ? 100 : 0}% ${y > 5 ? 100 : 0}%/200% 200%`
      : "center/cover";
    out = panel(
      "NIGHTFALL BLADES",
      "夜行手记",
      row("第一章 · 月照归途", sectionTitle(memory, english), (d) => {
        memory = (memory + chapter.length + d) % chapter.length;
        view();
      }) +
        `<article class="memory" style="background:url('${img.src}') ${position}">
        <div><h2 style="color:${part.color}">${part.memory[0]}</h2><p>${part.memory[1]}</p></div>
      </article><p>苍雷记　·　左右翻页　　${memory + 1} / ${chapter.length}</p>` +
        button("返回江湖录", back),
      true,
    );
  } else if (page === "saves") {
    const { title, html } = saveMenu.screen();
    out = panel("SAVE DATA", title, html, true);
  } else if (page === "journal") {
    const lamps = [1, 2]
      .map((n) => {
        const s = readLamp(n);
        const name = n === 1 ? "单人" : "双人";
        return !s
          ? '<div class="emptyLamp">' + name + "　" + lampStatus(n) + "</div>"
          : button(
              name +
                " · " +
                chapter[s.section].places[s.zone] +
                "<b>" +
                difficultyNames[s.difficulty] +
                "　Lv." +
                s.level +
                "</b>",
              () => {
                if (!battle) setup(n, false, false, s);
                else {
                  tip = "返回主菜单可读取存档";
                  view();
                }
              },
              "row centeritem",
            );
      })
      .join("");
    const records = [1, 2]
      .map(
        (n) =>
          "<tr><th>" +
          n +
          "P</th>" +
          difficultyNames
            .map((_, d) => {
              const best = Number(localStorage["tb-score-road-" + d + "-" + n]),
                waves = Number(localStorage["tb-score-endless-" + d + "-" + n]);
              return (
                "<td>" +
                (best ? clockText(best) : "—") +
                "　/　" +
                (waves || "—") +
                "</td>"
              );
            })
            .join("") +
          "</tr>",
      )
      .join("");
    const count = badges.filter((_, i) => earned(i)).length;
    out = panel(
      "CHRONICLE",
      "江湖录",
      '<p>石灯存档　·　每支队伍进入新区时自动保存</p><div class="grid">' +
        lamps +
        "</div>" +
        "<p>成就　" +
        count +
        " / " +
        badges.length +
        '</p><div class="grid badges">' +
        badges
          .map(
            ([n, d], i) =>
              '<div class="' +
              (earned(i) ? "earned" : "") +
              '"><b>' +
              n +
              "</b>" +
              d +
              "</div>",
          )
          .join("") +
        "</div><p>第一节最佳用时　/　无尽波数</p><table><tr><th>队伍</th>" +
        difficultyNames.map((n) => "<th>" + n + "</th>").join("") +
        "</tr>" +
        records +
        '</table><div class="journal-links">' +
        (battle ? "" : button("存档管理", () => go("saves"), "row center")) +
        button(
          "夜行手记 · 含剧透",
          () => {
            memory = battle?.section ?? 0;
            withArt(["gate", "vista4"], () => go("memories"));
          },
          "row center",
        ) +
        button("返回", back, "row center") +
        "</div>",
      true,
    );
  } else if (page === "gear") {
    const b = battle!,
      r = b.road!,
      g = r.progress,
      shopping = g.vendor >= 0,
      rare = r.events[r.visit]?.merchant;
    const p = b.players[gearPlayer];
    const summary = p.gear
      .map((id, i) => slots[i] + " · " + (items[id]?.[0] ?? "空"))
      .join("　　 ");
    const list = items
      .map(([name, slot, price, desc], id) => {
        const owned = p.bag.includes(id),
          worn = p.gear[slot] === id;
        if (
          !owned &&
          (!shopping ||
            (id >= 12 ? id !== 11 + b.section || !b.section : !rare && id >= 9))
        )
          return "";
        const cost = rare ? Math.floor(price * 0.8) : price;
        return button(
          "<span>" +
            name +
            "　<small>" +
            slots[slot] +
            "</small><em>" +
            desc +
            "</em></span><b>" +
            (worn ? "已装备" : owned ? "换上" : cost + " 文") +
            "</b>",
          () => {
            tip = owned || shopping ? equip(g, p, id, cost) : "尚未获得";
            view();
          },
          "row centeritem gearitem" + (worn ? " on" : ""),
        );
      })
      .join("");
    out = panel(
      rare ? "NIGHT MARKET" : shopping ? "ARMOURY" : "INVENTORY",
      rare ? "神秘商人" : shopping ? "兵器铺" : "行囊",
      row("侠客", heroes[p.type] + "　队伍 " + g.gold + " 文", () => {
        gearPlayer = (gearPlayer + 1) % b.players.length;
        if (shopping) g.vendor = gearPlayer;
        view();
      }) +
        "<p>" +
        summary +
        "</p>" +
        '<div class="grid">' +
        list +
        "</div>" +
        "<p>" +
        (bonded(b, 7) ? "双鱼佩 · 全队增伤　" : "") +
        (bonded(b, 11) ? "同心结 · 共鸣回血　" : "") +
        (rare
          ? "旅途限时八折，另售三件珍品"
          : shopping
            ? "购入后自动装备，同部位旧物保留在行囊"
            : "在商人处购置装备，或到山神祠祈愿") +
        "</p>" +
        button("返回", back),
      true,
    );
  } else if (page === "shop") {
    const b = battle!,
      r = b.road!,
      g = r.progress,
      e = r.events[r.visit];
    const who = row(
      e && !e.merchant ? "祈愿者" : "购买给",
      heroes[b.players[g.vendor].type] +
        "　生命 " +
        b.players[g.vendor].hp +
        "　怒气 " +
        b.players[g.vendor].rage,
      () => {
        if (b.players.length > 1) g.vendor = 1 - g.vendor;
        view();
      },
    );
    const armory = button(
      e ? "查看珍品" : "购买装备",
      () => {
        gearPlayer = g.vendor;
        go("gear");
      },
      "row center",
    );
    if (e && !e.merchant) {
      const item = items[e.item],
        owned = b.players[g.vendor].bag.includes(e.item);
      out = panel(
        "MOUNTAIN SHRINE",
        "山神祠",
        "<p>香火未尽，可许一愿</p>" +
          who +
          "<p>" +
          item[0] +
          "　·　" +
          item[2] +
          " 文　·　" +
          item[3] +
          "</p>" +
          button(
            owned ? "已拥有此物" : "献出 20 生命，获得" + item[0],
            () => {
              if (!owned && r.resolveEvent(true)) back();
              else {
                tip = owned ? "不可重复领取" : "生命需高于 20";
                view();
              }
            },
            "row center",
          ) +
          button(
            "休整 · 全队恢复 34 生命，得 20 文",
            () => {
              if (r.resolveEvent(false)) back();
            },
            "row center",
          ) +
          button("离开", back),
      );
    } else
      out = panel(
        e ? "NIGHT MARKET" : "TRAVELLING MERCHANT",
        e ? "神秘商人" : "云游商人",
        "<p>队伍铜钱　" +
          g.gold +
          "</p>" +
          who +
          armory +
          goods
            .map(([n, d, c], i) =>
              button(
                n + "　<small>" + d + "</small><b>" + c + " 文</b>",
                () => {
                  tip = g.buy(i);
                  view();
                },
                "row centeritem",
              ),
            )
            .join("") +
          (!e && r.atLamp
            ? button(
                "保存到石灯",
                () => {
                  tip = r.save(r.zone, true)
                    ? "已保存当前队伍与装备"
                    : "仅本局可重试";
                  view();
                },
                "row center",
              )
            : "") +
          button("离开", back),
      );
  } else if (page === "play") {
    if (story > 0)
      out =
        '<div class="story" aria-label="' +
        sectionTitle(section, english) +
        '">' +
        button(
          "跳过剧情",
          () => {
            story = 0;
            view();
          },
          "skip",
        ) +
        "</div>";
    else if (!battle!.hide)
      out =
        '<div class="corner">' +
        (devTools && testCell >= 0
          ? button("测试 · 0 选关", openMap, "dev-link")
          : "") +
        round("暂停 · Esc", "pause", back) +
        "</div>";
  } else if (page === "pause") {
    let html =
      "<nav>" +
      button("继续挑战", () => launch(false)) +
      button("重新挑战", () => launch()) +
      button("操作设置", keys) +
      (devTools ? button("演示工具", () => go("debug")) : "") +
      (devTools && testCell >= 0
        ? button("开发选关", openMap, "choice dev-choice")
        : "") +
      button(muted ? "开启声音" : "关闭声音", () => {
        toggle();
        view();
      }) +
      button("返回主菜单", home) +
      "</nav>";
    html +=
      '<div class="grid">' +
      devices
        .map((dev, i) =>
          row(i + 1 + "P", input.label(dev), (d) => change(i, d)),
        )
        .join("") +
      "</div>";
    if (devices.length === 2)
      html += button(
        "2P 退出",
        () => {
          devices.pop();
          battle!.fusion = 0;
          battle!.players.pop();
          const g = battle!.road?.progress;
          if (g) {
            if (g.choosing) {
              g.offers = [];
              g.deal();
            }
            if (g.vendor >= 0) g.vendor = 0;
          }
          if (!battle!.players[0].hp) launch();
          else go("pause");
        },
        "row center",
      );
    if (battle?.road) {
      html +=
        '<div class="grid pack">' +
        button(
          "行囊",
          () => {
            gearPlayer = 0;
            go("gear");
          },
          "row center",
        ) +
        button("江湖录", () => go("journal"), "row center") +
        "</div>";
      html +=
        '<div class="build">' +
        battle.players
          .map(
            (p, i) =>
              '<div style="color:' +
              colors[p.type] +
              '">' +
              (i + 1) +
              "P　再战 " +
              p.lives +
              "　" +
              ([...p.perks].map((n) => perks[n][0]).join(" · ") ||
                "尚未领悟功法") +
              "</div>",
          )
          .join("") +
        "</div>";
    }
    out = panel("PAUSED", "暂 停", html, !!battle?.road);
  } else if (page === "result") {
    const b = battle!,
      win = b.result === "胜利";
    const rank = win
      ? b.elapsed < 320
        ? "S"
        : b.elapsed < 480
          ? "A"
          : "B"
      : endless
        ? b.wave > 10
          ? "S"
          : b.wave > 5
            ? "A"
            : "B"
        : "C";
    const html =
      "<p>" +
      difficultyNames[b.difficulty] +
      "　·　用时 " +
      clockText(b.elapsed) +
      "　·　合体 " +
      b.unions +
      " 次　·　评价 " +
      rank +
      "</p>" +
      "<table><tr><th>侠客</th><th>击败</th><th>伤害</th><th>最高连击</th><th>完美格挡</th><th>救援</th><th>铜钱</th></tr>" +
      b.players
        .map(
          (p, i) =>
            '<tr style="color:' +
            colors[p.type] +
            '"><td>' +
            (i + 1) +
            "P " +
            heroes[p.type] +
            "</td>" +
            Object.values(p.stats)
              .map((v) => "<td>" + v + "</td>")
              .join("") +
            "</tr>",
        )
        .join("") +
      "</table>" +
      "<p>" +
      record +
      "</p>" +
      (win && section === 4
        ? "<p>第一章 · 月照归途　完　｜　青岚村，灯火如初</p>"
        : "") +
      "<nav>" +
      (win && b.road && section < 4
        ? button("下一节 · " + chapter[section + 1].name, () => {
            if (!available()) {
              tip = "请重新连接设备";
              view();
              return;
            }
            withArt(battleArt(b.section + 1, true), () => {
              section = b.section + 1;
              hero = b.players[0].type;
              launch(true, b);
            });
          })
        : "") +
      (devTools && testCell >= 0 ? button("开发选关", openMap) : "") +
      (b.road && !win && testCell < 0
        ? button("从石灯继续", () => {
            b.road!.restore();
            launch(false);
          })
        : "") +
      button("再战一场", () => launch()) +
      button("返回主菜单", home) +
      "</nav>";
    out = panel(
      endless ? "SURVIVAL" : sectionTitle(section, english),
      endless ? "守住 " + (b.wave - 1) + " 波" : win ? "挑战完成" : "挑战失败",
      html,
      true,
    );
  } else if (devTools && page === "director") {
    const b = battle!,
      r = b.road;
    slot = Math.min(slot, b.players.length - 1);
    const enemyList = b.section
      ? [...sectionFoes[b.section - 1], chapter[b.section].boss]
      : enemies;
    const a = b.players[slot],
      valid = perks
        .map((_, i) => i)
        .filter((i) => eligible(i, a.type, b.section));
    if (!valid.includes(ability)) ability = 0;
    let html = '<div class="grid">';
    if (r)
      html +=
        row("场景", r.part.places[zone], (d) => {
          zone = (zone + 5 + d) % 5;
          view();
        }) +
        button(
          "前往场景",
          () => {
            b.demo = true;
            if (testCell >= 0) testCell = section * columns + zone + 1;
            r.resetAt(zone);
            r.save(zone);
            story = 0;
            launch(false);
          },
          "row center",
        ) +
        row("自由镜头", r.free ? "开" : "关", () => {
          b.demo = true;
          r.free = !r.free;
          if (!r.free) {
            r.left = clamp(b.players[0].x - 450, 0, width - 960 / r.zoom);
            r.zone = starts.filter((x) => x <= b.players[0].x).length - 1;
          }
          view();
        });
    html +=
      row("游戏速度", b.rate.toFixed(1) + " ×", (d) => {
        b.demo = true;
        b.rate = clamp(Math.round(b.rate * 10) + d, 1, 20) / 10;
        view();
      }) +
      row("敌人", enemyList[spawnKind], (d) => {
        spawnKind = (spawnKind + 7 + d) % 7;
        view();
      }) +
      button(
        "生成敌人",
        () => {
          b.demo = true;
          b.spawn(spawnKind >= 5);
          const f = b.foes.at(-1)!;
          f.kind = Math.min(5, spawnKind);
          f.boss = spawnKind === 6;
          if (f.boss) f.hp = f.max = 1380 + 250 * b.section;
          tip = "已生成" + enemyList[spawnKind];
          view();
        },
        "row center",
      ) +
      row("目标", heroes[a.type], () => {
        slot = (slot + 1) % b.players.length;
        view();
      }) +
      row("功法", perks[ability][0], (d) => {
        ability = cycle(valid, ability, d);
        view();
      }) +
      button(
        a.perks.has(ability) ? "移除功法" : "授予功法",
        () => {
          b.demo = true;
          if (a.perks.has(ability)) a.perks.delete(ability);
          else a.perks.add(ability);
          view();
        },
        "row center",
      ) +
      row("显示帧率", b.showFps ? "开" : "关", () => {
        b.showFps = !b.showFps;
        view();
      }) +
      "</div><p>自由镜头会暂停战斗，使用 1P 左右移动镜头。演示对局不计纪录。</p><nav>" +
      button("继续挑战", () => {
        story = 0;
        launch(false);
      }) +
      button("返回", back) +
      "</nav>";
    out = panel("DIRECTOR", "场景与角色", html, true);
  } else if (devTools && page === "debug") {
    const b = battle!;
    let html = '<div class="grid">';
    for (const [key, name] of [
      ["hide", "隐藏界面"],
      ["god", "无限生命"],
      ["infinite", "无限技能"],
      ["slow", "慢动作"],
    ] as const)
      html += row(name, b[key] ? "开" : "关", () => {
        b[key] = !b[key];
        if (key !== "hide") b.demo = true;
        view();
      });

    for (const [k, n] of [
      ["stop", "命中停顿"],
      ["camera", "镜头震动"],
      ["debris", "战斗粒子"],
      ["light", "动态光照"],
      ["layers", "分层音效"],
      ["rumble", "手柄震动"],
    ] as const)
      html += row(n, feedback[k] ? "开" : "关", () => {
        feedback[k] = !feedback[k];
        view();
      });
    html += mixRows();
    html +=
      "</div><nav>" +
      button("开发选关 · 0", openMap, "choice dev-choice") +
      button("场景与角色", () => {
        zone = b.road?.zone ?? 0;
        go("director");
      }) +
      button("继续挑战", () => launch(false)) +
      button("返回", back) +
      "</nav><p>战斗中按 1 隐藏界面　3 慢动作<br>4 生成敌人　5 暂停画面　6 前进一帧　Tab 打开工具</p>";
    out = panel("DIRECTOR", "演示工具", html, true);
  }
  if (page === "audio" || page === "pause")
    out += '<div class="tools">' + languageButton() + "</div>";
  ui.innerHTML = out;
  updateUpgrade =
    page === "upgrade"
      ? mountUpgrade(
          ui.querySelector(".perks")!,
          battle!.road!.progress,
          input,
          devices,
        )
      : undefined;
  localizePanel(ui);
  if (actions.length) select(focus);
}
function clampedDead(v: number) {
  return Math.min(0.65, Math.max(0.1, v));
}
function bindKey(k: string) {
  const map = input.mapping(editing).slice(),
    old = map.indexOf(k);
  if (
    editing < 0 &&
    input.mapping(editing === -2 ? -1 : -2).includes(k) &&
    k !== "Escape"
  ) {
    tip = "另一键区已占用，请换一个键";
    view();
    return;
  }
  if (old >= 0) map[old] = map[bind];
  map[bind] = k;
  input.set(editing, map);
  bind = -1;
  tip = "已保存";
  view();
}
let frozen = false;
function tick(dt: number) {
  const changes = input.poll(),
    sig = input.pads.map((p) => p.index + "-" + p.id).join();
  const pads = input.pads.map((p) => p.index);
  if (loading) {
    if (input.pressed("Escape") || pads.some((i) => input.get(i).hit[5]))
      loading.cancel();
    else if (
      actions.length > 1 &&
      (input.pressed("Enter") ||
        input.pressed("Space") ||
        pads.some((i) => input.get(i).hit[6]))
    )
      activate(0);
    return;
  }
  if (deviceSig !== sig) {
    deviceSig = sig;
    if (["upgrade", "shop", "play"].includes(page) && !available()) {
      go("pause", 0, "手柄已断开，请重连或切换下方设备");
      return;
    }
    if (page === "keys" || page === "lobby" || page === "pause") view();
  }
  const key = (k: string) => input.pressed(k);
  const p = pads.find((i) => input.get(i).hit.some(Boolean));
  if (input.raw.size) lastDevice = -2;
  if (p !== undefined) {
    lastDevice = p;
    unlock();
  }
  if (page === "keys") {
    ui.querySelectorAll(".test").forEach((el, j) =>
      el.classList.toggle("on", !!input.get(editing).held[j]),
    );
    const test = document.getElementById("testing")!;
    test.textContent = translate(
      "按键测试　" +
        ([...input.keys].map(showKey).join(" + ") ||
          [...(input.old.get(editing) ?? [])].join(" + ") ||
          "选中动作后确认改键"),
    );
    if (bind >= 0) {
      if (key("Escape")) {
        back();
        return;
      }
      const k = editing < 0 ? [...input.raw][0] : changes.get(editing)?.[0];
      if (k) bindKey(k);
      return;
    }
  }
  const pad = (n: number) => pads.some((i) => input.get(i).hit[n]);
  const shortcut = (code: string) =>
    key(code) && !devices.some((d) => input.mapping(d).includes(code));
  const confirm = key("Enter") || key("Space") || pad(6) || pad(11);
  if (page === "testMap") {
    if (key("Digit0")) return back();
    const up = key("ArrowUp") || key("KeyW") || pad(0);
    if (up || key("ArrowDown") || key("KeyS") || pad(1)) {
      // Five destination rows, one settings row and the footer controls.
      const delta = up ? -columns : columns;
      select(
        focus >= mapSize + columns
          ? up
            ? mapSize
            : 0
          : focus + delta < 0 || focus + delta >= mapSize + columns
            ? mapSize + columns
            : focus + delta,
      );
      if (confirm) activate(focus);
      else sound("menu");
      return;
    }
  } else if (
    devTools &&
    ((page === "home" && key("Digit0")) ||
      (battle && page !== "keys" && shortcut("Digit0")))
  ) {
    openMap();
    return;
  }
  if (page === "upgrade") {
    if (key("Escape") || pad(11)) {
      go("pause");
      return;
    }
    updateUpgrade!(dt);
    if (!battle!.road!.progress.choosing) launch(false);
    return;
  }
  if (page === "play") {
    const b = battle!;
    if (!available()) {
      go("pause", 0, "设备已断开，请切换输入");
      return;
    }
    if (key("Escape") || devices.some((i) => input.get(i).hit[11])) {
      go("pause");
      return;
    }
    if (devTools && testCell >= 0) {
      if (shortcut("Backspace")) return launch();
      if (shortcut("BracketLeft") || shortcut("BracketRight")) {
        const count = columns - 2;
        const next =
          (section * count +
            b.road!.zone +
            (key("BracketLeft") ? -1 : 1) +
            chapter.length * count) %
          (chapter.length * count);
        section = Math.floor(next / count);
        testCell = section * columns + (next % count) + 1;
        return launch();
      }
    }
    if (devTools && shortcut("Tab")) {
      story = 0;
      go("debug");
      return;
    }
    if (story > 0) {
      story -= dt;
      if (story <= 0 || input.raw.size || p !== undefined) {
        story = 0;
        view();
        if (
          devices.length !== 1 ||
          !input.devices.some(
            (i) => !devices.includes(i) && input.get(i).hit[i < 0 ? 4 : 11],
          )
        )
          return;
      } else return;
    }
    if (devices.length === 1) {
      const next = input.devices.find(
        (i) => !devices.includes(i) && input.get(i).hit[i < 0 ? 4 : 11],
      );
      if (next !== undefined) {
        devices.push(next);
        b.join();
      }
    }
    if (devTools) {
      const debugKey = (n: number) => shortcut("Digit" + n);
      if (debugKey(1)) {
        b.hide = !b.hide;
        view();
      }
      if ([3, 4, 5, 6].some(debugKey)) b.demo = true;
      if (debugKey(3)) b.slow = !b.slow;
      if (debugKey(4)) b.spawn();
      if (debugKey(5)) frozen = !frozen;
      if (debugKey(6)) {
        frozen = true;
        step = true;
      }
    }
    if (devTools && b.road?.free) {
      const r = b.road,
        h = input.get(devices[0]).held;
      r.left = clamp(
        r.left + (Number(!!h[3]) - Number(!!h[2])) * dt * 670,
        0,
        width - 960 / r.zoom,
      );
      r.zone = starts.filter((x) => x <= r.center).length - 1;
      return;
    }
    if (!frozen || step) {
      const states = devices.map((i) => input.get(i)),
        dtGame = step ? 1 / 60 : dt * b.rate,
        n = Math.ceil(dtGame / 0.032);
      for (let i = 0; i < n; i++)
        b.update(
          dtGame / n,
          i ? states.map((s) => ({ held: s.held, hit: [] })) : states,
        );
    }
    step = false;
    award(b);
    if (b.result) {
      saveResult(b);
      go("result");
    } else if (b.road?.progress.choosing) go("upgrade");
    else if (b.road && b.road.progress.vendor >= 0) go("shop");
    return;
  }
  if (key("Escape") || pad(5)) {
    back();
    return;
  }
  if (key("ArrowUp") || key("KeyW") || pad(0)) {
    select(focus - 1);
    sound("menu");
  }
  if (key("ArrowDown") || key("KeyS") || pad(1)) {
    select(focus + 1);
    sound("menu");
  }
  if (key("ArrowLeft") || pad(2)) {
    if (ui.querySelector(".sel.row:not(.center)")) activate(focus, -1);
    else select(focus - 1);
  }
  if (key("ArrowRight") || pad(3)) {
    if (ui.querySelector(".sel.row:not(.center)")) activate(focus);
    else select(focus + 1);
  }
  if (confirm) activate(focus);
}
window.addEventListener("blur", () => {
  if (page === "play" || page === "upgrade") go("pause");
});
class Grove extends Phaser.Scene {
  ctx!: CanvasRenderingContext2D;
  create() {
    const surface = this.textures.createCanvas("screen", 960, 540)!;
    this.ctx = surface.context;
    this.add.image(0, 0, "screen").setOrigin(0);
    if (!devTools) return view();
    openMap();
    if (params.get("players") === "2") {
      draft.devices = [-2, -1];
      view();
    }
    const stage = Number(params.get("stage")),
      boss = Number(params.get("boss"));
    const count = columns - 2;
    if (Number.isInteger(boss) && boss >= 1 && boss <= chapter.length)
      startTest(boss * columns - 1);
    else if (
      Number.isInteger(stage) &&
      stage >= 1 &&
      stage <= chapter.length * count
    )
      startTest(
        Math.floor((stage - 1) / count) * columns + ((stage - 1) % count) + 1,
      );
  }
  update(time: number, delta: number) {
    if (battle && delta) battle.fps = battle.fps * 0.9 + 100 / delta;
    tick(Math.min(delta / 1000, 0.04));
    const boss = battle?.foes.find((f) => f.boss);
    if (page === "audio") scoreMode(cues[cue][1], soundZone);
    else
      scoreMode(
        !battle
          ? "menu"
          : page === "result"
            ? "result"
            : page !== "play"
              ? "pause"
              : story > 0
                ? "story"
                : boss
                  ? boss.frenzy
                    ? "rage"
                    : "boss"
                  : battle.foes.some((f) => f.elite)
                    ? "elite"
                    : battle.foes.length
                      ? "combat"
                      : "explore",
        battle?.road?.zone,
        battle?.section,
      );
    if (battle && story > 0) prologue(this.ctx, battle, story);
    else if (battle) render(this.ctx, battle, input, devices);
    else backdrop(this.ctx, time / 1000, true);
  }
}
function boot() {
  new Phaser.Game({
    type: Phaser.CANVAS,
    parent: "stage",
    width: 960,
    height: 540,
    pixelArt: true,
    banner: false,
    scene: Grove,
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false },
  });
}
showLoad(devTools || location.protocol === "file:" ? undefined : menuArt, boot);
