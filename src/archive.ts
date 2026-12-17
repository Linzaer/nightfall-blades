import type { Battle } from "./battle";
export { readLamp, writeLamp, type Snapshot } from "./saves";
export const badges = [
  ["见隙", "成功极限闪避"],
  ["破势", "完成一次完美格挡"],
  ["并肩", "完成双人追击或技能共鸣"],
  ["寻幽", "进入任意密道"],
  ["百炼", "一人穿齐三件装备"],
  ["风雷", "发动合体奥义"],
  ["破月", "击败镇山鬼将"],
  ["十重关", "无尽挑战守住十波"],
] as const;
export const earned = (i: number) =>
  localStorage.getItem("tb-badge-" + i) === "1";
const unlocked = new Set<number>();
export function refreshBadges() {
  unlocked.clear();
  badges.forEach((_, i) => {
    if (earned(i)) unlocked.add(i);
  });
}
refreshBadges();
export function award(b: Battle) {
  if (b.training || b.demo || b.god || b.infinite) return;
  const yes = [
    b.perfect,
    b.players.some((p) => p.stats.parries),
    b.assists,
    b.road?.found.size,
    b.players.some((p) => p.gear.every((id) => id >= 0)),
    b.unions,
    !b.section && b.fallen.some((f) => f.boss),
    b.mode === "endless" && b.wave > 10,
  ];
  for (let i = 0; i < yes.length; i++)
    if (yes[i] && !unlocked.has(i)) {
      unlocked.add(i);
      try {
        localStorage.setItem("tb-badge-" + i, "1");
      } catch {
        continue;
      }
      b.text(b.players[0], "成就 · " + badges[i][0], "#ffdc87");
    }
}
