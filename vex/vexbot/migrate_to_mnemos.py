"""
One-time, additive, idempotent migration of Anima's JSON memory into her unified
Mnemos store (~/.mnemos/anima.db).

- READ-ONLY against the JSON files (never modifies/deletes them).
- ADDITIVE to Mnemos (engrams are appended alongside her existing ~114).
- IDEMPOTENT via a sentinel file (won't double-encode unless --force).
- IdentityBridge / MemoryArchive are NOT migrated (they stay on their proven path;
  Mnemos backs the graph self, not cross-platform identity).

Usage:
  python -m anima.migrate_to_mnemos --count-only   # dry run: report counts only
  python -m anima.migrate_to_mnemos                # perform the migration
  python -m anima.migrate_to_mnemos --force        # re-run despite the sentinel
"""
from __future__ import annotations

import logging
import sys
from datetime import datetime
from pathlib import Path

try:
    from .memory import AnimaMemory
    from . import mnemos_bridge
except ImportError:  # pragma: no cover - run as a script
    from vexbot.memory import AnimaMemory
    import vexbot.mnemos_bridge as mnemos_bridge

logging.basicConfig(level=logging.INFO, format="%(message)s")
log = logging.getLogger("migrate_to_mnemos")

SENTINEL = Path(__file__).parent / "memory" / ".mnemos_migrated"
# Skip thin relational rows — only migrate people with a real interaction history.
MIN_RELATIONAL_INTERACTIONS = 2


def migrate(count_only: bool = False, force: bool = False) -> None:
    if SENTINEL.exists() and not force and not count_only:
        log.info("Already migrated (%s). Use --force to re-run.", SENTINEL.read_text().strip())
        return

    # Load the JSON stores read-only (no archive needed for the migration).
    mem = AnimaMemory(enable_archive=False)
    relational_rows = [
        (u, d) for u, d in mem.relational.items()
        if (d.get("interaction_count", 0) or 0) >= MIN_RELATIONAL_INTERACTIONS
    ]
    counts = {
        "episodic": len(mem.episodic),
        "reflective": len(mem.reflective),
        "thematic": len(mem.thematic),
        "relational (>= %d interactions)" % MIN_RELATIONAL_INTERACTIONS: len(relational_rows),
    }
    log.info("Records to migrate: %s", counts)
    if count_only:
        log.info("(dry run — nothing written)")
        return

    n = 0

    for m in mem.episodic:
        if mnemos_bridge.remember(
            content=m.get("content", ""),
            impact="",
            kind="episodic",
            tags=list(m.get("tags") or []) + list(m.get("people") or []),
            confidence=m.get("significance", 0.5),
            source="session",
        ):
            n += 1

    for r in mem.reflective:
        obs = r.get("observation", "")
        if mnemos_bridge.remember(
            content=obs,
            impact=obs,
            kind="semantic",
            tags=["self", "reflection"] + list(r.get("tags") or []),
            confidence=r.get("confidence", 0.6),
            source="session",
        ):
            n += 1

    for t in mem.thematic:
        if mnemos_bridge.remember(
            content=t.get("theme", ""),
            impact="",
            kind="semantic",
            tags=["theme"],
            confidence=min(1.0, t.get("significance", 0.5)),
            source="session",
        ):
            n += 1

    for username, data in relational_rows:
        topics = (data.get("topics_discussed") or [])[:6]
        parts = [f"relationship with @{username}: {data.get('interaction_count', 0)} interactions"]
        if topics:
            parts.append("topics: " + ", ".join(topics))
        if data.get("my_impression"):
            parts.append("impression: " + str(data["my_impression"]))
        if mnemos_bridge.remember(
            content=". ".join(parts),
            impact="",
            kind="semantic",
            tags=["person", "relationship", f"@{username}"],
            confidence=min(0.95, data.get("relationship_warmth", 0.5) or 0.5),
            source="session",
        ):
            n += 1

    SENTINEL.write_text(datetime.now().isoformat())
    log.info("Migrated %d engrams into Mnemos.", n)
    log.info(mnemos_bridge.status())


if __name__ == "__main__":
    migrate(count_only="--count-only" in sys.argv, force="--force" in sys.argv)
