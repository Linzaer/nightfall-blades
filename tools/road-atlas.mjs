import sharp from "sharp";
import { writeFileSync } from "node:fs";
const result = {};
for (const sheet of ["foes", "props"]) {
  const {
    data,
    info: { width: w, height: h },
  } = await sharp("public/art/" + sheet + ".png")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const boxes = [];
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 3; j++) {
      const xs =
        sheet === "foes"
          ? [
              [0, 149, 314, 500],
              [0, 146, 310, 500],
              [0, 142, 314, 500],
              [0, 140, 306, 500],
              [0, 131, 299, 500],
            ][i]
          : [0, 165, 333, 500];
      const ys =
        sheet === "foes"
          ? [0, 146, 305, 415, 570, 750]
          : [0, 152, 301, 451, 585, 750];
      let l = w,
        r = 0,
        t = h,
        b = 0;
      for (
        let y = Math.round((ys[i] * h) / 750);
        y < Math.round((ys[i + 1] * h) / 750);
        y++
      )
        for (
          let x = Math.round((xs[j] * w) / 500);
          x < Math.round((xs[j + 1] * w) / 500);
          x++
        )
          if (data[4 * (y * w + x) + 3] > 124) {
            l = Math.min(l, x);
            r = Math.max(r, x);
            t = Math.min(t, y);
            b = Math.max(b, y);
          }
      boxes.push([l, t, r - l + 1, b - t + 1]);
    }
  result[sheet] = boxes;
}
writeFileSync("src/road-atlas.json", JSON.stringify(result));
