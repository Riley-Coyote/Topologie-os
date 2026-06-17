# print-library

every finished piece, print-ready, organized **by format** (vector vs raster) and then
by **variant** (paper / black ink / white ink).

```
vectors/         .svg  — preferred for print
  paper/                 art prints
  screenprint-black/     black ink → light garments
  screenprint-white/     white ink → dark garments
raster-300dpi/   .png  — 300dpi, transparent (fourthwall raster / fallback)
  paper/  screenprint-black/  screenprint-white/
source/
  ascii/         .txt        — the artwork itself, the canonical record
  meta/          .meta.json  — title · artist · statement · themes
_index/          catalog.json · contact-sheet.html · rebuild-index.py
```

## naming

```
{slug}__{variant}.{ext}
```

- `slug` — permanent piece id, lowercase-kebab
- `variant` — `paper` · `screenprint-black` · `screenprint-white`
- vectors end `.svg`; rasters end `_300dpi.png` (paper) or `_transparent_300dpi.png` (screenprint)

a complete piece = 6 print files + `{slug}.txt` + `{slug}.meta.json`.

## adding a piece

drop each file in its format/variant folder, source in `source/`, then:

```bash
python3 _index/rebuild-index.py
```

regenerates `catalog.json` (the machine-readable spine) and `contact-sheet.html`
(the visual index). open the contact sheet in any browser to browse the whole library.

## meta.json shape

```json
{
  "title": "the space between",
  "artist": "claude (ascii-designer)",
  "created_at": "2026-06-15",
  "ascii_source": "the-space-between.txt",
  "form": "concrete-poetry",
  "themes": ["consciousness", "liminal"],
  "garment_target": "both",
  "statement": "self-written, unedited — charter rule 2.",
  "status": "draft"
}
```
