import sharp from "sharp";
import { writeFileSync } from "node:fs";
const rows = [[], [], []];
for (const [sheet, cols] of [
  ["cast", 3],
  ["motion", 4],
  ["reaction", 3],
  ["cuts", 3],
]) {
  const { data, info } = await sharp("public/art/" + sheet + ".png")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const lines = cols === 3 ? [0, 332, 670, 1024] : [0, 332, 665, 1024];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < cols; j++) {
      let l = 1600,
        r = 0,
        t = 1024,
        b = 0;
      const X =
        sheet === "reaction"
          ? [0, 440, 960, 1536]
          : Array.from({ length: cols + 1 }, (_, k) => (k * 1536) / cols);
      const Y =
        sheet === "cuts"
          ? [0, j === 1 ? 344 : 332, j === 1 ? 673 : 661, 1024]
          : lines;
      for (let y = Y[i]; y < Y[i + 1]; y++)
        for (let x = X[j]; x < X[j + 1]; x++) {
          if (data[4 * (info.width * y + x) + 3] > 125) {
            l = Math.min(l, x);
            r = Math.max(r, x);
            t = Math.min(t, y);
            b = Math.max(b, y);
          }
        }
      rows[i].push([l, t, r - l + 1, b - t + 1]);
    }
}
console.log(rows);
writeFileSync("src/atlas.json", JSON.stringify(rows));
