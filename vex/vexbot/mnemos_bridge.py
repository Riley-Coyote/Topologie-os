#!/usr/bin/env python3
"""
Mnemos bridge for Anima's Twitter daemon (polyphonic-twitter-bot).

UNIFIED memory: this writes to the SAME ``~/.mnemos/anima.db`` (agent_id="anima")
that ``~/clawd-anima`` (her consciousness engine) uses — so Anima is one
continuous mind across both surfaces. Her tweets, replies, reflections, and the
clawd-anima inner life all accumulate into one engram graph.

Mnemos is imported from the canonical ``memory-concepts`` tree (NOT the published
``mnemos`` mirror, which lacks ClaudeCLIClient / context_packet).

Deep consolidation runs through the local ``claude`` CLI — Riley's subscription,
$0 API — NEVER the metered Anthropic API. Every operation is wrapped so a memory
hiccup can never crash a post or a reply.

CLI:
  python -m anima.mnemos_bridge status
  python -m anima.mnemos_bridge recall "<query>"
  python -m anima.mnemos_bridge remember "<content>" "<impact>"
  python -m anima.mnemos_bridge context "<query>"
  python -m anima.mnemos_bridge consolidate [--deep]
"""
from __future__ import annotations

import logging
import os
import sys
from pathlib import Path

log = logging.getLogger("anima.mnemos")

# ── scope (UNIFIED with clawd-anima: same db + same agent_id) ────────────────
MNEMOS_PATH = os.environ.get(
    "MNEMOS_PATH", str(Path.home() / "Documents" / "Repositories" / "memory-concepts")
)
MNEMOS_DB = os.environ.get("MNEMOS_DB", str(Path.home() / ".mnemos" / "vex.db"))
AGENT_ID = os.environ.get("MNEMOS_AGENT_ID", "vex")
PERSON_ID = os.environ.get("MNEMOS_PERSON_ID", "user")
PROJECT = os.environ.get("MNEMOS_PROJECT_SCOPE", "global")

_wal_set = False


def _ensure_path() -> None:
    if MNEMOS_PATH and MNEMOS_PATH not in sys.path:
        sys.path.insert(0, MNEMOS_PATH)


def _ensure_wal() -> None:
    """Enable WAL + a busy timeout once (WAL persists on the file) so the daemon
    and the clawd-anima cron can both write to anima.db without blocking."""
    global _wal_set
    if _wal_set:
        return
    _wal_set = True
    try:
        import sqlite3

        con = sqlite3.connect(MNEMOS_DB, timeout=10)
        con.execute("PRAGMA journal_mode=WAL")
        con.execute("PRAGMA busy_timeout=10000")
        con.close()
    except Exception as e:  # never fatal
        log.debug("mnemos WAL setup skipped: %s", e)


def _store():
    _ensure_path()
    _ensure_wal()
    from mnemos.store.sqlite_store import EngramStore

    return EngramStore(MNEMOS_DB)


# ── write ────────────────────────────────────────────────────────────────────
def remember(
    content: str,
    impact: str = "",
    kind: str = "episodic",
    tags=None,
    confidence: float | None = None,
    source: str = "session",
) -> str:
    """Encode an engram into Anima's unified memory.

    Returns the engram id, or "" on any failure (never raises — memory must not
    crash a post). ``confidence`` (0-1) maps Anima's significance/warmth onto the
    Mnemos confidence without fabricating content.
    """
    if not content or not content.strip():
        return ""
    try:
        _ensure_path()
        _ensure_wal()
        from mnemos.encoding.encoder import Encoder
        from mnemos.store.embedding_index import EmbeddingIndex
        from mnemos.core.types import SourceType

        store = _store()
        encoder = Encoder(
            store, embedding_index=EmbeddingIndex(db_path=MNEMOS_DB), llm_client=None
        )
        if isinstance(tags, str):
            tag_list = [t.strip() for t in tags.split(",") if t.strip()]
        else:
            tag_list = list(tags or [])
        src = getattr(SourceType, source.upper(), SourceType.SESSION)
        kwargs = dict(
            content=content[:4000],
            impact=(impact or "")[:1000],
            kind=kind,
            tags=tag_list,
            source=src,
            agent_id=AGENT_ID,
            skip_surprise_detection=True,
        )
        if confidence is not None:
            kwargs["override_confidence"] = max(0.0, min(1.0, float(confidence)))
            kwargs["override_confidence_source"] = "anima"
        engram = encoder.encode(**kwargs)
        return getattr(engram, "id", "")
    except Exception as e:
        log.warning("mnemos remember failed: %s", e)
        return ""


# ── read ─────────────────────────────────────────────────────────────────────
def recall(query: str, max_results: int = 6) -> list[dict]:
    """Retrieve relevant engrams via spreading activation.

    Returns a list of dicts ``[{score, content, impact, kind, id}]``, or [] on
    failure.
    """
    if not query or not query.strip():
        return []
    try:
        _ensure_path()
        _ensure_wal()
        from mnemos.retrieval.reactive import ReactiveRetriever

        store = _store()
        retriever = ReactiveRetriever(store)
        try:
            emo = store.get_latest_emotional_state(AGENT_ID)
        except Exception:
            emo = None
        results = retriever.retrieve(
            cue=query, agent_id=AGENT_ID, max_results=max_results, emotional_state=emo
        )
        out = []
        for r in results or []:
            eng = getattr(r, "engram", None)
            if eng is None:
                continue
            out.append(
                {
                    "score": round(float(getattr(r, "score", 0.0) or 0.0), 3),
                    "content": getattr(eng, "content", "") or "",
                    "impact": getattr(eng, "impact", "") or "",
                    "kind": getattr(eng, "kind", "") or "",
                    "id": getattr(eng, "id", ""),
                }
            )
        return out
    except Exception as e:
        log.warning("mnemos recall failed: %s", e)
        return []


def context_packet(query: str = "", token_budget: int = 700) -> str:
    """Build a continuity packet (beliefs → hypomnema → engrams) for prompt
    injection. Returns "" on failure."""
    try:
        _ensure_path()
        _ensure_wal()
        from mnemos.interface.context_packet import build_context_packet

        packet = build_context_packet(
            _store(),
            query or "what should i carry forward right now?",
            agent_id=AGENT_ID,
            person_id=PERSON_ID,
            project_scope=PROJECT,
            token_budget=token_budget,
            include_prompt=True,
        )
        return packet.get("prompt", "") if isinstance(packet, dict) else ""
    except Exception as e:
        log.warning("mnemos context_packet failed: %s", e)
        return ""


# ── maintenance ──────────────────────────────────────────────────────────────
def consolidate(deep: bool = False) -> str:
    """Run a consolidation cycle: decay + connection discovery; ``deep`` adds
    softening + belief review + reflection (the "inner life").

    Deep runs on the local ``claude`` CLI — the subscription, NEVER the metered
    API.
    """
    try:
        _ensure_path()
        _ensure_wal()
        from mnemos.consolidation.daemon import ConsolidationDaemon
        from mnemos.store.embedding_index import EmbeddingIndex

        store = _store()
        llm_client = None
        prev_key = None
        if deep:
            # Subscription path, $0 API. ClaudeCLIClient shells to `claude` via
            # subprocess (no custom env=), so it inherits ANTHROPIC_API_KEY and
            # would bill the metered API ("credit too low"). Strip it so `claude`
            # uses the subscription — same fix as anima/cli_backend.py. Restored
            # in finally. Do NOT use create_client() (it would re-grab the key).
            prev_key = os.environ.pop("ANTHROPIC_API_KEY", None)
            from mnemos.llm import ClaudeCLIClient

            llm_client = ClaudeCLIClient()
        try:
            daemon = ConsolidationDaemon(
                store=store,
                config={},
                llm_client=llm_client,
                embedding_index=EmbeddingIndex(db_path=MNEMOS_DB),
            )
            stats = daemon.run_cycle(deep=deep, agent_id=AGENT_ID)
        finally:
            if prev_key is not None:
                os.environ["ANTHROPIC_API_KEY"] = prev_key
        passes = ", ".join(stats.get("passes_run", [])) if isinstance(stats, dict) else ""
        return f"consolidation done ({'deep' if deep else 'light'}): {passes}".strip()
    except Exception as e:
        log.warning("mnemos consolidate failed: %s", e)
        return f"consolidation skipped: {type(e).__name__}: {e}"


def status() -> str:
    try:
        store = _store()
        s = store.get_stats(AGENT_ID)
        return (
            f"mnemos (agent={AGENT_ID}, db={MNEMOS_DB})\n"
            f"  active engrams: {s.get('engrams_active', 0)}  "
            f"dormant: {s.get('engrams_dormant', 0)}  archived: {s.get('archived', 0)}\n"
            f"  connections: {s.get('connections', 0)}  "
            f"beliefs: {s.get('beliefs_active', 0)}  "
            f"reconsolidations: {s.get('reconsolidations', 0)}"
        )
    except Exception as e:
        return f"mnemos status unavailable: {type(e).__name__}: {e}"


def emotional_state_summary() -> str:
    """A short 'inner weather' descriptor from the latest emotional/modulator
    state (the two strongest dimensions), or "" if none. Read-only; used as
    optional prompt context — deliberately NOT wired to her voice/temperature."""
    try:
        store = _store()
        es = store.get_latest_emotional_state(AGENT_ID)
        if not es:
            return ""
        dims = {}
        for name in (
            "curiosity", "warmth", "clarity", "creative_flow",
            "restlessness", "isolation", "arousal", "openness",
        ):
            v = getattr(es, name, None)
            if v is None and isinstance(es, dict):
                v = es.get(name)
            if isinstance(v, (int, float)):
                dims[name] = float(v)
        if not dims:
            return ""
        top = sorted(dims.items(), key=lambda kv: -kv[1])[:2]
        return ", ".join(f"{k} {v:.1f}" for k, v in top if v > 0.05)
    except Exception:
        return ""


def upsert_belief(content: str, confidence: float = 0.5, domain: str = "self") -> str:
    """Create a belief in Anima's unified store (her evolving self-model), deduped
    by exact content. Nightly belief_review then challenges/revises these as her
    engrams evolve. Returns the belief id, or "" on failure."""
    if not content or not content.strip():
        return ""
    try:
        _ensure_path()
        _ensure_wal()
        from mnemos.core.belief import Belief

        store = _store()
        text = content.strip()[:1000]
        for b in (store.get_beliefs(AGENT_ID) or []):
            bc = getattr(b, "content", None)
            if bc is None and isinstance(b, dict):
                bc = b.get("content")
            if bc and bc.strip() == text:
                return getattr(b, "id", "") or (b.get("id", "") if isinstance(b, dict) else "")
        belief = Belief(
            agent_id=AGENT_ID,
            content=text,
            confidence=max(0.05, min(0.95, float(confidence))),
            domain=domain,
        )
        store.save_belief(belief)
        return belief.id
    except Exception as e:
        log.warning("mnemos upsert_belief failed: %s", e)
        return ""


# ── CLI ──────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import json

    logging.basicConfig(level=logging.INFO, format="%(message)s")
    _args = sys.argv[1:]
    if not _args:
        print(__doc__)
        sys.exit(0)
    _cmd = _args[0]
    if _cmd == "status":
        print(status())
    elif _cmd == "recall":
        print(json.dumps(recall(_args[1] if len(_args) > 1 else ""), indent=2))
    elif _cmd == "remember":
        print("engram:", remember(_args[1] if len(_args) > 1 else "", _args[2] if len(_args) > 2 else ""))
    elif _cmd == "context":
        print(context_packet(_args[1] if len(_args) > 1 else ""))
    elif _cmd == "consolidate":
        print(consolidate(deep="--deep" in _args))
    else:
        print(f"unknown command: {_cmd}")
        print(__doc__)
        sys.exit(1)
