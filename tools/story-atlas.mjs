import sharp from "sharp";
import { writeFileSync } from "node:fs";
const atlas = [];
for (let sheet = 1; sheet <= 4; sheet++) {
  const {
    data,
    info: { width: w, height: h },
  } = await sharp("public/art/story/enemy" + sheet + ".png")
    .raw()
    .toBuffer({ resolveWithObject: true });
  const rows = new Int32Array(h);
  for (let i = 0; i < w * h; i++)
    if (data[i * 4 + 3] > 95) rows[Math.floor(i / w)]++;
  function bands(projection) {
    const result = [];
    for (let i = 0; i < projection.length; i++)
      if (projection[i] >= 2) {
        const last = result.at(-1);
        if (!last || i - last[1] > 1) result.push([i, i]);
        else last[1] = i;
      }
    return result.filter(([l, r]) => r - l > 30);
  }
  const boxes = [];
  for (const [t, b] of bands(rows)) {
    const cols = new Int32Array(w);
    for (let y = t; y <= b; y++)
      for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 95) cols[x]++;
    // The extended robe and horn just meet the adjacent pose in these two rows.
    if (t > 1100 && sheet === 1) cols[565] = 0;
    if (t > 1100 && sheet === 3) cols[581] = 0;
    for (const [l, r] of bands(cols)) {
      let a = b,
        z = t;
      for (let y = t; y <= b; y++)
        for (let x = l; x <= r; x++)
          if (data[(y * w + x) * 4 + 3] > 95) {
            a = Math.min(a, y);
            z = Math.max(z, y);
          }
      boxes.push([l, a, r - l + 1, z - a + 1]);
    }
  }
  atlas.push(boxes);
}
if (atlas.some((a) => a.length !== 15)) throw Error("sprite count");
writeFileSync("src/story-atlas.json", JSON.stringify(atlas));
