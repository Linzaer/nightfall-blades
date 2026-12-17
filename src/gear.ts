import type { Battle, Fighter } from "./battle";
import type { Progress } from "./progress";
import { sound } from "./sound";
export const slots = ["兵刃", "护甲", "饰物"];
export const items = [
  ["烬锋", 0, 65, "火系招式伤害 +35%"],
  ["鸣霄", 0, 65, "雷系招式伤害 +35%"],
  ["破晓", 0, 85, "每第四击必定暴击"],
  ["玄铁甲", 1, 60, "减伤 18%"],
  ["游龙衣", 1, 55, "闪避冷却缩短 25%"],
  ["逆鳞", 1, 80, "半血以下减伤 35%"],
  ["血玉", 2, 75, "直接命中吸血 8%"],
  ["双鱼佩", 2, 60, "两人存活时全队增伤 12%"],
  ["聚灵珠", 2, 55, "小技能冷却缩短 22%"],
  ["孤月", 0, 110, "暴击间隔缩至三击"],
  ["凤羽", 1, 96, "击败敌人恢复 6 点生命"],
  ["同心结", 2, 90, "接力或共鸣时全队回血 8"],
  ["净心铃", 2, 96, "极限闪避回复 12 点生命"],
  ["霜纹衣", 1, 115, "六成血以下减伤 28%"],
  ["熔金刃", 0, 128, "直接命中额外造成 12 点伤害"],
  ["归魂玉", 2, 139, "完美格挡回满怒气"],
] as const;
export function equip(g: Progress, p: Fighter, id: number, price?: number) {
  const [name, slot] = items[id];
  if (!p.bag.includes(id)) {
    if (price === undefined) return "尚未获得";
    if (g.gold < price) return "铜钱不足";
    g.gold -= price;
    p.bag.push(id);
  }
  p.gear[slot] = id;
  sound("chest", p.x);
  return "已装备 " + name;
}
export function bonded(b: Battle, id: number) {
  return (
    b.players.length === 2 &&
    b.players.every((p) => p.hp > 0) &&
    b.players.some((p) => p.gear[2] === id)
  );
}
export function gearHit(b: Battle, p: Fighter, n: number, elemental: boolean) {
  const [weapon, , charm] = p.gear;
  const period = weapon === 2 ? 4 : weapon === 9 ? 3 : 0;
  const crit = !!period && ++p.tempo % period === 0;
  const bonus = elemental && weapon === p.type ? 1.35 : 1;
  const damage = Math.round(
    (n + (weapon === 14 ? 12 : 0)) *
      bonus *
      (crit ? 1.8 : 1) *
      (bonded(b, 7) ? 1.12 : 1),
  );
  if (charm === 6 && p.hp)
    p.hp = Math.min(p.max, p.hp + Math.max(1, Math.round(damage * 0.08)));
  return { damage, crit };
}
