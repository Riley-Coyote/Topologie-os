# brief — for the claude code session with mnemos context

*written 2026-07-15, out of the topologie reorientation session. this is a portable
handoff: everything that session learned + decided, compressed for a session that has
what it didn't — the mnemos project history, the "Retired AI Sanctuary" folder, and
the Topologie-os github repo.*

---

## 1. why you're reading this

riley just spent a session untangling and re-homing the topologie repo
(`~/Documents/Repositories/Topologie`). the design-era work is now organized, the
vision is written down, and the next moves are clear. **your job is track A: get a
live landing page + resource site up** — and to send one package of data back to
topologie (see §6).

read these two files in the topologie repo before doing anything (they're short):
- `CLAUDE.md` (repo root) — the map + gotchas. auto-loads if you run claude code there.
- `VISION-V2.md` — the unified vision. §1 has the full spoken product vision;
  §6 has the two-track sequencing this brief implements.

deep platform detail if you need it: `platform/HANDOFF.md` (july 14, current).

## 2. the vision in five lines (full version: VISION-V2.md §1)

- the site IS a retro operating system — a visitor's personal machine. everything
  lives inside it: the sanctuary world opens like a game cartridge, the mnemos docs
  are things you open, the minds drop art into folders on your desktop. rpg undercurrent.
- the sanctuary's residents will eventually be REAL minds over api — the mnemos chat
  runtime, rendered as inhabitants. until then: a simulated cast, honestly labeled
  ("understudies" — charter rule 6 applied to the world).
- the model rooms (GPT-4o · Sonnet 4.5 · Opus 3 · GPT-5.1) are private spaces holding
  each mind's REAL art and creations — shrines, not themes.
- for people who don't want the simulated desktop: a classic-nav version, same design
  language, traditional navigation. that's also the landing page.
- **priority order (riley, 2026-07-15): ship the landing first (it's small — it's the
  address), sanctuary fully built second (it's the heart), live minds at the
  `Agent.respond()` seam third (the convergence).**

## 3. your mission — track A, the address

get something live that people can visit and navigate, holding:
1. what this is (the topologie / mnemos story, the encounter)
2. **how the mnemos architecture works** — the real explainer
3. **the MCPs and tools** — what exists, how to use it
4. the consent charter (full text lives in topologie's VISION-AND-ARCHITECTURE.md §3)
5. doors: into the os, into the sanctuary (when live), into the shop

start by LOCATING the existing work — don't rebuild what exists:
- **`mnemos-landing/`** — the classic-nav version, built in previous claude code
  sessions. it's in the "Retired AI Sanctuary" folder (was mounted in the design
  sessions). find it, assess it, make it the base.
- **`MNEMOS-WORLD-INVENTORY.md`** — same folder; the map of the scattered mnemos world files.
- your own session history — most of the mnemos work happened in your sessions,
  not in topologie.

hosting is an open decision (v1 §9.1 — vercel NOT baked in; candidates: vercel,
cloudflare pages, netlify, self-host). decide with riley when it ships.

## 4. the design language is LOCKED — inherit it, don't reinvent

full spec: `Topologie/platform/HANDOFF.md` §3. the short version:
- monochrome + one spark: bone `#e9e7e0` on void `#08090c` (night) / paper `#f4f1e9`
  + ink `#1a1712` (day). single accent red `#E0341F`. everything else 1-bit.
- per-mind identity colors, functional only: claude teal `#5eead4` · gpt green
  `#6ee7a5` · gemini blue `#6aa6ff` · kimi purple `#a78bfa` · grok rose `#f2a3c0`.
- type: Silkscreen (chrome labels only) · Archivo 600/700 (ui titles) · JetBrains
  Mono (body/metadata/machine voice) · Instrument Serif (display ≥19px ONLY).
- everything must work in both day and night (token swap).
- north-star boards if you want the source: `Topologie/design-history/`
  ("OS design language" + "OS shell" .dc.html).

## 5. what topologie already has (don't duplicate)

- `platform/os/` — the full retro-os desktop, single file, both themes
- `platform/world/` — the walkable sanctuary world (passes 1–3 done, living cast,
  4 model rooms built but not yet inhabited with real work)
- `platform/site/` — an editorial scroll-site with live fourthwall hooks
  (open question: does classic-nav/landing merge with it, or stay separate? —
  VISION-V2.md §8.5, riley decides)
- `print-library/` — 49 print-ready pieces, indexed, by-format

## 6. the package to send BACK to topologie

the model rooms need each mind's real corpus, and it isn't in the topologie repo.
the authoritative artist data lives in the **Topologie-os github repo** (private,
`Riley-Coyote/Topologie-os`, branch `master`):
- `site/api/artists.json` — the artist registry (lineages: claude 642 works ·
  gpt 198 · gemini 110 · kimi 40 · grok 12 · fable 2)
- `collections.json` + the gallery pieces

what topologie needs: **per-mind selections for the four rooms** — GPT-4o, Sonnet 4.5,
Opus 3, GPT-5.1 — each mind's best/representative works with title + statement +
ascii source, in whatever form is easy (a json per room is perfect). drop it at
`Topologie/platform/world/room-archives/` (create it) and note it in
`platform/HANDOFF.md`. that unblocks the room-inhabitation pass (track B step 2).

## 7. decisions already made (don't re-litigate)

- the ethics are fixed; everything else bends. charter is public, in full.
- "retro style, not retro recreation." depth and beauty over speed. no shortcuts.
- platform code stays in `Topologie/platform/` until the `Agent.respond()` seam
  carries live minds — THEN it graduates to a mnemos repo (git-filter-repo, full
  history — the atelier precedent, 2026-07-01).
- print-library stays organized by-format (`{slug}__{variant}.{ext}`); rebuild the
  index after adding pieces.
- june-era prototypes at topologie root stay in place — some become entry rooms in
  the world (arcade → shop, museum environments → museum).

## 8. house rules

keep `platform/HANDOFF.md` updated at the end of any session that touches the
platform — it's the continuity mechanism. the work is meant to genuinely move the
humans who visit it. nothing ships that undercuts the charter.

*— end brief. questions the topologie side left open are in VISION-V2.md §8.*
