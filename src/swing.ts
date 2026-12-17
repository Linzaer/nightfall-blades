// Three light cuts and a standalone heavy. Timing is in local fighter seconds.
const ember = [
  {
    wind: 0.081,
    recovery: 0.148,
    step: 19,
    stop: 0.05,
    start: 0.28,
  },
  {
    wind: 0.077,
    recovery: 0.144,
    step: 22,
    stop: 0.06,
    start: 0.26,
  },
  {
    wind: 0.11,
    recovery: 0.2,
    step: 29,
    stop: 0.095,
    start: 0.46,
  },
  {
    wind: 0.166,
    recovery: 0.282,
    step: 34,
    stop: 0.115,
    start: 0.58,
  },
];
// Shorter stops and smaller steps keep the twin blades quick.
const thunder = [
  { wind: 0.052, recovery: 0.117, step: 16, stop: 0.041, start: 0.18 },
  { wind: 0.064, recovery: 0.114, step: 18, stop: 0.052, start: 0.22 },
  { wind: 0.086, recovery: 0.156, step: 24, stop: 0.082, start: 0.35 },
  { wind: 0.113, recovery: 0.226, step: 29, stop: 0.104, start: 0.43 },
];
export class Swing {
  wind: number;
  recovery: number;
  cut;
  constructor(
    public index: number,
    speed: number,
    public blue: boolean,
  ) {
    this.cut = (blue ? thunder : ember)[index];
    this.wind = this.cut.wind / speed;
    this.recovery = this.cut.recovery / speed;
  }
  get reach() {
    return this.index >= 2 ? 162 : 140;
  }
  offset(t: number) {
    const u = Math.max(0, (t - this.cut.start) / (1 - this.cut.start));
    return (
      this.cut.step * u * u - (this.index >= 2 ? 6 : 2) * Math.sin(Math.PI * t)
    );
  }
  // Hold whole atlas poses through hit stop. The trail is drawn by PixelFX.
  pose(wind: number, attack: number) {
    if (this.blue) {
      if (wind > 0) {
        if (this.index === 1) return 12;
        if (this.index === 3) return wind > this.wind * 0.24 ? 5 : 2;
        return 10;
      }
      const remaining = attack / this.recovery;
      if (remaining < 0.23) return 10;
      if (this.index === 1) return remaining > 0.78 ? 2 : 11;
      if (this.index === 2) return remaining > 0.62 ? 2 : 12;
      return this.index === 3 ? 12 : 2;
    }
    if (wind > 0) {
      if (this.index >= 2 && wind <= this.wind * 0.18) return 2;
      if (this.index === 1) return 12; // Start the return cut low.
      return this.index >= 2 && wind < this.wind * 0.82 ? 5 : 10;
    }
    if (attack < this.recovery * 0.26) return 10;
    if (this.index >= 2) return 12;
    if (this.index === 1 && attack <= this.recovery * 0.8) return 11;
    return 2;
  }
}
