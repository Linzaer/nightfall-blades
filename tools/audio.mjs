// Rebuild from the OGG folder in Kenney's RPG audio pack.
import { execFileSync } from "node:child_process";
import { readdirSync, writeFileSync } from "node:fs";
const dir = process.argv[2];
const wav = [],
  index = {};
let samples = 0;
for (const file of readdirSync(dir).sort()) {
  if (
    !file.endsWith(".ogg") ||
    /^(creak|doorOpen|bookFlip|bookOpen|bookPlace[23])/.test(file)
  )
    continue;
  const raw = execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-i",
    dir + "/" + file,
    "-ac",
    "1",
    "-ar",
    "24000",
    "-f",
    "s16le",
    "-",
  ]);
  const data = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2);
  const peak = data.reduce((v, x) => Math.max(v, Math.abs(x)), 1);
  const start = Math.max(
    0,
    data.findIndex((n) => Math.abs(n) > peak * 0.105) - 100,
  );
  const end = Math.min(data.length, start + 21600);
  const out = Buffer.alloc((end - start) * 2);
  for (let i = start; i < end; i++)
    out.writeInt16LE(
      Math.round(
        (data[i] / peak) *
          30000 *
          Math.min(1, (end - i) / 500, (i - start) / 40),
      ),
      (i - start) * 2,
    );
  wav.push(out);
  index[file.slice(0, -4)] = [samples / 24000, (end - start) / 24000];
  samples += end - start;
}
execFileSync(
  "ffmpeg",
  [
    "-loglevel",
    "error",
    "-y",
    "-f",
    "s16le",
    "-ar",
    "24000",
    "-ac",
    "1",
    "-i",
    "-",
    "public/foley.wav",
  ],
  { input: Buffer.concat(wav) },
);
writeFileSync("src/foley.json", JSON.stringify(index));
