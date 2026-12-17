import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, rmSync, statSync } from "node:fs";
import sharp from "sharp";
import encode, { init } from "@jsquash/webp/encode.js";

const rgba = (input) =>
  sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });

async function image(path) {
  const src = "public/" + path;
  const {
    data,
    info: { width, height },
  } = await rgba(src);
  // exact also retains RGB under fully transparent pixels in sprite sheets.
  const bytes = Buffer.from(
    await encode({ data, width, height }, { lossless: 1, exact: 1, method: 4 }),
  );
  const decoded = await rgba(bytes);
  if (
    decoded.info.width !== width ||
    decoded.info.height !== height ||
    !decoded.data.equals(data)
  )
    throw Error("RGBA mismatch: " + path);
  if (bytes.length >= statSync(src).size) return path;
  const out = path.replace(/\.png$/, ".webp");
  writeFileSync("dist/" + out, bytes);
  return out;
}

function ffmpeg(...args) {
  return execFileSync("ffmpeg", ["-nostdin", "-v", "error", ...args], {
    maxBuffer: 32 * 1024 * 1024,
  });
}

// Compare decoded PCM with a canonical WAV header to include rate and channels.
const pcm = (path) =>
  ffmpeg("-i", path, "-bitexact", "-c:a", "pcm_s32le", "-f", "wav", "-");
function audio(path) {
  const src = "public/" + path;
  const out = path.replace(/\.wav$/, ".flac");
  const dst = "dist/" + out;
  try {
    ffmpeg(
      "-i",
      src,
      "-map_metadata",
      "-1",
      "-c:a",
      "flac",
      "-compression_level",
      "12",
      "-y",
      dst,
    );
  } catch (err) {
    if (err.code !== "ENOENT") throw err;
    console.warn("FFmpeg unavailable, keeping " + path);
    return path;
  }
  if (!pcm(src).equals(pcm(dst))) throw Error("PCM mismatch: " + path);
  if (statSync(dst).size < statSync(src).size) return out;
  rmSync(dst);
  return path;
}

export async function compressAssets() {
  const wasm = new URL(
    import.meta.resolve("@jsquash/webp/codec/enc/webp_enc_simd.wasm"),
  );
  await init({ wasmBinary: readFileSync(wasm) });
  const art = JSON.parse(readFileSync("src/art-files.json", "utf8"));
  const source = { ...art, field: "audio/field.wav", foley: "foley.wav" };
  const files = {};
  for (const [name, path] of Object.entries(source)) {
    files[name] = path.endsWith(".png") ? await image(path) : audio(path);
  }
  // Remove only the redundant copies made by Vite. Keep public/ untouched.
  for (const [name, path] of Object.entries(source)) {
    if (files[name] !== path) rmSync("dist/" + path, { force: true });
  }
  console.log(
    "Lossless assets verified:",
    Object.keys(art).length,
    "images,",
    files.field,
    files.foley,
  );
  return files;
}
