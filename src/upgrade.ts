import { english, translate } from "./i18n";
import { colors, heroes } from "./battle";
import { type Inputs, padLabels, showKey } from "./input";
import { type Progress, perks } from "./progress";

const guard = 0.35,
  hold = 0.45;

// A new panel (including resume and chained levels) starts with no active presses.
// Use UI time: hit stop and combat slow motion must not change the hold duration.
export function mountUpgrade(
  root: HTMLElement,
  g: Progress,
  input: Inputs,
  devices: number[],
) {
  let delay = guard;
  const rows = g.offers.map((offers, i) => {
    const type = g.b.players[i].type,
      device = devices[i];
    const map = input.mapping(device);
    const label = (k: number) =>
      device < 0 ? showKey(map[k]) : (padLabels[+map[k]] ?? map[k]);
    const jump = label(6);
    const guide = english
      ? `${label(2)} / ${label(3)} to choose · Hold ${jump} to confirm`
      : `${label(2)} / ${label(3)} 选择　·　长按 ${jump} 确认`;
    const row = document.createElement("div");
    row.style.setProperty("--player", colors[type]);
    row.innerHTML = `<p class="perk-guide"><b>${i + 1}P　${heroes[type]}</b><span></span></p>
      <div class="scrolls">${offers
        .map(
          (id) => `<button type="button" class="scroll" tabindex="-1">
        <strong>${perks[id][0]}</strong><small>${perks[id][1]}</small></button>`,
        )
        .join("")}</div>`;
    root.append(row);
    const hint = row.querySelector("span")!;
    const cards = [...row.querySelectorAll("button")];
    // A number identifies the pointer that started this hold.
    let source: "jump" | number | null = null,
      elapsed = 0;
    function select(j: number) {
      source = null;
      elapsed = 0;
      g.selected[i] = j;
      cards.forEach((card, k) => card.classList.toggle("picked", j === k));
      row.style.setProperty("--fill", "0");
    }
    function confirmed() {
      hint.textContent = translate(
        offers.length ? "已确认　·　等待同伴" : "功法已学满",
      );
      cards.forEach((card) => (card.disabled = true));
      row.style.setProperty("--fill", "1");
    }
    select(g.selected[i]);
    if (g.ready[i]) confirmed();
    else hint.textContent = guide;
    cards.forEach((card, j) => {
      card.onpointerdown = (e) => {
        if (e.button !== 0 || g.ready[i] || delay > 0) return;
        select(j);
        source = e.pointerId;
      };
      const cancel = (e: PointerEvent) => {
        if (source === e.pointerId && !g.ready[i]) select(j);
      };
      card.onpointerup = cancel;
      card.onpointercancel = cancel;
      card.onpointerleave = cancel;
      card.onlostpointercapture = cancel;
    });
    return (dt: number) => {
      if (g.ready[i]) return;
      const { hit, held } = input.get(device);
      // Only a fresh jump edge after the guard can begin a keyboard/pad hold.
      // Restart on every edge, even when a release and repress fall in one frame.
      if (delay <= 0 && (hit[2] || hit[3])) {
        select(
          (g.selected[i] + (hit[3] ? 1 : offers.length - 1)) % offers.length,
        );
      } else if (
        delay <= 0 &&
        hit[6] &&
        (source === null || source === "jump")
      ) {
        source = "jump";
        elapsed = 0;
      }
      if (source === "jump" && !held[6]) select(g.selected[i]);
      if (source !== null) {
        elapsed += dt;
        row.style.setProperty("--fill", String(Math.min(1, elapsed / hold)));
        if (elapsed >= hold) {
          g.choose(i, g.selected[i]);
          confirmed();
          return;
        }
      }
      const message = translate(
        source !== null
          ? "确认中　·　松开取消"
          : held[6]
            ? "请先松开 " + jump + "，再长按确认"
            : guide,
      );
      if (hint.textContent !== message) hint.textContent = message;
    };
  });
  root.insertAdjacentHTML(
    "beforeend",
    `<p class="perk-tip">战斗已暂停　·　长按 ${hold} 秒确认，松开取消　·　也可直接长按功法</p>`,
  );
  return (dt: number) => {
    for (const step of rows) step(dt);
    delay -= dt;
  };
}
