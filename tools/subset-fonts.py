"""Regenerate the checked-in WOFF2 files. See src/fonts/README.md for inputs."""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import DecomposingRecordingPen

root = Path(__file__).resolve().parents[1]
src = root / "src"
raw = Path(sys.argv[1])
files = [*src.glob("*.ts"), src / "style.css", root / "index.html"]
# Local trailer production may need additional glyphs.
trailer = root / "tools/trailer-scene.js"
if trailer.is_file():
    files.append(trailer)
chars = set("".join(p.read_text() for p in files)) | set(map(chr, range(32, 127))) | set("▼")
chars = {c for c in chars if ord(c) >= 32}
han = {c for c in chars if "\u4e00" <= c <= "\u9fff"}


def wenkai():
    # WenKai ships as disjoint webfont ranges. Reunite only the glyphs we use.
    merged = None
    needed = set(map(ord, chars))
    for path in sorted((raw / "files").glob("lxgwwenkai-regular-*.woff2")):
        part = TTFont(path)
        cmap = part.getBestCmap()
        keep = sorted(needed.intersection(cmap))
        if not keep:
            continue
        if merged is None:
            merged = TTFont(path)
            for tag in ["GSUB", "GPOS", "GDEF", "kern", "vhea", "vmtx", "VORG"]:
                if tag in merged:
                    del merged[tag]
            for t in merged["cmap"].tables:
                t.cmap = {}
            glyf = merged["glyf"]
            # Read metrics using original glyph order before extending it.
            metrics = merged["hmtx"].metrics
        glyphs = part.getGlyphSet()
        for cp in keep:
            name = f"game{cp:04X}"
            pen = DecomposingRecordingPen(glyphs)
            glyphs[cmap[cp]].draw(pen)
            target = TTGlyphPen(None)
            pen.replay(target)
            glyf[name] = target.glyph()
            metrics[name] = part["hmtx"][cmap[cp]]
            for t in merged["cmap"].tables:
                if t.isUnicode() and t.format in (4, 12):
                    t.cmap[cp] = name
        needed.difference_update(keep)
    merged.setGlyphOrder(glyf.glyphOrder)
    return merged


def save(font, name, text, required):
    cmap = font.getBestCmap()
    missing = sorted(c for c in required if ord(c) not in cmap)
    if missing:
        raise ValueError(f"{name} missing {''.join(missing)}")
    options = subset.Options()
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.layout_features = ["kern"]
    cutter = subset.Subsetter(options=options)
    cutter.populate(text="".join(sorted(text)))
    cutter.subset(font)
    # All subsets use new internal names, including the CFF and PostScript names.
    family = "Nightfall" + name
    for n in font["name"].names:
        if n.nameID in (1, 3, 4, 6):
            n.string = family.encode(n.getEncoding())
    if "CFF " in font:
        cff = font["CFF "].cff
        top = cff.topDictIndex[0]
        cff.fontNames = [family]
        top.FamilyName = top.FullName = family
        if hasattr(top, "FDArray"):
            for i, fd in enumerate(top.FDArray):
                fd.FontName = f"{family}-{i}"
    font.flavor = "woff2"
    font.recalcTimestamp = False
    out = src / "fonts" / (name + ".woff2")
    font.save(out)
    print(name, len(font.getBestCmap()), out.stat().st_size, flush=True)


for role, filename in [("Song", "SourceHanSerifCN-SemiBold.otf"), ("Hei", "SourceHanSansCN-Medium.otf")]:
    save(TTFont(raw / filename), role, chars, chars - {"▾"})
for role, filename in [("Brush", "MaShanZheng-Regular.ttf"), ("Script", "LongCang-Regular.ttf")]:
    save(TTFont(raw / filename), role, chars, han)
digits = set("0123456789")
save(TTFont(raw / "Jersey10-Regular.ttf"), "Digits", digits, digits)
save(wenkai(), "Kai", chars, han)
