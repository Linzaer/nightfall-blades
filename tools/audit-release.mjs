// Run after npm run build. No files or reports leave the machine.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, lstatSync } from "node:fs";

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = dir + "/" + name;
    const info = lstatSync(path);
    assert(!info.isSymbolicLink(), "Unexpected link: " + path);
    return info.isDirectory() ? files(path) : [path];
  });
}
const text = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
const assets = ["public", "src/fonts", "docs"]
  .flatMap(files)
  .filter((path) =>
    /\.(png|jpe?g|gif|svg|woff2?|mp3|wav|flac|webp)$/i.test(path),
  )
  .sort();
const hashes = assets.map((path) => {
  const bytes = readFileSync(path);
  const digest = createHash("sha256").update(bytes).digest("hex");
  return digest + "  " + path;
});
if (process.argv.includes("--print-assets")) {
  console.log(hashes.join("\n"));
  process.exit(0);
}
const reviewed = new Set(text("docs/assets.sha256").trim().split("\n"));
for (const line of hashes) {
  assert(
    reviewed.delete(line),
    "Review new or modified asset: " + line.slice(66),
  );
}
assert.equal(reviewed.size, 0, "Update removed assets in docs/assets.sha256");
const licenses = ["LICENSE", "ASSETS.md", "public/THIRD_PARTY_NOTICES.txt"]
  .map(text)
  .join("\n\n");
assert.equal(text("dist/NOTICES.txt"), licenses);
const output = files("dist");
const allowed =
  /^dist\/(?:_headers|index\.html|Nightfall-Blades\.html|(?:THIRD_PARTY_)?NOTICES\.txt|assets\/index-[\w-]+\.(?:js|css)|brush\.svg|foley\.(?:flac|wav)|audio\/field\.(?:flac|wav))$/;
const media = new Set(
  assets.filter((p) => p.startsWith("public/")).map((p) => p.slice(7)),
);
for (const path of output) {
  const src = path.slice(5).replace(/\.webp$/, ".png");
  assert(allowed.test(path) || media.has(src), "Unlisted output: " + path);
}
for (const path of [...output, "output/Nightfall-Blades-DEV.html"]) {
  if (!/\.(?:js|css|html|txt)$/.test(path)) continue;
  const content = readFileSync(path);
  if (path.endsWith(".html"))
    assert(content.includes(licenses), "Missing notices: " + path);
  for (const token of [
    "_rvfcpolyfillmap",
    "mozPresentedFrames",
    "sourceMappingURL=",
    "/Users/",
    "/private/var/",
    "/var/folders/",
    "C:\\Users\\",
    "github_pat_",
    "-----BEGIN PRIVATE KEY-----",
  ]) {
    assert(!content.includes(token), "Review distribution file: " + path);
  }
}
console.log(
  assets.length,
  "asset hashes verified,",
  output.length,
  "web files checked. Notices present in all builds.",
);
