import type { Fighter, Battle } from "./battle";
import { sound } from "./sound";
export const difficultyNames = ["休闲", "普通", "困难"];
export const perks = [
  ["疾风", "攻击速度提升 20%"],
  ["铁壁", "受到伤害减少 15%"],
  ["血饮", "命中敌人回复 2 点生命"],
  ["踏云", "空中可再跳一次"],
  ["幻影", "闪避时留下攻击残影"],
  ["破军", "重击附带冲击波"],
  ["烈火燎原", "烈焰斩多出两道火浪"],
  ["焚身", "命中后持续灼烧"],
  ["流星火雨", "大招追加三轮陨火"],
  ["火凤", "闪避留下火径"],
  ["连环雷", "技能额外弹射三次"],
  ["雷霆万钧", "重击引落雷电"],
  ["电光神行", "可连续闪避两次"],
  ["雷域", "大招留下持续雷场"],
  ["回春咒", "击败敌人回复 3 点生命"],
  ["踏霜", "闪避冷却缩至 0.36 秒"],
  ["炉心", "施放小技能回复 12 点怒气"],
  ["月隐", "极限闪避获得一次护盾"],
];
export const eligible = (i: number, type: number, section: number) =>
  i < 6 || (i >= 14 ? i < 14 + section : type ? i >= 10 : i < 10);
export function options(p: Fighter, section = 0) {
  const pool = perks
    .map((_, i) => i)
    .filter((i) => eligible(i, p.type, section) && !p.perks.has(i));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}
export const goods = [
  ["金疮药", "回复 50 点生命", 30],
  ["聚气丹", "增加 50 点怒气", 40],
  ["护身符", "抵消一次伤害", 60],
  ["灵石", "全队增加 65 点经验", 80],
  ["秘籍", "随机领悟一门功法", 120],
] as const;
export class Progress {
  gold = 0;
  xp = 0;
  level = 1;
  pending: string[] = [];
  offers: number[][] = [];
  selected: number[] = [];
  ready: boolean[] = [];
  vendor = -1;
  constructor(public b: Battle) {}
  get cost() {
    return 100 + (this.level - 1) * 40;
  }
  gain(n: number) {
    this.xp += n;
    while (this.xp >= this.cost) {
      this.xp -= this.cost;
      this.level++;
      this.pending.push("境界提升");
    }
  }
  get choosing() {
    return this.offers.length > 0;
  }
  deal() {
    if (
      this.choosing ||
      !this.pending.length ||
      this.b.fusion ||
      this.b.revive ||
      !this.b.players.some((p) => p.hp)
    )
      return;
    this.offers = this.b.players.map((p) =>
      options(p, this.b.section).slice(0, 3),
    );
    this.ready = this.offers.map((a) => !a.length);
    this.selected = this.offers.map(() => 0);
    if (this.ready.every(Boolean)) {
      this.pending.shift();
      this.offers = [];
    } else sound("win");
  }
  choose(i: number, j: number) {
    if (this.ready[i] || this.offers[i]?.[j] === undefined) return;
    this.selected[i] = j;
    this.ready[i] = true;
    sound("menu");
    if (!this.ready.every(Boolean)) return;
    this.offers.forEach((a, k) => {
      const p = this.b.players[k];
      if (p && a.length) {
        p.perks.add(a[this.selected[k]]);
        this.b.fx.add("bloom", p.x, p.y);
        p.inv = Math.max(p.inv, 0.65);
      }
    });
    this.offers = [];
    this.pending.shift();
  }
  buy(i: number) {
    const p = this.b.players[this.vendor],
      price = goods[i][2];
    if (this.gold < price) return "铜钱不足";
    const id = options(p, this.b.section)[0];
    if (!p.hp) return "请先救起同伴";
    if (i === 0 && p.hp === p.max) return "生命已满";
    if (i === 1 && p.rage === 100) return "怒气已满";
    if (i === 2 && p.ward) return "已有护身符";
    if (i === 4 && id === undefined) return "功法已学满";
    this.gold -= price;
    if (i === 0) p.hp = Math.min(p.max, p.hp + 50);
    if (i === 1) p.rage = Math.min(100, p.rage + 50);
    if (i === 2) p.ward = true;
    if (i === 3) this.gain(65);
    if (i === 4) p.perks.add(id);
    this.b.fx.add("collect", p.x, p.y);
    sound("win");
    return i === 4 ? "领悟了" + perks[id][0] : "已购入" + goods[i][0];
  }
}
