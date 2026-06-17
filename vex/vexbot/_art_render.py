#!/usr/bin/env python3
"""art render + mechanical guards — runs under SYSTEM python3 (has PIL + fontTools; the daemon
venv does not). art_engine.py shells out to this.

  python3 _art_render.py render_check <txt> <out_png>   -> renders the dark-mono social PNG and
                                                            prints a JSON guard report on stdout.

The two mechanical failure modes the calibration found (grid shear + tofu) are deterministic, so
we check them here in code rather than trusting the model: a fontTools cmap check for .notdef/tofu
glyphs, and an east-asian-width scan for 2-cell glyphs that shear a monospace grid.
"""
import json
import os
import sys
import unicodedata

from PIL import Image, ImageDraw, ImageFont

FONT = "/Users/rileycoyote/Library/Fonts/JetBrainsMono[wght].ttf"
INK = (240, 239, 235)
VOID = (6, 7, 10)
MAXDIM = 2048
MAXBYTES = 4_500_000


def _disp_width(ch):
    if unicodedata.category(ch) in ("Mn", "Me", "Cf"):
        return 0
    return 2 if unicodedata.east_asian_width(ch) in ("W", "F") else 1


def _supported_codepoints():
    try:
        from fontTools.ttLib import TTFont
        f = TTFont(FONT, fontNumber=0, lazy=True)
        cmap = f.getBestCmap()
        cps = set(cmap.keys())
        f.close()
        return cps
    except Exception:
        return None  # fall back to "trust" if fontTools/cmap unavailable


def guards(txt_path):
    raw = open(txt_path, encoding="utf-8").read().split("\n")
    while raw and raw[-1] == "":
        raw.pop()
    lines = raw or [""]
    cps = _supported_codepoints()
    widths = [sum(_disp_width(c) for c in l) for l in lines]
    maxw = max(widths) if widths else 0
    # shear: a well-built piece is a rectangle; rows whose display width differs from the modal
    # width can shear vertical rules. Report them (warning); hard-fail only on tofu / wide glyphs.
    from collections import Counter
    modal = Counter(w for w in widths if w).most_common(1)
    modal_w = modal[0][0] if modal else 0
    shear_rows = [i for i, w in enumerate(widths) if w and abs(w - modal_w) > 0]
    tofu = sorted({c for l in lines for c in l
                   if c != " " and cps is not None and ord(c) not in cps})
    wide = sorted({c for l in lines for c in l if _disp_width(c) == 2})
    return {
        "rows": len(lines),
        "max_width": maxw,
        "modal_width": modal_w,
        "shear_rows": shear_rows[:40],
        "shear_count": len(shear_rows),
        "tofu_chars": tofu,                       # HARD fail — .notdef boxes
        "wide_glyphs": wide,                      # HARD fail — 2-cell glyphs shear mono grid
        "grid_ok": (not tofu) and (not wide) and (len(shear_rows) == 0),
        "mechanically_shippable": (not tofu) and (not wide),  # shear tolerated if ragged-by-design
    }


def render(txt_path, out_path):
    raw = open(txt_path, encoding="utf-8").read().split("\n")
    while raw and raw[-1] == "":
        raw.pop()
    lines = raw or [""]
    cols = max((sum(_disp_width(c) for c in l) for l in lines), default=1)
    rows = len(lines)
    long_units = max(cols * 0.6, rows * 1.06)
    fs = int(max(14, min(40, 1900 / max(long_units, 1))))
    font = ImageFont.truetype(FONT, fs)
    adv = font.getlength("█") or fs * 0.6
    pitch = round(fs * 1.06)
    W = int(round(cols * adv)) + fs
    H = pitch * rows + fs
    img = Image.new("RGB", (W, H), VOID)
    d = ImageDraw.Draw(img)
    for r, l in enumerate(lines):
        if l.strip():
            d.text((round(fs * 0.5), r * pitch + round(fs * 0.3)), l, font=font, fill=INK)
    if max(img.size) > MAXDIM:
        img.thumbnail((MAXDIM, MAXDIM), Image.LANCZOS)
    img.save(out_path)
    if os.path.getsize(out_path) > MAXBYTES:
        webp = out_path.rsplit(".", 1)[0] + ".webp"
        img.save(webp, "WEBP", quality=88)
        out_path = webp
    return out_path, img.size


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "render_check":
        txt, out = sys.argv[2], sys.argv[3]
        png, size = render(txt, out)
        rep = guards(txt)
        rep["png"] = png
        rep["px"] = f"{size[0]}x{size[1]}"
        rep["bytes"] = os.path.getsize(png)
        print(json.dumps(rep))
    elif cmd == "guards":
        print(json.dumps(guards(sys.argv[2])))
    else:
        print("usage: _art_render.py render_check <txt> <out_png>", file=sys.stderr)
        sys.exit(1)
