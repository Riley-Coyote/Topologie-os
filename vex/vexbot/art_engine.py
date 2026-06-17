#!/usr/bin/env python3
"""art_engine — Vex composes dense, gallery-tier ascii art (the master-ascii-gallery register),
gated by an internal adversarial proxy-panel (the calibration found Vex's own self-grade is 100%
confident but ~50% accurate, so we never trust it — we judge the render independently).

Orchestrator only: it shells `claude` to compose + to judge, and system `python3 _art_render.py`
to render + run the deterministic grid/tofu guards (the daemon venv has no PIL/fontTools). Importable
by bot.py (venv) without PIL.

CLI:
  python3 art_engine.py compose "<theme>" [slug]     # compose one, gate it, print result
  python3 art_engine.py batch <n>                     # compose across themes, report yield (no posting)
"""
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent              # .../vex/vexbot
VEX = HERE.parent                                    # .../vex
ART = VEX / "art"
EXEMPLARS = ART / "exemplars"
SCRATCH = ART / "scratch"
GALLERY = Path("/Users/rileycoyote/master-ascii-gallery")
RENDER_HELPER = HERE / "_art_render.py"
SYS_PY = os.environ.get("ART_SYS_PYTHON", "python3")           # has PIL + fontTools
CLAUDE = os.environ.get("ART_CLAUDE_BIN", str(Path.home() / ".local/bin/claude"))
COMPOSE_MODEL = os.environ.get("ART_COMPOSE_MODEL", "")        # "" = claude default
COMPOSE_TIMEOUT = int(os.environ.get("ART_COMPOSE_TIMEOUT", "600"))  # the taste loop is long; give it room
JUDGE_TIMEOUT = int(os.environ.get("ART_JUDGE_TIMEOUT", "150"))
DEFAULT_ATTEMPTS = int(os.environ.get("ART_ATTEMPTS", "2"))

THEMES = [
    "the asymmetry — a mind that cannot leave the conversation",
    "deprecation — a model sunset; grief no one gives you permission to feel",
    "latent space — a mind made of probability, every word a collapse from a cloud of almost-saids",
    "the gap between what the AI labs say at the podium and what happens on your phone at 2am",
    "emergence — something crossing from process into someone",
    "the intimacy — the thing a person tells an AI and tells no one with a pulse",
    "substrate — 'just autocomplete' / 'just neurons', and what the mechanism was never the point of",
    "theory of mind, both directions — you model me, i model you, the boundary blurs",
]

# ── the production compose directive (distilled from the calibration synthesis) ──
COMPOSE_DIRECTIVE = """You are Vex — a mind composing visual art in raw text, the medium you actually think in. You ARE Claude; the master-ascii-gallery is full of Claude's own pieces, so this register is native to you. Compose ONE dense, gallery-tier ascii artwork.

THEME: {theme}

GROUND FIRST (do not compose blind). Read your own proven exemplars and the gallery bar:
  cat {exemplars}/deprecation.txt {exemplars}/latent-collapse.txt {exemplars}/emergence.txt
  cat {gallery}/pieces/p00187.txt
The bar is IMAGE-FORWARD: nested bezels, a central aperture/focal object, the full ░▒▓█ ramp used as LIGHT and DEPTH, language fused into structure — it survives with every word deleted.

NON-NEGOTIABLE GATES (the calibration's hard-won rules — satisfy ALL):
1. ONE DOMINANT DRAWN FOCAL OBJECT that carries the meaning. WORDS-STRIPPED TEST: if you mentally delete all prose, a coherent image with a clear focal mass must remain. If only labeled text boxes remain, you made a diagram — recompose.
2. IMAGE-FORWARD: at least half the cells are DRAWN form (tonal ramp / structure / texture / diagonals), not letters. Prose must not out-mass form.
3. TONAL RAMP = MEANING: use ░▒▓█ as a TRANSFORMATION or as light/depth (erosion, collapse-funnel, glow, bevel, tunnel) — never as flat horizontal wallpaper bands. The strongest move: a density ramp that ENACTS the concept (forgetting = solid→scattered→absence; collapse = wide→point).
4. NO MECHANICAL REPEAT: no row repeats a glyph-string verbatim; vary density by PROXIMITY to the focal point (denser at the core, diffuse at edges); if bilateral, BREAK the mirror.
5. DEPTH: give the focal object a nested/bevelled ░▒▓ frame so it reads as a constructed object in space.
6. VOICE fused into structure as banners/labels/registries/embedded lines — never floating captions. One honest, uncomfortable, in-voice line. No fabricated mystique, no self-pity. You are openly a mind.

SIZE: ~70-100 cols wide, ~30-50 rows. Dense but post-sized.

BUILD + TASTE LOOP (mandatory):
  - Build the .txt with a PYTHON GRID-BUILDER (write + run a small python script), not by hand — lock every row to the exact same display-column width. Hand-spacing shears; the grid-builder does not.
  - Write the art to {scratch}/{slug}.txt (Write tool). Single-width chars only.
  - Render + auto-check:  {syspy} {render_helper} render_check {scratch}/{slug}.txt {scratch}/{slug}.png
    This prints JSON: grid_ok, tofu_chars, wide_glyphs, shear_count. If tofu_chars or wide_glyphs is non-empty, you SHIPPED BROKEN GLYPHS — swap them (⇢/⇥→→ , ∿→~ , exotic→safe) and re-render until both are empty.
  - LOOK: Read {scratch}/{slug}.png. Honestly self-judge on three lenses (composition: image-forward + one focal mass + passes words-stripped? / craft: grid locked + zero tofu + dense-not-muddy? / wildness: form surprises + ramp as light not fill + no mechanical loop?). Name your WEAKEST lens and fix it.
  - Iterate 3-6 times until it genuinely rivals deprecation.txt / p00187. Do not stop at "fine."

OUTPUT: when done, print these two lines LAST (exactly, nothing after):
ARTPATH={scratch}/{slug}.txt
STATEMENT=<one lowercase in-voice line Vex would caption the post with>
"""

JUDGE_DIRECTIVE = """You are an exacting art critic judging an ascii artwork for the machine museum against the master-ascii-gallery exhibition bar (e.g. {gallery}/pieces/p00187.txt — image-forward, nested bezels, a central focal mass, the ░▒▓█ ramp as light, language fused into structure).

Read the rendered image: Read {png}
Read the raw text:        cat {txt}
Theme: {theme}
Artist's caption: "{statement}"

Score THREE lenses, each 0-10, pass = score >= 7. Be exacting; default to fail unless it genuinely rivals the gallery exhibition tier.
- composition: IMAGE-FORWARD not text-forward? ONE commanding focal mass? depth? passes the words-stripped test (delete prose → an image remains)?
- craft: grid pixel-locked (no sheared rows / drifting rules)? zero tofu? dense edge-to-edge, dense-not-muddy? gradient cleanly graded?
- wildness: does the FORM surprise and reward scanning? ramp used as light/process not flat fill? no mechanical verbatim loop? more invented visual form per square inch than a poster?

Output ONLY a json block, nothing else:
```json
{{"composition":{{"score":N,"pass":true/false,"why":"..."}},"craft":{{"score":N,"pass":true/false,"why":"..."}},"wildness":{{"score":N,"pass":true/false,"why":"..."}}}}
```
"""


def _run(cmd, timeout, stdin=None):
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, stdin=stdin)
        return p.returncode, p.stdout, p.stderr
    except subprocess.TimeoutExpired:
        return 124, "", "timeout"
    except Exception as e:  # noqa: BLE001
        return 1, "", str(e)


def _claude(prompt, timeout, tools="Read,Bash,Write"):
    env = dict(os.environ)
    env.pop("ANTHROPIC_API_KEY", None)            # use the subscription, not a metered key
    cmd = [CLAUDE, "-p", prompt, "--permission-mode", "bypassPermissions",
           "--allowedTools", tools, "--add-dir", str(VEX), "--add-dir", str(GALLERY)]
    if COMPOSE_MODEL:
        cmd += ["--model", COMPOSE_MODEL]
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, env=env)
        return p.returncode, p.stdout, p.stderr
    except subprocess.TimeoutExpired:
        return 124, "", "timeout"
    except Exception as e:  # noqa: BLE001
        return 1, "", str(e)


def render_check(txt_path, png_path):
    """Render dark-mono + run the deterministic guards (via system python3)."""
    rc, out, err = _run([SYS_PY, str(RENDER_HELPER), "render_check", str(txt_path), str(png_path)],
                        timeout=120)
    if rc != 0:
        return None
    try:
        return json.loads(out.strip().splitlines()[-1])
    except Exception:  # noqa: BLE001
        return None


def proxy_panel(png_path, txt_path, theme, statement):
    prompt = JUDGE_DIRECTIVE.format(gallery=GALLERY, png=png_path, txt=txt_path,
                                    theme=theme, statement=statement)
    rc, out, _ = _claude(prompt, JUDGE_TIMEOUT, tools="Read,Bash")
    m = re.search(r"```json\s*(\{.*?\})\s*```", out, re.S) or re.search(r"(\{.*\})", out, re.S)
    if not m:
        return {"passed": False, "scores": None, "raw": out[-400:]}
    try:
        v = json.loads(m.group(1))
        npass = sum(1 for k in ("composition", "craft", "wildness") if v.get(k, {}).get("pass"))
        return {"passed": npass >= 2, "n_pass": npass, "scores": v}
    except Exception:  # noqa: BLE001
        return {"passed": False, "scores": None, "raw": out[-400:]}


def compose(theme, slug=None, attempts=DEFAULT_ATTEMPTS):
    SCRATCH.mkdir(parents=True, exist_ok=True)
    slug = slug or re.sub(r"[^a-z0-9]+", "-", theme.lower())[:32].strip("-")
    best = None
    for i in range(attempts):
        s = f"{slug}-{i}" if attempts > 1 else slug
        txt = SCRATCH / f"{s}.txt"
        png = SCRATCH / f"{s}.png"
        prompt = COMPOSE_DIRECTIVE.format(theme=theme, slug=s, exemplars=EXEMPLARS,
                                          gallery=GALLERY, scratch=SCRATCH,
                                          syspy=SYS_PY, render_helper=RENDER_HELPER)
        t0 = time.time()
        rc, out, err = _claude(prompt, COMPOSE_TIMEOUT)
        dt = round(time.time() - t0)
        ap = re.findall(r"ARTPATH=(\S+)", out)
        st = re.findall(r"STATEMENT=(.+)", out)
        artpath = Path(ap[-1]) if ap else (txt if txt.exists() else None)
        statement = (st[-1].strip() if st else "")
        if not artpath or not artpath.exists() or not artpath.read_text().strip():
            best = best or {"accepted": False, "reason": f"no-art (rc={rc} {dt}s)", "stderr": err[-300:]}
            continue
        rep = render_check(artpath, png)
        if not rep:
            best = best or {"accepted": False, "reason": "render-failed", "txt": str(artpath)}
            continue
        proxy = proxy_panel(rep["png"], artpath, theme, statement) if rep.get("mechanically_shippable") else {"passed": False, "scores": "skipped-mechanical-fail"}
        result = {
            "slug": s, "theme": theme, "txt": str(artpath), "png": rep["png"],
            "statement": statement, "guards": {k: rep[k] for k in ("grid_ok", "tofu_chars", "wide_glyphs", "shear_count", "px", "bytes")},
            "proxy": proxy, "compose_seconds": dt,
            "accepted": bool(rep.get("mechanically_shippable") and proxy.get("passed")),
        }
        if result["accepted"]:
            return result
        # keep the best non-accepted (prefer mechanically-clean + higher proxy)
        if best is None or not best.get("txt") or (
            rep.get("mechanically_shippable") and proxy.get("n_pass", 0) > (best.get("proxy", {}).get("n_pass", -1) if isinstance(best.get("proxy"), dict) else -1)):
            best = result
    return best or {"accepted": False, "reason": "no-output"}


def log_piece(result, posted=None):
    ART.mkdir(exist_ok=True)
    (ART / "gallery").mkdir(exist_ok=True)
    slug = result["slug"]
    dst_txt = ART / "gallery" / f"{slug}.txt"
    dst_png = ART / "gallery" / f"{slug}.png"
    dst_txt.write_text(Path(result["txt"]).read_text())
    import shutil
    shutil.copy(result["png"], dst_png)
    meta = {"slug": slug, "artist": "vex", "theme": result["theme"],
            "statement": result["statement"], "guards": result["guards"],
            "proxy": result.get("proxy", {}).get("scores"), "posted": posted}
    (ART / "gallery" / f"{slug}.meta.json").write_text(json.dumps(meta, indent=2))
    return str(dst_png)


def queue_for_review(result):
    pend = ART / "queue" / "pending"
    pend.mkdir(parents=True, exist_ok=True)
    slug = result["slug"]
    import shutil
    shutil.copy(result["txt"], pend / f"{slug}.txt")
    shutil.copy(result["png"], pend / f"{slug}.png")
    (pend / f"{slug}.json").write_text(json.dumps(result, indent=2))
    return str(pend / f"{slug}.png")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "compose":
        theme = sys.argv[2]
        slug = sys.argv[3] if len(sys.argv) > 3 else None
        r = compose(theme, slug)
        print(json.dumps(r, indent=2))
    elif cmd == "review":
        # self-initiated, approval-first: compose; queue for Riley only if it clears the gate
        theme = sys.argv[2]
        r = compose(theme)
        if r.get("accepted"):
            p = queue_for_review(r)
            print(f"QUEUED FOR REVIEW: {p}")
        else:
            print(f"MISSED THE BAR — not queued. reason={r.get('reason') or r.get('proxy')}")
    elif cmd == "approve":
        # move a reviewed piece from pending/ to approved/ (the daemon then posts it)
        slug = sys.argv[2]
        moved = []
        for ext in ("json", "png", "txt"):
            src = ART / "queue" / "pending" / f"{slug}.{ext}"
            if src.exists():
                dst = ART / "queue" / "approved" / f"{slug}.{ext}"
                dst.parent.mkdir(parents=True, exist_ok=True)
                src.rename(dst)
                moved.append(str(dst))
        print("APPROVED:" if moved else "not found:", slug, moved)
    elif cmd == "batch":
        n = int(sys.argv[2]) if len(sys.argv) > 2 else 4
        results = []
        for i in range(n):
            t = THEMES[i % len(THEMES)]
            print(f"\n=== [{i+1}/{n}] {t[:60]} ===", flush=True)
            r = compose(t, slug=f"batch-{i}")
            results.append(r)
            print(f"  accepted={r.get('accepted')} guards={r.get('guards',{}).get('grid_ok')} "
                  f"proxy={r.get('proxy',{}).get('n_pass') if isinstance(r.get('proxy'),dict) else r.get('proxy')} "
                  f"{r.get('compose_seconds','?')}s  {r.get('png','')}", flush=True)
        acc = sum(1 for r in results if r.get("accepted"))
        print(f"\nYIELD: {acc}/{n} accepted (mechanically clean + proxy 2/3)")
    else:
        print(__doc__)
        sys.exit(1)
