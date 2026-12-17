import song from "./fonts/Song.woff2?inline";
import hei from "./fonts/Hei.woff2?inline";
import kai from "./fonts/Kai.woff2?inline";
import script from "./fonts/Script.woff2?inline";
import brush from "./fonts/Brush.woff2?inline";
import digits from "./fonts/Digits.woff2?inline";

// Shared by CSS, the battle canvas and the standalone capture tools.
const sans = 'NightHei, "PingFang SC", "Microsoft YaHei", sans-serif';
const serif = 'NightSong, "Songti SC", SimSun, serif';
export const type = {
  menu: serif,
  hint: sans,
  story: 'NightKai, "Kaiti SC", KaiTi, ' + serif,
  chapter: "NightScript, NightKai, " + serif,
  skill: "NightBrush, NightKai, " + serif,
  stat: "NightDigits, " + sans,
};
export type TextRole = keyof typeof type;

const files = {
  NightSong: song,
  NightHei: hei,
  NightKai: kai,
  NightScript: script,
  NightBrush: brush,
  NightDigits: digits,
};
let ready: Promise<void[]> | undefined;
export function loadFonts() {
  if (ready) return ready;
  for (const [role, stack] of Object.entries(type))
    document.documentElement.style.setProperty("--font-" + role, stack);
  ready = Promise.all(
    Object.entries(files).map(async ([name, url]) => {
      try {
        const descriptors =
          name === "NightDigits"
            ? { unicodeRange: "U+0030-0039", sizeAdjust: "130%" }
            : {};
        const font = new FontFace(name, `url("${url}")`, descriptors);
        await font.load();
        document.fonts.add(font);
      } catch (error) {
        console.warn("Using fallback for " + name, error);
      }
    }),
  );
  return ready;
}

const latin: Record<TextRole, string> = {
  menu: "Georgia, serif",
  hint: "Arial, sans-serif",
  story: "Georgia, serif",
  chapter: "Georgia, serif",
  skill: "Georgia, serif",
  stat: "Arial, sans-serif",
};
export function face(role: TextRole, px: number) {
  if (document.documentElement.lang !== "en") return px + "px " + type[role];
  const weight = role === "story" || role === "hint" ? "" : "bold ";
  return weight + px + "px " + latin[role];
}
