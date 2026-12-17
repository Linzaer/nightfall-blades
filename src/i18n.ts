import translations from "./en.json";

const messages: Record<string, string> = translations;
const preference = "nightfall-language";
function initialLanguage() {
  try {
    const saved = localStorage.getItem(preference);
    if (saved === "zh" || saved === "en") return saved;
  } catch {
    /* Storage may be unavailable on file URLs. */
  }
  return navigator.language.toLowerCase().startsWith("zh") ? "zh" : "en";
}

export let english = initialLanguage() === "en";
function updateDocument() {
  document.documentElement.lang = english ? "en" : "zh-CN";
  document.title = english ? "Nightfall Blades" : "斩夜行｜NIGHTFALL BLADES";
}
updateDocument();

export function toggleLanguage() {
  english = !english;
  updateDocument();
  try {
    localStorage.setItem(preference, english ? "en" : "zh");
  } catch {
    /* Keep the selection for this session. */
  }
}

// Only translate at the display boundary. Combat state, input codes and save
// data must remain identical regardless of the player's language.
const han = /[\u3400-\u9fff]/;
const phrases = new RegExp(
  Object.keys(messages)
    .sort((a, b) => b.length - a.length)
    .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|"),
  "g",
);
export function translate(text: string): string {
  if (!english || !han.test(text)) return text;
  if (messages[text] !== undefined) return messages[text];
  // Composed labels contain player numbers, key bindings, scores and item
  // names. Match the longest phrase first so e.g. a title beats a hero name.
  return text
    .replace(phrases, (key) => messages[key])
    .replaceAll("「", "“")
    .replaceAll("」", "”");
}

export function localizePanel(root: HTMLElement) {
  if (!english) return;
  const nodes = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
    const text = node.nodeValue;
    if (
      text &&
      han.test(text) &&
      !node.parentElement?.matches(".seal,.language")
    ) {
      node.nodeValue = translate(text);
    }
  }
  for (const el of root.querySelectorAll("[title],[aria-label],[alt]")) {
    if (el.classList.contains("language")) continue;
    for (const attr of ["title", "aria-label", "alt"]) {
      const value = el.getAttribute(attr);
      if (value) el.setAttribute(attr, translate(value));
    }
  }
}
