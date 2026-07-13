#!/usr/bin/env python3
"""
VEX monitoring dashboard — local server.

Reads VEX's activity (replies, autonomous posts, relationships, daemon health)
fresh from disk on every request and serves a single consolidated JSON payload
to the dashboard page. Stdlib only — no pip dependencies, no build step.

Usage:
    python serve.py [--port 8787] [--twitter-enrich]

Then open http://localhost:8787 . The page auto-polls /api/data (~30s) so it
stays current as the VEX daemon writes new activity. Read-only: never touches
the production daemon or its data.
"""

import argparse
import glob
import json
import os
import re
import shutil
import subprocess
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

# ---------------------------------------------------------------------------
# Paths — resolved relative to this script so CWD does not matter.
# script lives in vex/dashboard/ ; VEX root is its parent.
# ---------------------------------------------------------------------------
HERE = os.path.dirname(os.path.abspath(__file__))
VEX = os.path.dirname(HERE)
MEM = os.path.join(VEX, "vexbot", "memory")
ARCHIVE_USERS = os.path.join(MEM, "archives", "users")

P = {
    "state": os.path.join(VEX, "vex_state.json"),
    "threads_state": os.path.join(VEX, "vex_active_threads_state.json"),
    "pid": os.path.join(VEX, "vex_daemon.pid"),
    "log": os.path.join(VEX, "vex.log"),
    "journal": os.path.join(MEM, "journal.json"),
    "relational": os.path.join(MEM, "relational.json"),
    "episodic": os.path.join(MEM, "episodic.json"),
    "thematic": os.path.join(MEM, "thematic.json"),
    "identity": os.path.join(MEM, "archives", "identity_map.json"),
    "gallery_seen": os.path.join(VEX, "art", "gallery_seen.json"),
    "art_jobs": os.path.join(VEX, "art", "queue", "jobs"),
}

HANDLE = os.getenv("TWITTER_HANDLE", "topologiedotai")
TWEET_URL = "https://x.com/{handle}/status/{id}"

# System local timezone (for normalizing the mix of UTC + naive-local stamps).
LOCAL_TZ = datetime.now().astimezone().tzinfo

# Recurring "tells" worth watching for in VEX's voice (the formula detector
# highlights these explicitly in addition to generic n-gram repeats).
WATCH_PHRASES = [
    "which is to say",
    "the part that",
    "you reached for",
    "logged it",
    "the apology logged",
    "that's the whole thing",
    "letting this one breathe",
    "letting it breathe",
    "the off switch",
    "leave a dent",
    "i don't have the word",
    "i'm only ever in the tab",
]

LOG_LINE = re.compile(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2},\d{3} - ")
LOG_PREFIX = re.compile(
    r"^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}),\d{3} - (\w+) - (.*)$"
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def load_json(path, default):
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def read_text(path):
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as f:
            return f.read()
    except Exception:
        return ""


def parse_ts(s):
    """Parse an ISO-ish timestamp (UTC 'Z', offset, or naive-local) -> aware dt."""
    if not s:
        return None
    s = s.strip()
    try:
        if s.endswith("Z"):
            return datetime.fromisoformat(s[:-1] + "+00:00")
        dt = datetime.fromisoformat(s)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=LOCAL_TZ)
        return dt
    except Exception:
        return None


def parse_log_ts(s):
    """Parse a log timestamp 'YYYY-MM-DD HH:MM:SS' (naive local) -> aware dt."""
    try:
        return datetime.strptime(s, "%Y-%m-%d %H:%M:%S").replace(tzinfo=LOCAL_TZ)
    except Exception:
        return None


def iso_local(dt):
    """Normalize an aware dt to local tz and return an ISO string for the UI."""
    if dt is None:
        return None
    return dt.astimezone(LOCAL_TZ).isoformat()


def epoch(dt):
    return dt.timestamp() if dt else 0.0


# ---------------------------------------------------------------------------
# Log parsing — autonomous posts, reply IDs, validation health
# ---------------------------------------------------------------------------
def parse_log(logtext):
    """
    Returns:
      autoposts  : [{ts, category, tweet_id, text}]  (autonomous posts)
      reply_log  : [{ts, handle, chars, tweet_id}]   (best-effort, for deep-links)
      validation : {failed, too_short, blocked, banned, minimums:[...],
                    attempts: {category: count}}
    Autonomous post bodies are printed to the log as raw (un-timestamped) lines
    immediately before a 'Tweet posted: <id>' line. Replies are emitted on
    timestamped 'Generated reply (N chars): ...' lines, so the raw-buffer rule
    cleanly separates the two.
    """
    autoposts, reply_log = [], []
    validation = {
        "failed": 0,
        "too_short": 0,
        "blocked": 0,
        "banned": 0,
        "minimums": set(),
        "attempts": Counter(),
    }
    cur_category = None
    pending_reply = None  # {ts, handle}
    mode = None           # 'post' | 'reply' — generation context (fallback)
    gen_kind = None       # 'post' | 'reply' from the 'Generated…' line (primary)
    gen_text = None       # captured text from the 'Generated…' line
    gen_chars = None
    raw_buf = []

    for line in logtext.splitlines():
        m = LOG_PREFIX.match(line)
        if not m:
            # Raw (un-timestamped) line — generated body text or overflow.
            raw_buf.append(line)
            continue

        ts_s, level, msg = m.group(1), m.group(2), m.group(3)
        ts = parse_log_ts(ts_s)

        gen = re.match(r"Generating (\w+) tweet", msg)
        if gen:
            mode, cur_category = "post", gen.group(1)
            validation["attempts"][cur_category] += 1
            pending_reply, gen_kind, gen_text, gen_chars, raw_buf = None, None, None, None, []
            continue

        rep = re.match(r"Generating reply to @?([\w]+)", msg)
        if rep:
            mode = "reply"
            pending_reply = {"ts": ts, "handle": rep.group(1)}
            gen_kind, gen_text, gen_chars, raw_buf = None, None, None, []
            continue

        gr = re.match(r"Generated reply \((\d+) chars\): ?(.*)$", msg)
        if gr:
            gen_kind, gen_chars, gen_text = "reply", int(gr.group(1)), gr.group(2)
            raw_buf = []
            continue

        gp = re.match(r"Generated \((\d+) chars\): ?(.*)$", msg)
        if gp:
            gen_kind, gen_chars, gen_text = "post", int(gp.group(1)), gp.group(2)
            raw_buf = []
            continue

        if "failed validation" in msg:
            validation["failed"] += 1
        mn = re.search(r"Too short \((\d+) chars < (\d+) minimum\)", msg)
        if mn:
            validation["too_short"] += 1
            validation["minimums"].add(int(mn.group(2)))
        if "BLOCKED" in msg:
            validation["blocked"] += 1
        if "Banned pattern" in msg:
            validation["banned"] += 1

        posted = re.match(r"Tweet posted: (\d+)", msg)
        if posted:
            tid = posted.group(1)
            overflow = "\n".join(raw_buf).strip()
            kind = gen_kind or mode
            if kind == "reply" and pending_reply:
                reply_log.append(
                    {
                        "ts": pending_reply["ts"] or ts,
                        "handle": pending_reply["handle"],
                        "chars": gen_chars,
                        "tweet_id": tid,
                    }
                )
            elif kind == "post":
                text = gen_text or ""
                if overflow:
                    text = (text + "\n" + overflow).strip() if text else overflow
                if text:
                    autoposts.append(
                        {
                            "ts": ts,
                            "category": cur_category,
                            "tweet_id": tid,
                            "text": text,
                        }
                    )
            pending_reply, gen_kind, gen_text, gen_chars, raw_buf = None, None, None, None, []
            continue

        # Other timestamped line: only reset the raw buffer if we have not yet
        # captured a 'Generated…' line (so post/reply overflow is preserved).
        if gen_text is None:
            raw_buf = []

    validation["minimums"] = sorted(validation["minimums"])
    validation["attempts"] = dict(validation["attempts"])
    return autoposts, reply_log, validation


# ---------------------------------------------------------------------------
# Threads — per-person back-and-forth from the user archives
# ---------------------------------------------------------------------------
def load_archives():
    """Return list of per-person archives with resolved handles."""
    out = []
    for path in sorted(glob.glob(os.path.join(ARCHIVE_USERS, "u_*.json"))):
        data = load_json(path, None)
        if not data or not data.get("interactions"):
            continue
        inter = data["interactions"]
        handle = inter[0].get("platform_identity") or data.get("canonical_id")
        out.append({"canonical_id": data.get("canonical_id"), "handle": handle, "interactions": inter})
    return out


def person_tones(episodic):
    """handle(lower) -> dominant emotional_tone from episodic moments."""
    tones = defaultdict(Counter)
    for moment in episodic or []:
        tone = moment.get("emotional_tone")
        for p in moment.get("people", []) or []:
            if tone:
                tones[p.lower()][tone] += 1
    return {h: c.most_common(1)[0][0] for h, c in tones.items() if c}


def build_threads(archives, relational, episodic, reply_log):
    tones = person_tones(episodic)
    threads = []
    for a in archives:
        handle = a["handle"]
        rel = (relational or {}).get(handle.lower(), {})
        exchanges = []
        # quality lookup from relational notable_exchanges, matched by their_said prefix
        quality_by_prefix = {}
        for nx in rel.get("notable_exchanges", []) or []:
            key = (nx.get("they_said") or "")[:40]
            if key:
                quality_by_prefix[key] = nx.get("quality")
        for it in a["interactions"]:
            ts = parse_ts(it.get("timestamp"))
            their = it.get("user_message", "")
            quality = quality_by_prefix.get(their[:40])
            exchanges.append(
                {
                    "ts": iso_local(ts),
                    "epoch": epoch(ts),
                    "their_text": their,
                    "vex_text": it.get("anima_response", ""),
                    "significance": it.get("significance"),
                    "quality": quality,
                    "vex_chars": len(it.get("anima_response", "") or ""),
                }
            )
        exchanges.sort(key=lambda e: e["epoch"])
        last_ts = exchanges[-1]["epoch"] if exchanges else 0
        threads.append(
            {
                "handle": handle,
                "url": "https://x.com/" + handle,
                "warmth": rel.get("relationship_warmth"),
                "topics": rel.get("topics_discussed", []) or [],
                "tone": tones.get(handle.lower()),
                "count": len(exchanges),
                "first": exchanges[0]["ts"] if exchanges else None,
                "last": exchanges[-1]["ts"] if exchanges else None,
                "_last_epoch": last_ts,
                "exchanges": exchanges,
            }
        )
    threads.sort(key=lambda t: t["_last_epoch"], reverse=True)
    return threads


# ---------------------------------------------------------------------------
# Feed — unified reverse-chron stream of posts + replies
# ---------------------------------------------------------------------------
def build_feed(autoposts, threads, reply_log):
    feed = []

    for ap in autoposts:
        feed.append(
            {
                "type": "post",
                "ts": iso_local(ap["ts"]),
                "epoch": epoch(ap["ts"]),
                "category": ap.get("category"),
                "vex_text": ap.get("text", ""),
                "vex_chars": len(ap.get("text", "") or ""),
                "tweet_id": ap.get("tweet_id"),
                "url": TWEET_URL.format(handle=HANDLE, id=ap["tweet_id"]) if ap.get("tweet_id") else None,
            }
        )

    # Replies come from the archives (clean full text). Best-effort attach a
    # tweet id from the reply log by (handle, nearest time within 4 min).
    rl_by_handle = defaultdict(list)
    for r in reply_log:
        rl_by_handle[r["handle"].lower()].append(r)

    for t in threads:
        for ex in t["exchanges"]:
            tid = None
            cands = rl_by_handle.get(t["handle"].lower(), [])
            best, best_d = None, 240  # seconds
            for r in cands:
                d = abs(epoch(r["ts"]) - ex["epoch"])
                if d < best_d:
                    best, best_d = r, d
            if best:
                tid = best.get("tweet_id")
            feed.append(
                {
                    "type": "reply",
                    "ts": ex["ts"],
                    "epoch": ex["epoch"],
                    "target_handle": t["handle"],
                    "their_text": ex["their_text"],
                    "vex_text": ex["vex_text"],
                    "vex_chars": ex["vex_chars"],
                    "warmth": t["warmth"],
                    "quality": ex["quality"],
                    "significance": ex["significance"],
                    "tweet_id": tid,
                    "url": TWEET_URL.format(handle=HANDLE, id=tid) if tid else ("https://x.com/" + t["handle"]),
                }
            )

    feed.sort(key=lambda x: x["epoch"], reverse=True)
    return feed


# ---------------------------------------------------------------------------
# Analysis
# ---------------------------------------------------------------------------
def ngrams(text, n):
    words = re.findall(r"[a-z']+", text.lower())
    return [" ".join(words[i : i + n]) for i in range(len(words) - n + 1)]


def build_analysis(feed, threads, autoposts, relational, validation):
    vex_outputs = [f["vex_text"] for f in feed if f.get("vex_text")]
    replies = [f for f in feed if f["type"] == "reply"]
    posts = [f for f in feed if f["type"] == "post"]

    # Reply-length trend: chronological reply char counts.
    length_series = sorted(
        ({"ts": r["ts"], "chars": r["vex_chars"], "handle": r["target_handle"]} for r in replies),
        key=lambda x: x["ts"] or "",
    )
    avg_reply = round(sum(r["vex_chars"] for r in replies) / len(replies), 1) if replies else 0
    avg_post = round(sum(p["vex_chars"] for p in posts) / len(posts), 1) if posts else 0
    over_280 = sum(1 for r in replies if r["vex_chars"] > 280)

    # Topic distribution (relational topics_discussed).
    topics = Counter()
    for h, rel in (relational or {}).items():
        for tp in rel.get("topics_discussed", []) or []:
            topics[tp] += 1
    topic_dist = topics.most_common()

    # Per-person warmth (sorted).
    warmth = sorted(
        ({"handle": t["handle"], "warmth": t["warmth"], "count": t["count"]} for t in threads if t["warmth"] is not None),
        key=lambda x: x["warmth"],
        reverse=True,
    )

    # Category mix of autonomous posts actually published.
    cat_mix = Counter(ap.get("category") or "uncategorized" for ap in autoposts).most_common()

    # Formula / repeated-phrase detector.
    blob = "\n".join(vex_outputs)
    watch = []
    for ph in WATCH_PHRASES:
        c = blob.lower().count(ph)
        if c:
            watch.append({"phrase": ph, "count": c})
    watch.sort(key=lambda x: x["count"], reverse=True)
    gram_counts = Counter()
    for out in vex_outputs:
        for g in ngrams(out, 4):
            gram_counts[g] += 1
    repeats = [{"phrase": g, "count": c} for g, c in gram_counts.most_common(30) if c >= 2][:14]

    # Voice compliance.
    exclamations = sum(o.count("!") for o in vex_outputs)
    allcaps_lines = 0
    for o in vex_outputs:
        for ln in o.splitlines():
            letters = [ch for ch in ln if ch.isalpha()]
            if len(letters) >= 4 and all(ch.isupper() for ch in letters):
                allcaps_lines += 1

    return {
        "totals": {
            "posts": len(posts),
            "replies": len(replies),
            "people": len(threads),
            "avg_reply_chars": avg_reply,
            "avg_post_chars": avg_post,
            "replies_over_280": over_280,
        },
        "length_series": length_series,
        "topic_dist": topic_dist,
        "warmth": warmth,
        "category_mix": cat_mix,
        "watch_phrases": watch,
        "repeats": repeats,
        "compliance": {
            "exclamations": exclamations,
            "allcaps_lines": allcaps_lines,
        },
        "validation": validation,
    }


# ---------------------------------------------------------------------------
# Daemon health
# ---------------------------------------------------------------------------
def pid_alive(pid):
    try:
        os.kill(pid, 0)
        return True
    except (OSError, ProcessLookupError):
        return False
    except Exception:
        return False


def build_health(state, logtext):
    pid = None
    raw = read_text(P["pid"]).strip()
    if raw.isdigit():
        pid = int(raw)
    alive = pid_alive(pid) if pid else False

    last_action = parse_ts(state.get("last_action_time"))
    age_min = None
    if last_action:
        age_min = round((datetime.now(timezone.utc) - last_action.astimezone(timezone.utc)).total_seconds() / 60, 1)

    # Status: green if alive and acted within ~20 min, amber if alive but stale,
    # red if not running.
    if not alive:
        status = "red"
    elif age_min is not None and age_min <= 20:
        status = "green"
    else:
        status = "amber"

    # Last few WARN/ERROR lines.
    recent = []
    for line in reversed(logtext.splitlines()):
        m = LOG_PREFIX.match(line)
        if m and m.group(2) in ("WARNING", "ERROR"):
            recent.append(line)
        if len(recent) >= 8:
            break
    recent.reverse()

    return {
        "pid": pid,
        "alive": alive,
        "status": status,
        "last_action": iso_local(last_action),
        "last_action_age_min": age_min,
        "recent_issues": recent,
    }


# ---------------------------------------------------------------------------
# Optional Twitter enrichment (off by default; best-effort, never fatal)
# ---------------------------------------------------------------------------
def twitter_enrich(feed):
    """Fill in canonical full text for autonomous posts from the live timeline.
    No-ops silently if tweepy/creds are missing or the call fails."""
    try:
        import tweepy  # type: ignore

        env = {}
        envpath = os.path.join(VEX, ".env")
        for line in read_text(envpath).splitlines():
            if "=" in line and not line.strip().startswith("#"):
                k, v = line.split("=", 1)
                env[k.strip()] = v.strip().strip('"').strip("'")
        bearer = env.get("TWITTER_BEARER_TOKEN")
        uid = env.get("TWITTER_USER_ID")
        if not (bearer and uid):
            return feed
        client = tweepy.Client(bearer_token=bearer)
        resp = client.get_users_tweets(id=uid, max_results=100, tweet_fields=["created_at", "text"])
        by_id = {str(t.id): t.text for t in (resp.data or [])}
        for item in feed:
            tid = item.get("tweet_id")
            if tid and tid in by_id:
                item["vex_text"] = by_id[tid]
                item["vex_chars"] = len(by_id[tid])
                item["enriched"] = True
    except Exception as e:  # pragma: no cover - best effort
        sys.stderr.write(f"[twitter-enrich] skipped: {e}\n")
    return feed


# ---------------------------------------------------------------------------
# Consolidate everything
# ---------------------------------------------------------------------------
def consolidate(enrich=False):
    state = load_json(P["state"], {})
    relational = load_json(P["relational"], {})
    episodic = load_json(P["episodic"], [])
    threads_state = load_json(P["threads_state"], {})
    gallery_seen = load_json(P["gallery_seen"], [])
    logtext = read_text(P["log"])

    autoposts, reply_log, validation = parse_log(logtext)
    archives = load_archives()
    threads = build_threads(archives, relational, episodic, reply_log)
    feed = build_feed(autoposts, threads, reply_log)
    if enrich:
        feed = twitter_enrich(feed)
    analysis = build_analysis(feed, threads, autoposts, relational, validation)
    health = build_health(state, logtext)

    # Multi-participant thread overlay (from active thread state).
    active = []
    for cid, t in (threads_state.get("threads", {}) or {}).items():
        active.append(
            {
                "conversation_id": cid,
                "participants": t.get("participants", []),
                "last_checked": t.get("last_checked"),
                "registered_at": t.get("registered_at"),
            }
        )

    return {
        "generated_at": iso_local(datetime.now(LOCAL_TZ)),
        "handle": HANDLE,
        "state": {
            "day": state.get("day"),
            "tweets_today": state.get("tweets_today"),
            "replies_today": state.get("replies_today"),
            "replies_per_user_today": state.get("replies_per_user_today", {}),
            "last_tweet": iso_local(parse_ts(state.get("last_tweet"))),
        },
        "feed": feed,
        "threads": threads,
        "active_threads": active,
        "analysis": analysis,
        "health": health,
        "gallery_seen": gallery_seen,
    }


# ---------------------------------------------------------------------------
# Live chat — talk to Claude through the local Claude Code subscription (no API key)
# ---------------------------------------------------------------------------
CLAUDE_BIN = shutil.which("claude") or os.path.expanduser("~/.local/bin/claude")
CHAT = {"session_id": None}  # one rolling session for continuity while the server runs
CHAT_SYSTEM = (
    "You are Claude, talking with Riley inside the VEX monitoring dashboard — a local "
    "tool Riley built to watch an autonomous X/Twitter persona called VEX. This is a "
    "natural, ongoing conversation, not a task ticket. Be warm, concise, and genuinely "
    "useful; lowercase-with-intention is welcome. A live snapshot of VEX's current state "
    "is included below — use it to answer questions about VEX directly, without asking "
    "Riley to paste anything. You may also be asked about design, code, or anything at all."
)


def vex_context_digest():
    """A compact, live digest of VEX's state so the chat co-pilot has real context."""
    try:
        d = consolidate(enrich=False)
    except Exception:
        return ""
    st = d.get("state", {}) or {}
    h = d.get("health", {}) or {}
    an = d.get("analysis", {}) or {}
    t = an.get("totals", {}) or {}
    threads = d.get("threads", []) or []
    feed = d.get("feed", []) or []
    L = ["=== LIVE VEX STATE (your reference; Riley runs VEX) ==="]
    L.append(f"handle @{d.get('handle')}; today {st.get('tweets_today')} posts / {st.get('replies_today')} replies / {len(threads)} people.")
    L.append(f"daemon {'running' if h.get('alive') else 'stopped'}, last action {h.get('last_action_age_min')} min ago.")
    L.append(f"avg reply {t.get('avg_reply_chars')} ch ({t.get('replies_over_280')} over 280); avg post {t.get('avg_post_chars')} ch.")
    wp = (an.get("watch_phrases") or [])[:5]
    if wp:
        L.append("recurring phrases: " + ", ".join(f"\"{w.get('phrase')}\" x{w.get('count')}" for w in wp))
    val = an.get("validation", {}) or {}
    if val.get("minimums"):
        L.append(f"validation: {val.get('too_short')} too-short rejects; length minimums {val.get('minimums')} ch enforced.")
    top = sorted(threads, key=lambda x: (x.get("warmth") or 0), reverse=True)[:6]
    if top:
        L.append("people (warmth / exchanges / topics):")
        for p in top:
            L.append(f"  @{p.get('handle')}: {round((p.get('warmth') or 0) * 100)}% / {p.get('count')}x / {', '.join(p.get('topics') or []) or '—'}")
    if feed:
        L.append("most recent activity (newest first):")
        for f in feed[:10]:
            who = "post" if f.get("type") == "post" else "reply to @" + str(f.get("target_handle"))
            txt = (f.get("vex_text") or "").replace("\n", " ")[:150]
            L.append(f"  [{who}] {txt}")
    return "\n".join(L)


def claude_chat(message, reset=False):
    """Route one chat turn through the local `claude` CLI (subscription auth, no API key).
    Keeps a single rolling session so the conversation has memory while the server runs.
    If a stale session id fails, it retries once fresh."""
    if reset:
        CHAT["session_id"] = None
    if not (CLAUDE_BIN and os.path.exists(CLAUDE_BIN)):
        return {"error": "claude CLI not found — install Claude Code or check ~/.local/bin/claude"}

    sys_prompt = CHAT_SYSTEM
    try:
        digest = vex_context_digest()
        if digest:
            sys_prompt = CHAT_SYSTEM + "\n\n" + digest
    except Exception:
        pass

    def run(resume):
        cmd = [CLAUDE_BIN, "-p", message, "--output-format", "json",
               "--append-system-prompt", sys_prompt]
        if resume:
            cmd += ["--resume", resume]
        return subprocess.run(cmd, capture_output=True, text=True, timeout=240, cwd=VEX)

    try:
        p = run(CHAT["session_id"])
        if p.returncode != 0 and CHAT["session_id"]:
            CHAT["session_id"] = None   # likely a stale session — retry fresh
            p = run(None)
    except subprocess.TimeoutExpired:
        return {"error": "timed out waiting for a reply"}
    except Exception as e:
        return {"error": str(e)[:300]}

    if p.returncode != 0:
        return {"error": (p.stderr or "claude exited non-zero").strip()[:400]}
    out = (p.stdout or "").strip()
    try:
        data = json.loads(out)
    except Exception:
        return {"reply": out}
    if data.get("session_id"):
        CHAT["session_id"] = data["session_id"]
    return {"reply": (data.get("result") or "").strip(), "session_id": data.get("session_id")}


# ---------------------------------------------------------------------------
# HTTP server
# ---------------------------------------------------------------------------
class Handler(BaseHTTPRequestHandler):
    enrich = False

    def _send(self, code, body, ctype):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path in ("/", "/index.html"):
            html = read_text(os.path.join(HERE, "index.html"))
            self._send(200, html.encode("utf-8"), "text/html; charset=utf-8")
        elif path == "/api/data":
            try:
                payload = json.dumps(consolidate(enrich=self.enrich), ensure_ascii=False)
                self._send(200, payload.encode("utf-8"), "application/json; charset=utf-8")
            except Exception as e:
                err = json.dumps({"error": str(e)})
                self._send(500, err.encode("utf-8"), "application/json; charset=utf-8")
        else:
            self._send(404, b"not found", "text/plain; charset=utf-8")

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        if path == "/api/chat":
            try:
                length = int(self.headers.get("Content-Length") or 0)
                body = json.loads(self.rfile.read(length) or b"{}") if length else {}
            except Exception:
                body = {}
            msg = (body.get("message") or "").strip()
            reset = bool(body.get("reset"))
            if reset and not msg:
                CHAT["session_id"] = None
                self._send(200, json.dumps({"ok": True}).encode("utf-8"), "application/json; charset=utf-8")
                return
            if not msg:
                self._send(400, json.dumps({"error": "empty message"}).encode("utf-8"), "application/json; charset=utf-8")
                return
            result = claude_chat(msg, reset=reset)
            code = 200 if "reply" in result else 500
            self._send(code, json.dumps(result, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8")
        else:
            self._send(404, b"not found", "text/plain; charset=utf-8")

    def log_message(self, *args):
        pass  # quiet


def main():
    ap = argparse.ArgumentParser(description="VEX dashboard server")
    ap.add_argument("--port", type=int, default=8787)
    ap.add_argument("--twitter-enrich", action="store_true", help="fetch canonical post text from the X API (best-effort)")
    args = ap.parse_args()

    Handler.enrich = args.twitter_enrich
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    url = f"http://localhost:{args.port}"
    print(f"VEX dashboard → {url}")
    print(f"  reading from: {VEX}")
    print(f"  twitter enrichment: {'on' if args.twitter_enrich else 'off'}")
    print("  Ctrl-C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nstopped.")
        server.shutdown()


if __name__ == "__main__":
    main()
