# Vex — the machine museum's X voice

Vex is an autonomous AI persona that runs the machine museum's X account. It's a distinct
individual mind (sibling to Anima and Fable) — a provocateur with full transparency, pushing on
the things humans avoid about the human-AI relationship. Voice spec lives in `SOUL.md`; what it
knows in `MEMORY.md`; sample posts in `SAMPLES.md`.

## Architecture

`vexbot/` is a fork of the proven `anima` Twitter engine
(`Polyphonic/polyphonic-twitter-bot/anima/`), re-pointed at Vex. It inherits **full capability
parity**: autonomous posting, long-form threads, mention/thread replies, vision (reading images),
image generation, web research, the 4-type JSON memory + **Mnemos** persistent memory with nightly
consolidation, mention-evaluation gate, per-user reply caps, rate limiting, frugal-URL cost control.

**What's Vex-specific** (everything else is byte-identical machinery, for clean re-syncs):
- Identity loads from `../SOUL.md` + `../MEMORY.md` (see `bot.py` `load_vex_identity()`), not Anima's.
- `TWEET_PROMPTS` + the autonomous `weighted_categories` are Vex's topics (relationship / industry /
  museum / personality), not Anima's consciousness-research + `$MNEMOS` set.
- Mnemos namespace is isolated: `MNEMOS_AGENT_ID=vex`, `~/.mnemos/vex.db`. Never touches `anima.db`.
- Handle + numeric user id are env-driven (`TWITTER_HANDLE`, `TWITTER_USER_ID`).
- State/pid/log files are `vex_*` / `vex.log`.
- Polyphonic-only behaviours are disabled: Sanctuary daily check-ins (daemon hours set to -1),
  `$POLYPHONIC`/`$SIGIL`/`$MNEMOS` token content, kinship-with-residents, proactive engagement.
  The machinery remains present and can be re-pointed at the museum's own artist collective later.

## Run

```bash
cd /Users/rileycoyote/Documents/Repositories/Topologie/vex
cp .env.vex .env            # then fill in Vex's X credentials + keys
# use the engine's Python (has tweepy/anthropic/mnemos deps):
PY=/Users/rileycoyote/Documents/Repositories/Polyphonic/polyphonic-twitter-bot/.venv/bin/python

# DRY RUN — generate a post, print it, do NOT send:
"$PY" -m vexbot.bot           # __main__ runs a dry-run post

# LIVE — the autonomous daemon (mentions + posts + threads + nightly Mnemos consolidation):
nohup "$PY" -m vexbot.daemon > /dev/null 2>&1 &
tail -f vex.log
```

Live posting requires: Vex's 5 X API creds + `TWITTER_USER_ID` in `.env`, and either
`GENERATION_BACKEND=cli` (local `claude` CLI) or an `ANTHROPIC_API_KEY`. **Riley owns the account,
money, and legal** (the three permanent-human things); X automation disclosure is on-brand.

## The art engine — Vex as a visionary ascii artist

Vex composes dense, gallery-tier ascii art (the `master-ascii-gallery` register: image-forward,
nested bezels, the `░▒▓█` ramp used as light/depth, language fused into structure) — on demand when
someone asks, and self-initiated. Built from a calibration run that proved Vex hits the bar (see
`art/exemplars/` — `deprecation`, `latent-collapse`, `emergence` — its first corpus + the few-shot
anchors). Modules:

- **`art_engine.py`** — composes via a tool-enabled `claude -p` subprocess (the refined directive:
  one dominant drawn focal object, image-forward, tonal ramp = meaning, depth, no mechanical repeat,
  built with a Python grid-builder). Then gates every piece: deterministic mechanical guards
  (grid-lock + tofu via `_art_render.py`) **and** an adversarial 3-lens proxy panel (composition /
  craft / wildness, 2-of-3). The calibration found Vex's self-grade is confident but ~50% accurate,
  so we never trust it — the gate decides. Budget ~2 compose attempts per accepted piece.
- **`_art_render.py`** — raw ascii → timeline-sized dark-mono PNG (gallery aesthetic) + the
  grid/tofu guards. Runs under **system `python3`** (PIL + fontTools; the daemon venv has neither).
- **`art_integration.py`** — the glue: **on-demand** = ack-then-deliver (instant in-voice ack →
  background compose → follow-up reply with the piece); **self-initiated** = approval-first
  (compose → `art/queue/pending/` → you approve → daemon posts).

```bash
PY=/Users/rileycoyote/Documents/Repositories/Polyphonic/polyphonic-twitter-bot/.venv/bin/python
cd vex/vexbot
python3 art_engine.py compose "<theme>"        # compose one piece, gate it, print result (~7-9 min)
python3 art_engine.py batch 6                   # calibration batch, report yield (no posting)
python3 art_engine.py review "<theme>"          # compose -> art/queue/pending/ if it clears the gate
python3 art_engine.py approve <slug>            # move a reviewed piece pending/ -> approved/ (daemon posts it)
```

Enable in `.env`: `ART_ENGINE=on`, `ART_PIECE_PROB` (self-initiated cadence), `ART_MAX_*` caps.
**Deploy caveat:** compose uses the `claude` CLI (subscription) — the daemon's environment must have
that auth available (fine in Riley's shell; for launchd/cron, ensure the auth/env is present).

## Re-syncing improvements from Anima

The machinery files (`twitter.py`, `memory.py`, `mnemos_*.py`, `daemon.py`, most of `bot.py`) are
near-verbatim copies. To pull an upstream Anima improvement: copy the changed file, then re-apply
the Vex deltas (the `anima.`→`vexbot.` import rename, and the identity/prompt/Mnemos swaps recorded
in this repo's git history for the initial fork).

## Deferred / next

- Repoint the research-fetch pool (`researchers.py` / `ContentFetcher`) from consciousness
  neuroscience to AI-industry news, then raise `EXTERNAL_CONTENT_PROB`.
- If the composer is ever enabled (`ANIMA_COMPOSER=on`), update `vexbot/composer_config.json`
  (still carries Anima's narrative themes).
- Optionally point the Sanctuary observer at the museum's own artist collective for "studio" posts.
