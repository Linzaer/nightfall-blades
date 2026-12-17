import sharp from "sharp";
import { writeFileSync } from "node:fs";
const {
  data,
  info: { width, height },
} = await sharp("public/art/stances.png")
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });
const rows = [0, 170, 328, 458, 613, 810],
  cols = [0, 169, 352, 540];
const frames = [];
for (let r = 0; r < 5; r++)
  for (let i = 0; i < 3; i++) {
    const left = Math.round((cols[i] * width) / 540),
      right = Math.round((cols[i + 1] * width) / 540),
      top = Math.round((rows[r] * height) / 810),
      bottom = Math.round((rows[r + 1] * height) / 810);
    let l = right,
      t = bottom,
      b = top,
      h = left;
    for (let y = top; y < bottom; y++)
      for (let x = left; x < right; x++) {
        if (data[(y * width + x) * 4 + 3] < 106) continue;
        l = Math.min(l, x);
        h = Math.max(h, x);
        b = Math.max(b, y);
        t = Math.min(t, y);
      }
    if (l <= left || h >= right - 1 || t <= top || b >= bottom - 1 || h < l)
      throw new Error("check frame " + [r, i, l, t, h, b]);
    frames.push([l - 1, t - 1, h - l + 3, b - t + 3]);
  }
writeFileSync("src/stances.json", JSON.stringify(frames) + "\n");
