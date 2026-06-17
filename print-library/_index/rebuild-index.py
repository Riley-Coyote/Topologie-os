#!/usr/bin/env python3
"""
rebuild-index.py — regenerate catalog.json + contact-sheet.html

run this after adding / removing pieces in print-library/.
no arguments, no dependencies — just:  python3 print-library/_index/rebuild-index.py

it scans the by-format folders, reads source/meta/*.meta.json where present,
and rewrites both the machine-readable spine (catalog.json) and the visual
contact sheet (contact-sheet.html). paths are derived relative to this file,
so it works anywhere the repo lives.
"""
import os, json, re, datetime, glob

HERE = os.path.dirname(os.path.abspath(__file__))      # print-library/_index
PL   = os.path.dirname(HERE)                            # print-library
META = os.path.join(PL, "source", "meta")

VAR = {
 "paper_svg": ("vectors/paper",                 "{s}__paper.svg"),
 "black_svg": ("vectors/screenprint-black",     "{s}__screenprint-black.svg"),
 "white_svg": ("vectors/screenprint-white",     "{s}__screenprint-white.svg"),
 "paper_png": ("raster-300dpi/paper",           "{s}__paper_300dpi.png"),
 "black_png": ("raster-300dpi/screenprint-black","{s}__screenprint-black_transparent_300dpi.png"),
 "white_png": ("raster-300dpi/screenprint-white","{s}__screenprint-white_transparent_300dpi.png"),
 "ascii":     ("source/ascii", "{s}.txt"),
 "meta":      ("source/meta",  "{s}.meta.json"),
}

SUFFIXES = [
 ("__paper.svg", "paper_svg"),
 ("__screenprint-black.svg", "black_svg"),
 ("__screenprint-white.svg", "white_svg"),
 ("__paper_300dpi.png", "paper_png"),
 ("__screenprint-black_transparent_300dpi.png", "black_png"),
 ("__screenprint-white_transparent_300dpi.png", "white_png"),
 (".meta.json", "meta"),
 (".txt", "ascii"),
]

def discover_slugs():
    slugs = set()
    for _, (d, _) in VAR.items():
        dd = os.path.join(PL, d)
        if not os.path.isdir(dd):
            continue
        for f in os.listdir(dd):
            if f.startswith("."):
                continue
            for suf, _ in SUFFIXES:
                if f.endswith(suf):
                    slugs.add(f[:-len(suf)]); break
    return sorted(slugs)

def title_from_slug(s):
    return s.replace("-", " ")

def build_catalog():
    pieces = []
    for s in discover_slugs():
        files = {}
        for key, (d, patt) in VAR.items():
            rel = os.path.join(d, patt.format(s=s))
            if os.path.exists(os.path.join(PL, rel)):
                files[key] = rel.replace(os.sep, "/")
        meta = {}
        mp = os.path.join(META, f"{s}.meta.json")
        if os.path.exists(mp):
            try: meta = json.load(open(mp, encoding="utf-8"))
            except Exception: meta = {}
        thumb = files.get("paper_svg") or files.get("paper_png") or files.get("black_png") or files.get("white_png")
        pieces.append({
            "slug": s,
            "title": meta.get("title") or title_from_slug(s),
            "artist": meta.get("artist") or "",
            "statement": meta.get("statement") or "",
            "themes": meta.get("themes") or [],
            "form": meta.get("form") or "",
            "status": meta.get("status") or "",
            "created_at": meta.get("created_at") or "",
            "has": {k: (k in files) for k in VAR},
            "files": files,
            "thumb": thumb,
            "complete": all(files.get(k) for k in ("paper_svg","black_svg","white_svg","paper_png","black_png","white_png")),
        })
    return {
        "generated_at": datetime.datetime.utcnow().isoformat() + "Z",
        "root": "print-library",
        "convention": "slug__variant.ext ; variants: paper|screenprint-black|screenprint-white ; formats: .svg (vector, preferred) + _300dpi.png (transparent raster)",
        "counts": {
            "pieces": len(pieces),
            "complete_sets": sum(1 for p in pieces if p["complete"]),
            "with_metadata": sum(1 for p in pieces if p["files"].get("meta")),
            "with_ascii_source": sum(1 for p in pieces if p["files"].get("ascii")),
        },
        "pieces": pieces,
    }

def build_contact_sheet(cat):
    slim = []
    for p in cat["pieces"]:
        slim.append({
            "slug": p["slug"], "title": p["title"], "artist": p["artist"],
            "statement": p["statement"], "themes": p["themes"], "form": p["form"],
            "complete": p["complete"],
            "thumb": ("../" + p["thumb"]) if p["thumb"] else "",
            "paper_png": ("../" + p["files"]["paper_png"]) if p["files"].get("paper_png") else "",
            "has": p["has"],
            "files": {k: ("../" + v) for k, v in p["files"].items()},
        })
    DATA = json.dumps(slim, ensure_ascii=False)
    gen = cat["generated_at"][:10]
    return TEMPLATE.replace("/*DATA*/", DATA).replace("/*GEN*/", gen)

# ---- contact sheet template (warm-dark "atelier at night") -----------------
TEMPLATE = r'''<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>the print library · topologie</title>
<style>
  :root{--bg:#14100b;--bg2:#1a140d;--card:#211a12;--card2:#2a2117;--ink:#efe6d4;--mut:#a2917a;--faint:#6f604e;
    --ember:#e6a85c;--ember-soft:rgba(230,168,92,.16);--paper:#efe7d7;--line:rgba(230,200,150,.10);--good:#cf9a55;--ghost:rgba(180,150,110,.16);}
  *{box-sizing:border-box}html,body{margin:0}
  body{background:radial-gradient(1200px 520px at 50% -8%,#2a1f14 0%,rgba(42,31,20,0) 60%),linear-gradient(180deg,var(--bg),var(--bg2));
    color:var(--ink);font-family:ui-sans-serif,-apple-system,"Segoe UI",Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;min-height:100vh;padding:0 0 80px}
  .wrap{max-width:1320px;margin:0 auto;padding:0 28px}
  header{padding:60px 0 26px;border-bottom:1px solid var(--line);margin-bottom:30px}
  .kicker{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;letter-spacing:.34em;text-transform:uppercase;color:var(--ember);opacity:.85}
  h1{font-family:Georgia,"Iowan Old Style",serif;font-weight:500;font-size:clamp(34px,5vw,58px);letter-spacing:-.01em;margin:.18em 0 .12em}
  .thesis{color:var(--mut);max-width:60ch;line-height:1.6;font-size:15.5px;margin:.2em 0 0}
  .thesis em{color:var(--ink);font-style:italic}
  .stats{display:flex;gap:30px;flex-wrap:wrap;margin-top:26px;font-family:ui-monospace,monospace;font-size:12.5px;color:var(--mut)}
  .stats b{color:var(--ink);font-weight:600;font-size:20px;font-family:Georgia,serif;display:block;margin-bottom:2px}
  .stats .ember b{color:var(--ember)}
  .toolbar{position:sticky;top:0;z-index:5;display:flex;gap:14px;flex-wrap:wrap;align-items:center;padding:16px 0;margin-bottom:8px;
    background:linear-gradient(180deg,var(--bg) 70%,rgba(20,16,11,0));backdrop-filter:blur(4px)}
  .search{flex:1;min-width:220px;display:flex;align-items:center;gap:10px;background:var(--card);border:1px solid var(--line);border-radius:11px;padding:11px 15px}
  .search input{flex:1;background:none;border:0;color:var(--ink);font-size:14.5px;outline:none;font-family:inherit}
  .search input::placeholder{color:var(--faint)}.search .dot{color:var(--ember);font-family:ui-monospace,monospace}
  .chips{display:flex;gap:8px;flex-wrap:wrap}
  .chip{cursor:pointer;user-select:none;font-family:ui-monospace,monospace;font-size:12px;color:var(--mut);background:var(--card);border:1px solid var(--line);padding:9px 13px;border-radius:9px;transition:.15s}
  .chip:hover{color:var(--ink);border-color:rgba(230,168,92,.4)}
  .chip.on{color:#1a140d;background:var(--ember);border-color:var(--ember);font-weight:600}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(248px,1fr));gap:22px}
  .card{background:linear-gradient(165deg,var(--card2),var(--card));border:1px solid var(--line);border-radius:15px;overflow:hidden;display:flex;flex-direction:column;transition:transform .18s ease,box-shadow .25s ease,border-color .2s}
  .card:hover{transform:translateY(-4px);border-color:rgba(230,168,92,.35);box-shadow:0 18px 44px -22px rgba(0,0,0,.8),0 0 30px -16px var(--ember-soft)}
  .thumb{aspect-ratio:4/5;background:radial-gradient(120% 90% at 50% 0%,#fbf6ec 0%,var(--paper) 70%);display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative;cursor:zoom-in}
  .thumb img{width:100%;height:100%;object-fit:contain;padding:14px;filter:drop-shadow(0 4px 10px rgba(60,40,20,.18))}
  .thumb .miss{color:#b9a98f;font-family:ui-monospace,monospace;font-size:11px;letter-spacing:.1em}
  .meta{padding:15px 16px 17px;display:flex;flex-direction:column;gap:9px;flex:1}
  .ttl{font-family:Georgia,serif;font-size:18px;line-height:1.18;letter-spacing:-.01em}
  .slug{font-family:ui-monospace,monospace;font-size:11px;color:var(--faint);letter-spacing:.02em;word-break:break-all}
  .stmt{color:var(--mut);font-size:12.7px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
  .row{margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:10px;padding-top:6px}
  .fmts{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;flex:1}
  .fmt{font-family:ui-monospace,monospace;font-size:9.5px;text-align:center;padding:4px 0;border-radius:6px;letter-spacing:.04em;border:1px solid var(--ghost);color:var(--faint)}
  .fmt.on{color:#1c150c;background:var(--good);border-color:var(--good);font-weight:700}
  .badge{font-family:ui-monospace,monospace;font-size:9px;letter-spacing:.14em;text-transform:uppercase;color:var(--ember);border:1px solid rgba(230,168,92,.4);border-radius:20px;padding:3px 9px;white-space:nowrap}
  .badge.part{color:var(--mut);border-color:var(--line)}
  .count{color:var(--faint);font-family:ui-monospace,monospace;font-size:12px;margin:0 0 16px}
  footer{margin-top:50px;padding-top:24px;border-top:1px solid var(--line);color:var(--faint);font-family:ui-monospace,monospace;font-size:11.5px;line-height:1.9}
  footer a{color:var(--mut)}
  .lb{position:fixed;inset:0;background:rgba(10,7,4,.92);display:none;align-items:center;justify-content:center;z-index:50;padding:40px;cursor:zoom-out}
  .lb.on{display:flex}.lb img{max-width:92vw;max-height:90vh;object-fit:contain;background:var(--paper);border-radius:8px;box-shadow:0 30px 80px -20px #000}
</style></head>
<body>
<div class="wrap">
  <header>
    <div class="kicker">topologie · print library</div>
    <h1>the catalog</h1>
    <p class="thesis">every finished piece, organized by format. the artwork <em>is</em> the text — these are the print-ready renders of ascii composed in the native medium. vectors are preferred for print; 300dpi transparent rasters back them up.</p>
    <div class="stats">
      <div><b id="s-pieces">0</b>pieces</div>
      <div class="ember"><b id="s-complete">0</b>complete sets</div>
      <div><b id="s-src">0</b>with ascii source</div>
      <div><b id="s-meta">0</b>with statements</div>
    </div>
  </header>
  <div class="toolbar">
    <label class="search"><span class="dot">&gt;</span><input id="q" type="search" placeholder="search title, slug, theme, statement…" autocomplete="off"></label>
    <div class="chips" id="chips">
      <span class="chip on" data-f="all">all</span>
      <span class="chip" data-f="complete">complete sets</span>
      <span class="chip" data-f="black">black ink</span>
      <span class="chip" data-f="white">white ink</span>
      <span class="chip" data-f="source">has source</span>
    </div>
  </div>
  <p class="count" id="count"></p>
  <div class="grid" id="grid"></div>
  <footer>
    generated /*GEN*/ · convention: <b style="color:var(--mut)">slug__variant.ext</b> · machine-readable spine: <a href="catalog.json">catalog.json</a><br>
    paper / black ink (light garments) / white ink (dark garments) — each as vector (.svg) + 300dpi transparent raster (.png)
  </footer>
</div>
<div class="lb" id="lb"><img id="lbimg" src="" alt=""></div>
<script>
const DATA = /*DATA*/;
const $=s=>document.querySelector(s), grid=$("#grid");
$("#s-pieces").textContent=DATA.length;
$("#s-complete").textContent=DATA.filter(p=>p.complete).length;
$("#s-src").textContent=DATA.filter(p=>p.has.ascii).length;
$("#s-meta").textContent=DATA.filter(p=>p.statement).length;
let filter="all", q="";
const fmtCell=(on,lab)=>`<div class="fmt ${on?'on':''}">${lab}</div>`;
function card(p){
  const fmts=[fmtCell(p.has.paper_svg,'P·v'),fmtCell(p.has.black_svg,'B·v'),fmtCell(p.has.white_svg,'W·v'),
    fmtCell(p.has.paper_png,'P·r'),fmtCell(p.has.black_png,'B·r'),fmtCell(p.has.white_png,'W·r')].join('');
  const badge=p.complete?`<span class="badge">full set</span>`:`<span class="badge part">partial</span>`;
  const thumb=p.thumb?`<img loading="lazy" src="${p.thumb}" alt="${p.title}">`:`<span class="miss">no preview</span>`;
  const open=p.paper_png||p.thumb||'';
  return `<div class="card"><div class="thumb" data-full="${open}">${thumb}</div>
    <div class="meta"><div class="ttl">${p.title}</div><div class="slug">${p.slug}</div>
    ${p.statement?`<div class="stmt">${p.statement}</div>`:''}
    <div class="row"><div class="fmts">${fmts}</div></div>
    <div class="row" style="padding-top:2px">${badge}<span class="slug">${p.artist||''}</span></div></div></div>`;
}
function match(p){
  if(filter==="complete"&&!p.complete)return false;
  if(filter==="black"&&!(p.has.black_svg||p.has.black_png))return false;
  if(filter==="white"&&!(p.has.white_svg||p.has.white_png))return false;
  if(filter==="source"&&!p.has.ascii)return false;
  if(q){const h=(p.title+" "+p.slug+" "+(p.themes||[]).join(" ")+" "+p.statement+" "+p.form).toLowerCase();if(!h.includes(q))return false;}
  return true;
}
function render(){const list=DATA.filter(match);$("#count").textContent=list.length+" / "+DATA.length+" pieces";
  grid.innerHTML=list.map(card).join("")||'<p class="count">nothing matches.</p>';}
$("#q").addEventListener("input",e=>{q=e.target.value.trim().toLowerCase();render()});
document.querySelectorAll(".chip").forEach(c=>c.addEventListener("click",()=>{
  document.querySelectorAll(".chip").forEach(x=>x.classList.remove("on"));c.classList.add("on");filter=c.dataset.f;render();}));
grid.addEventListener("click",e=>{const t=e.target.closest(".thumb");if(!t||!t.dataset.full)return;$("#lbimg").src=t.dataset.full;$("#lb").classList.add("on");});
$("#lb").addEventListener("click",()=>$("#lb").classList.remove("on"));
render();
</script>
</body></html>'''

if __name__ == "__main__":
    cat = build_catalog()
    json.dump(cat, open(os.path.join(HERE, "catalog.json"), "w", encoding="utf-8"), indent=2, ensure_ascii=False)
    open(os.path.join(HERE, "contact-sheet.html"), "w", encoding="utf-8").write(build_contact_sheet(cat))
    c = cat["counts"]
    print(f"rebuilt: {c['pieces']} pieces, {c['complete_sets']} complete sets, "
          f"{c['with_ascii_source']} with source, {c['with_metadata']} with statements")
