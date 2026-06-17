"""art_integration — glue between the bot and art_engine.

On-demand (ack-then-deliver): when someone asks Vex for a piece, post an instant in-voice ack,
enqueue a job, compose it in a background subprocess, and post the finished piece as a follow-up
reply once it clears the gate. Self-initiated (approval-first): compose to a review queue; the
daemon posts only what Riley has approved.

Stdlib only (importable in the daemon venv). All posting paths honor dry_run.
"""
import json
import os
import subprocess
import time
from pathlib import Path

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
