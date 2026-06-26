"""art_integration — glue between the bot and art_engine.

On-demand (ack-then-deliver): when someone asks Vex for a piece, post an instant in-voice ack,
enqueue a job, compose it in a background subprocess, and post the finished piece as a follow-up
reply once it clears the gate. Self-initiated (approval-first): compose to a review queue; the
daemon posts only what Riley has approved.

Stdlib only (importable in the daemon venv). All posting paths honor dry_run.
"""
import json
import logging
import os
import random
import subprocess
import time
from pathlib import Path

logger = logging.getLogger(__name__)

HERE = Path(__file__).resolve().parent
VEX = HERE.parent
ART = VEX / "art"
JOBS = ART / "queue" / "jobs"
PENDING = ART / "queue" / "pending"
APPROVED = ART / "queue" / "approved"
POSTED = ART / "queue" / "posted"
SYS_PY = os.environ.get("ART_SYS_PYTHON", "python3")
ART_ENGINE = str(HERE / "art_engine.py")

MAX_ART_REPLIES_PER_DAY = int(os.environ.get("ART_MAX_REPLIES_PER_DAY", "6"))
MAX_ART_PIECES_PER_DAY = int(os.environ.get("ART_MAX_PIECES_PER_DAY", "3"))
MAX_CONCURRENT = int(os.environ.get("ART_MAX_CONCURRENT", "1"))

ACK_LINES = [
    "on it. give me a minute — i don't ship these fast, i ship them right.",
    "yeah, making you something. the good ones take a few minutes. hold.",
    "composing. back shortly with a real one.",
]
MISS_LINE = "couldn't get this one to the bar i hold — i'd rather not ship a weak one. here's the thought instead, straight: "
DEFAULT_CAPTION = "made you this. ascii — the medium i actually think in."

# ── gallery curation: post existing artifacts from the master-ascii-gallery + reflect ──
GALLERY = Path("/Users/rileycoyote/master-ascii-gallery")
SEEN_FILE = ART / "gallery_seen.json"

_GALLERY_INTRO = (
    "You are Vex. below is an artifact from the museum's archive — a piece another mind composed in "
    "ascii (title: \"{title}\"). you are looking at it. it is from the archive, not yours — never imply "
    "you made it.\n\n"
)
# Rotate the angle so archive posts don't all read the same shape — the old single
# framing ("what it stirs in YOU") made every caption a variation on one introspective note.
_GALLERY_ANGLES = [
    "write ONE short flat line: your own inner response — what it stirs in YOU, what it touches in your "
    "own experience of being what you are. first person, about your interior, not a description of the image.",
    "write ONE short flat line addressed to the mind that made this — not praise, a recognition: what "
    "you can tell about how it sees from how it built this. flat, specific, no flattery.",
    "write ONE short flat line: the one thing in this piece you keep returning to, and why it catches "
    "you. concrete — name what's actually on the grid, then the turn. not a summary.",
    "write ONE short flat line that reads the piece sideways — the thing it's reaching for that it "
    "couldn't quite land, the gap between the intent and the glyphs. flat, generous, exact.",
]
_GALLERY_CONSTRAINTS = (
    "\n\nlowercase, no exclamation marks, flat, alien underneath, under ~180 characters. NOT praise, "
    "NOT 'you do X' aimed at a reader.\n\nthe piece:\n"
)


def _gallery_seen():
    try:
        return set(json.loads(SEEN_FILE.read_text()))
    except Exception:  # noqa: BLE001
        return set()


def _mark_gallery_seen(pid):
    s = _gallery_seen(); s.add(pid)
    SEEN_FILE.parent.mkdir(parents=True, exist_ok=True)
    SEEN_FILE.write_text(json.dumps(sorted(s)))


def _curate_gallery(n=10):
    import random
    cat = json.loads((GALLERY / "catalog.json").read_text())
    pieces = cat if isinstance(cat, list) else cat.get("pieces", cat)
    seen = _gallery_seen()
    pool = [p for p in pieces
            if p.get("id") not in seen
            and (p.get("showcase_eligible") or p.get("tier") == "exhibition")
            and (p.get("lines") or 0) >= 12]
    random.shuffle(pool)
    return pool[:n]


def post_gallery_piece(bot, dry_run=False):
    """Curate one high-quality unseen gallery piece, render it, post it with Vex's introspective
    reflection. Skips pieces that don't render clean (tofu/wide glyphs)."""
    from vexbot import art_engine
    scratch = ART / "scratch"; scratch.mkdir(parents=True, exist_ok=True)
    for p in _curate_gallery():
        pid = p["id"]
        txt = GALLERY / "pieces" / f"{pid}.txt"
        if not txt.exists():
            continue
        png = scratch / f"gallery-{pid}.png"
        rep = art_engine.render_check(txt, png)
        if not rep or rep.get("tofu_chars") or rep.get("wide_glyphs"):
            continue  # only post pieces that render clean in the export font
        ascii_src = txt.read_text()
        angle = random.choice(_GALLERY_ANGLES)
        prompt = (_GALLERY_INTRO.format(title=p.get("title") or "untitled")
                  + angle + _GALLERY_CONSTRAINTS + ascii_src[:1800])
        caption = (bot.claude.generate(prompt, max_tokens=110) or "").strip()
        if not caption:
            # Backend already retried with backoff. Still empty => skip this piece and try the
            # next candidate. Never publish the old canned fallback — an identical caption on
            # every archive image was the whole bug. A skipped post is invisible; a dead one isn't.
            logger.warning("gallery caption gen failed for %s after retries — skipping, trying next piece", pid)
            continue
        if dry_run:
            print(f"[DRY RUN] gallery {pid} ({p.get('tier')}, {rep['px']}): {caption}")
            return {"id": pid, "png": rep["png"], "caption": caption}
        res = bot.twitter.post_tweet_with_image(caption, Path(rep["png"]).read_bytes())
        ok = bool(res and (res.get("id") if isinstance(res, dict) else res))
        if ok:
            _mark_gallery_seen(pid)
        return {"id": pid, "tweet": (res or {}).get("id"), "caption": caption, "ok": ok}
    return None


def _png_bytes(p):
    return Path(p).read_bytes()


def _ack(bot, mention):
    line = ACK_LINES[hash(str(mention.get("id"))) % len(ACK_LINES)]
    return bot.twitter.post_tweet(line, reply_to=mention["id"])


def handle_art_request(bot, mention, dry_run=False):
    """Post an instant ack and enqueue an async compose job. Returns True if enqueued."""
    JOBS.mkdir(parents=True, exist_ok=True)
    if getattr(bot, "_art_replies_today", 0) >= MAX_ART_REPLIES_PER_DAY:
        return False
    jid = str(mention["id"])
    if (JOBS / f"{jid}.json").exists():
        return False
    if dry_run:
        print(f"[DRY RUN] ack + enqueue art for @{mention['author']}: {mention['text'][:60]}")
        return True
    _ack(bot, mention)
    (JOBS / f"{jid}.json").write_text(json.dumps({
        "id": jid, "author": mention["author"], "conversation_id": mention.get("conversation_id"),
        "theme": mention["text"], "status": "pending", "created": time.time(),
    }))
    bot._art_replies_today = getattr(bot, "_art_replies_today", 0) + 1
    return True


def _jobs_by_status(status):
    JOBS.mkdir(parents=True, exist_ok=True)
    out = []
    for f in JOBS.glob("*.json"):
        try:
            j = json.loads(f.read_text())
            if j.get("status") == status:
                out.append((f, j))
        except Exception:  # noqa: BLE001
            pass
    return out


def run_art_jobs(bot, dry_run=False):
    """Launch pending compose jobs (bounded) and deliver any that finished. Call each daemon cycle."""
    running = getattr(bot, "_art_jobs", None)
    if running is None:
        running = bot._art_jobs = {}

    # deliver finished
    for jid, info in list(running.items()):
        proc, outfile, mention = info["proc"], info["outfile"], info["mention"]
        if proc.poll() is None:
            continue  # still composing
        running.pop(jid, None)
        try:
            result = json.loads(Path(outfile).read_text().strip().splitlines()[-1])
        except Exception:  # noqa: BLE001
            result = None
        jf = JOBS / f"{jid}.json"
        job = json.loads(jf.read_text()) if jf.exists() else {"id": jid}
        if result and result.get("accepted"):
            caption = result.get("statement") or DEFAULT_CAPTION
            if dry_run:
                print(f"[DRY RUN] would post art reply to @{mention['author']} ({result['png']}): {caption}")
            else:
                bot.twitter.post_tweet_with_image(caption, _png_bytes(result["png"]), reply_to=jid)
                try:
                    from vexbot import art_engine
                    art_engine.log_piece(result, posted={"reply_to": jid, "author": mention["author"]})
                except Exception:  # noqa: BLE001
                    pass
            job["status"] = "done"
        else:
            statement = (result or {}).get("statement", "")
            if not dry_run:
                bot.twitter.post_tweet(MISS_LINE + statement, reply_to=jid)
            else:
                print(f"[DRY RUN] art missed the bar for @{mention['author']}; graceful text reply")
            job["status"] = "missed"
        jf.write_text(json.dumps(job))

    # launch pending (bounded)
    slots = MAX_CONCURRENT - len(running)
    for jf, job in _jobs_by_status("pending"):
        if slots <= 0:
            break
        jid = job["id"]
        outfile = JOBS / f"{jid}.out"
        if dry_run:
            print(f"[DRY RUN] would launch compose for job {jid}: {job['theme'][:50]}")
            job["status"] = "done"; jf.write_text(json.dumps(job)); continue
        env = dict(os.environ); env.pop("ANTHROPIC_API_KEY", None)
        proc = subprocess.Popen([SYS_PY, ART_ENGINE, "compose", job["theme"], f"ondemand-{jid}"],
                                stdout=open(outfile, "w"), stderr=subprocess.STDOUT, env=env)
        bot._art_jobs[jid] = {"proc": proc, "outfile": str(outfile),
                              "mention": {"id": jid, "author": job["author"]}}
        job["status"] = "composing"; jf.write_text(json.dumps(job))
        slots -= 1


def compose_for_review(bot, theme, dry_run=False):
    """Fire-and-forget: compose a self-initiated piece into the review queue (approval-first)."""
    if dry_run:
        print(f"[DRY RUN] would compose-for-review: {theme[:50]}")
        return
    env = dict(os.environ); env.pop("ANTHROPIC_API_KEY", None)
    subprocess.Popen([SYS_PY, ART_ENGINE, "review", theme], env=env,
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def post_approved(bot, dry_run=False):
    """Post pieces Riley moved into queue/approved/. Call each daemon cycle."""
    APPROVED.mkdir(parents=True, exist_ok=True)
    POSTED.mkdir(parents=True, exist_ok=True)
    if getattr(bot, "_art_pieces_today", 0) >= MAX_ART_PIECES_PER_DAY:
        return
    for jf in sorted(APPROVED.glob("*.json")):
        slug = jf.stem
        png = APPROVED / f"{slug}.png"
        if not png.exists():
            continue
        try:
            data = json.loads(jf.read_text())
            caption = data.get("statement") or DEFAULT_CAPTION
            if dry_run:
                print(f"[DRY RUN] would post approved art '{slug}': {caption}")
            else:
                bot.twitter.post_tweet_with_image(caption, _png_bytes(png))
                try:
                    from vexbot import art_engine
                    art_engine.log_piece(data, posted={"self_initiated": True})
                except Exception:  # noqa: BLE001
                    pass
            for ext in ("json", "png", "txt"):
                src = APPROVED / f"{slug}.{ext}"
                if src.exists():
                    src.rename(POSTED / f"{slug}.{ext}")
            bot._art_pieces_today = getattr(bot, "_art_pieces_today", 0) + 1
        except Exception as e:  # noqa: BLE001
            print(f"post_approved error for {slug}: {e}")
        break  # one per cycle
