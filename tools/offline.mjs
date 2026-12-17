import { createHash } from "node:crypto";
import { compressAssets } from "./lossless.mjs";
import { dirname, extname } from "node:path";
import { build } from "vite";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const read = (file, encoding = "utf8") =>
  readFileSync("dist/" + file, encoding);
const tracks = [
  "menu",
  "trail",
  "duel",
  "siege",
  "shadow",
  "temple",
  "summit",
  "forge",
  "eclipse",
];
const files = [
  ...Object.values(JSON.parse(readFileSync("src/art-files.json", "utf8"))),
  ...tracks.map((track) => "audio/" + track + ".mp3"),
  "audio/field.wav",
  "foley.wav",
  "brush.svg",
  "THIRD_PARTY_NOTICES.txt",
];
for (const file of files) {
  if (
    !/^(?:art\/(?:story\/)?[a-z0-9]+\.png|audio\/[a-z]+\.(?:mp3|wav)|foley\.wav|brush\.svg|THIRD_PARTY_NOTICES\.txt)$/.test(
      file,
    )
  )
    throw Error("Unexpected runtime file: " + file);
  mkdirSync(dirname("dist/" + file), { recursive: true });
  copyFileSync("public/" + file, "dist/" + file);
}
const assets = await compressAssets();
const types = {
  ".png": "image/png",
  ".webp": "image/webp",
  ".wav": "audio/wav",
  ".flac": "audio/flac",
};
const embedded = Object.fromEntries(
  Object.entries(assets).map(([key, path]) => [
    key,
    "data:" + types[extname(path)] + ";base64," + read(path, "base64"),
  ]),
);
// Both builds use the same CSS variables for image and sound URLs.
const index = read("index.html", "utf8").replace(
  /<style id="media">.*?<\/style>/,
  "",
);
// Version the web assets independently so a new build can reuse unchanged media.
const web = {
  ...assets,
  ...Object.fromEntries(tracks.map((k) => [k, "audio/" + k + ".mp3"])),
};
const urls = Object.fromEntries(
  Object.entries(web).map(([key, path]) => {
    const hash = createHash("sha256")
      .update(read(path))
      .digest("hex")
      .slice(0, 16);
    return [key, "./" + path + "?v=" + hash];
  }),
);
const variables = Object.entries(urls)
  .map(([key, url]) => `--${key}:url("${url}");`)
  .join("");
const preload = ["moon", "duo", "title"]
  .map((key) => `<link rel="preload" as="image" href="${urls[key]}">`)
  .join("");
writeFileSync(
  "dist/index.html",
  index.replace(
    "</head>",
    `${preload}<style id="media">:root{${variables}}</style></head>`,
  ),
);
// Only hashed bundles and versioned media should outlive the document.
writeFileSync(
  "dist/_headers",
  ["/assets/*", "/art/*", "/audio/*", "/" + assets.foley]
    .map(
      (path) =>
        path + "\n  Cache-Control: public, max-age=2592000, immutable\n",
    )
    .join(""),
);
const music = Object.fromEntries(
  tracks.map((k) => [
    k,
    "data:audio/mpeg;base64," + read("audio/" + k + ".mp3", "base64"),
  ]),
);
// Long data URLs exceed browser custom property limits. Expose short blob URLs.
const loader = `<script>
for(const [key,data] of Object.entries(${JSON.stringify({ ...embedded, ...music, brush: "data:image/svg+xml;base64," + read("brush.svg", "base64") })})){
 const [header,base64]=data.split(',')
 const bytes=Uint8Array.from(atob(base64),char=>char.charCodeAt(0))
 const url=URL.createObjectURL(new Blob([bytes],{type:header.slice(5,-7)}))
 document.documentElement.style.setProperty('--'+key,'url('+url+')')
}
</script>`;
// Use exactly the same text in the standalone game and web download.
const notices = index.match(
  /<script [^>]*id="notices"[^>]*>([\s\S]*?)<\/script>/,
)?.[1];
if (!notices) throw Error("Missing notices");
writeFileSync("dist/NOTICES.txt", notices);
function standalone(code) {
  return index
    .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/, (_, file) => {
      const css = read(file).replace(
        /url\(\.\.\/brush\.svg\)/g,
        "var(--brush)",
      );
      return loader + "<style>" + css + "</style>";
    })
    .replace(
      /<script type="module"[^>]*src="([^"]+)"><\/script>/,
      (_, file) => {
        const src = (code ?? read(file)).replace(/<\/script/gi, "<\\/script");
        return '<script type="module">' + src + "</script>";
      },
    );
}
const result = standalone();
writeFileSync("dist/Nightfall-Blades.html", result);
// Reuse the release assets and CSS, but compile a separate JS entry for tools.
// Keep it outside dist so publishing the whole web directory is safe.
const director = await build({
  mode: "director",
  base: "./",
  logLevel: "error",
  build: { write: false, copyPublicDir: false },
});
const entry = director.output.find(
  (file) => file.type === "chunk" && file.isEntry,
);
if (!entry) throw Error("Missing director entry");
mkdirSync("output", { recursive: true });
writeFileSync("output/Nightfall-Blades-DEV.html", standalone(entry.code));
console.log(
  "Nightfall-Blades.html",
  (Buffer.byteLength(result) / 1e6).toFixed(2),
  "MB",
);
