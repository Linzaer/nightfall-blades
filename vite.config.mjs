import { readFileSync } from "node:fs";
import { defineConfig } from "vite";

const read = (name) => readFileSync(name, "utf8").replaceAll("\r\n", "\n");
const phaser = "node_modules/phaser/";
const video = read(phaser + "src/polyfills/requestVideoFrame.js").trim();

export default defineConfig({
  // The packaging script copies only the game's declared runtime files.
  build: { copyPublicDir: false },
  resolve: { alias: { phaser: "phaser/dist/phaser.esm.js" } },
  optimizeDeps: { exclude: ["phaser"] },
  plugins: [
    {
      name: "nightfall-distribution",
      enforce: "pre",
      transform(code, id) {
        if (!id.endsWith("/phaser/dist/phaser.esm.js")) return;
        // The game has no video player. Exclude the separately sourced
        // rvfc-polyfill from both builds without touching the installed package.
        const parts = code.replaceAll("\r\n", "\n").split(video);
        if (!video.includes("_rvfcpolyfillmap") || parts.length !== 2)
          this.error("Review the Phaser video polyfill before upgrading.");
        return { code: parts.join(""), map: null };
      },
      transformIndexHtml() {
        const text = ["LICENSE", "ASSETS.md", "public/THIRD_PARTY_NOTICES.txt"]
          .map(read)
          .join("\n\n");
        if (/<\/script/i.test(text)) throw Error("Unsafe notice text");
        return [
          {
            tag: "script",
            attrs: { type: "text/plain", id: "notices" },
            children: text,
            injectTo: "body",
          },
        ];
      },
    },
  ],
});
