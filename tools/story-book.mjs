// Print the same Chinese text as the editable Markdown manuscript.
import { readFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { chromium } from "playwright";
const root = pathToFileURL(process.cwd() + "/").href;
const [cover, ...pages] = readFileSync("docs/story.md", "utf8")
  .replace("## 第一章月照归途\n\n", "")
  .trim()
  .split(/^#{2,3} /m);
const [name, en, motto, edition] = cover
  .trim()
  .split("\n\n")
  .map((s) => s.replace(/^[#>] /, ""));
const plates = [
  "village",
  "bridge",
  "fog",
  "vista2 0 0",
  "vista2 1 0",
  "vista4 0 1",
  "vista4 1 1",
  "gate",
  "vista0 1 0",
  "vista3 1 1",
  "moon",
];
// Encode each background once for print. The game keeps its lossless pixel art.
const images = new Map();
for (const plate of plates) {
  const [file, quadrant] = plate.split(" ");
  if (images.has(file)) continue;
  const image = await sharp(
    "public/art/" + (quadrant ? "story/" : "") + file + ".png",
  )
    .jpeg({ quality: 92, chromaSubsampling: "4:4:4" })
    .toBuffer();
  images.set(file, "data:image/jpeg;base64," + image.toString("base64"));
}
const chapters = ["前传　/　青岚记事", "人物　/　师门与羁绊"];
function pageMarkup(page, i) {
  const [title, ...paras] = page.trim().split("\n\n");
  const [file, x, y] = plates[i].split(" ");
  const src = images.get(file);
  const img = x
    ? `width:204%;left:${+x ? -103 : -1}%;top:${+y ? -500 : -65}px`
    : "width:100%;top:-27%";
  const heading =
    chapters[i] ?? (i < 7 ? "第一章　/　月照归途" : "后续篇章　/　创作提案");
  return `<section class="sheet ${i > 6 ? "future" : ""}">
 <div class="sky"><img src="${src}" style="${img}"><div class="shade"></div>
 <div class="head">${heading}</div><h1>${title}</h1></div>
 <article>${paras
   .map((p) => {
     if (p.includes("→")) return '<div class="route">' + p + "</div>";
     if (p.startsWith("> "))
       return "<blockquote>" + p.slice(2) + "</blockquote>";
     if (p.startsWith("**")) return "<h2>" + p.slice(2, -2) + "</h2>";
     return "<p>" + p + "</p>";
   })
   .join("")}</article>
 <footer><b>斩夜行</b>　 NIGHTFALL BLADES <span>${String(i + 2).padStart(2, "0")}　/　${pages.length + 1}</span></footer>
 </section>`;
}
const html = `<!doctype html><html lang="zh"><head><base href="${root}"><meta charset="utf-8"><title>${name} · 故事设定与五章大纲</title>
<style>
 @page{size:800px 1120px;margin:0}
 *{box-sizing:border-box}
 body{margin:0;color:#182f3b;font-family:"Songti SC",serif;print-color-adjust:exact}
 section{position:relative;width:800px;height:1120px;overflow:hidden;break-after:page;background:#faf7ef}
 section:last-of-type{break-after:auto}
 .sky{height:272px;position:relative;overflow:hidden;background:#081528}
 .sky img{position:absolute;left:0}
 .shade{position:absolute;inset:0;background:linear-gradient(0deg,#03101bf5, #06182694 39%,#0517350a 92%),linear-gradient(90deg,#02142688,transparent)}
 .head,h1{position:absolute;left:68px;margin:0}
 .head{bottom:99px;font:bold 16px "PingFang SC",sans-serif;letter-spacing:4px;color:#ffdb95}
 h1{bottom:29px;color:white;letter-spacing:5px;font-size:44px}
 article{padding:31px 68px 0;font-size:21px;line-height:1.75}
 p{margin:0 0 14px;text-align:justify}
 .route{font:600 16px "PingFang SC",sans-serif;color:#286367;border-bottom:1px solid #c8b69a;padding:0 0 17px;margin-bottom:22px;text-align:center;white-space:nowrap}
 h2{margin:17px 0 8px;font-size:1.11em;letter-spacing:2px;color:#973f26}
 h2:first-child{margin-top:0}
 blockquote{margin:18px 0 20px;font-weight:bold;border-left:3px solid #bc5d37;color:#73341e;background:#f3ebda;padding:10px 23px;font-size:.98em}
 footer{position:absolute;left:68px;right:68px;bottom:34px;color:#42636e;font:600 13px Georgia,serif;letter-spacing:2px;border-top:1px solid #c1bcae;padding-top:13px}
 footer span{float:right;color:#9c492f}
 .future article{font-size:22px;line-height:1.83}
 .future .sky{height:325px}
 .front{background:linear-gradient(155deg,#021020ee 10%,#04152ab8 36%,#071f3300),url(${images.get("moon")}) 55% 50%/cover;color:white;}
 .front .duo{position:absolute;width:772px;right:-10px;bottom:-171px;mask-image:linear-gradient(90deg,transparent,#000 12%)}
 .front .logo{position:absolute;width:565px;top:123px;left:75px}
 .front .en{position:absolute;top:338px;left:86px;font:600 22px Georgia,serif;letter-spacing:8px;color:#ffe0a0}
 .front .motto{position:absolute;top:397px;left:84px;font-size:24px;letter-spacing:3px;text-shadow:1px 1px 5px #000}
 .edition{position:absolute;top:67px;left:86px;font:500 17px "PingFang SC",sans-serif;letter-spacing:4px;color:#e7d5af}
 .front:after{content:"";position:absolute;bottom:0;left:0;right:0;height:190px;background:linear-gradient(transparent,#011121cc)}
</style></head><body><section class="front"><img class="duo" src="public/art/duo.png"><img class="logo" src="public/art/title.png" alt="${name}"><div class="edition">${edition}</div><div class="en">${en}</div><div class="motto">${motto}</div></section>
${pages.map(pageMarkup).join("")}</body></html>`;
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const page = await browser.newPage();
  await page.goto(root + "docs/story.md");
  await page.setContent(html, { waitUntil: "load" });
  await page.emulateMedia({ media: "print" });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => img.decode()));
    for (const a of document.querySelectorAll("article")) {
      const max = a.nextElementSibling.offsetTop - 12;
      let size = parseFloat(getComputedStyle(a).fontSize);
      while (a.offsetTop + a.offsetHeight > max && size > 17)
        a.style.fontSize = (size -= 0.25) + "px";
      if (a.offsetTop + a.offsetHeight > max || a.scrollWidth > a.clientWidth)
        throw Error("Layout overflow: " + a.innerText.slice(0, 20));
    }
  });
  mkdirSync("output/pdf", { recursive: true });
  await page.pdf({
    path: "output/pdf/Nightfall-Blades-Story.pdf",
    preferCSSPageSize: true,
    printBackground: true,
    tagged: true,
  });
} finally {
  await browser.close();
}
