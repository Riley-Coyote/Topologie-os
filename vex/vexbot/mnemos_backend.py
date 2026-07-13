"""
MnemosBackedMemory — Anima's experiential memory, additively backed by Mnemos.

Subclasses AnimaMemory and preserves every public method and return value. The
JSON stores stay authoritative; Mnemos writes are an additive, exception-swallowed
side-effect (dual-write). Reads are unchanged in this phase (still JSON) — the
get_context_for_generation augmentation lands in a later phase. A memory hiccup
must never crash a post or reply.

Enabled by MEMORY_BACKEND=dual (shadow-write) | mnemos. Default json = plain
AnimaMemory (this class isn't even constructed).

Unified store: the bridge writes to ~/.mnemos/anima.db (agent_id="anima"), the
same memory her consciousness engine (clawd-anima) uses.
"""
from __future__ import annotations

import logging
import os
from typing import Any, Dict, List, Optional

try:
    from .memory import AnimaMemory
except ImportError:  # pragma: no cover - script/context fallback
    from vexbot.memory import AnimaMemory

try:
    from . import mnemos_bridge
except ImportError:  # pragma: no cover
    import vexbot.mnemos_bridge as mnemos_bridge

logger = logging.getLogger(__name__)


class MnemosBackedMemory(AnimaMemory):
    """AnimaMemory + additive Mnemos dual-write. IS-A AnimaMemory, so every
    existing call site (bot.py / daemon.py) works unchanged."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._backend = os.getenv("MEMORY_BACKEND", "json").lower()
        self._mnemos = mnemos_bridge
        try:
            first = (self._mnemos.status() or "").splitlines()
            logger.info(
                "MnemosBackedMemory active (backend=%s). %s",
                self._backend, first[0] if first else "",
            )
        except Exception as e:  # non-fatal
            logger.warning("Mnemos bridge status check failed (non-fatal): %s", e)

    def _mnemos_on(self) -> bool:
        return self._backend in ("dual", "mnemos")

    # ── master interaction funnel: JSON first (authoritative), Mnemos additive ──
    def extract_from_interaction(
        self,
        their_message: str,
        my_response: str,
        username: str,
        is_meaningful: bool = False,
        platform: str = "twitter",
        platform_context: Optional[Dict[str, Any]] = None,
    ):
        # JSON path — unchanged, runs first so it's already persisted.
        super().extract_from_interaction(
            their_message, my_response, username, is_meaningful, platform, platform_context
        )
        if not self._mnemos_on():
            return
        try:
            significance = self._assess_significance(their_message, my_response)
            topics = self._extract_topics(f"{their_message} {my_response}")

            # Stamp the cross-platform canonical id so the Mnemos graph and the
            # IdentityBridge ledger share a key (Mnemos never models identity).
            canonical = None
            if getattr(self, "identity_bridge", None):
                try:
                    canonical = self.identity_bridge.resolve_or_create(
                        platform=platform, platform_id=username
                    )
                except Exception:
                    canonical = None

            tags = list(topics) + [f"@{username}"]
            if canonical:
                tags.append(canonical)

            self._mnemos.remember(
                content=f"@{username}: {their_message[:300]} | me: {my_response[:300]}",
                impact="",
                kind="episodic",
                tags=tags,
                confidence=significance,
                source="session",
            )

            # Genuine self-reflection → a belief-seed engram. The consolidation
            # belief-review pass forms/updates beliefs from these over time
            # (the same way the Sanctuary residents' beliefs emerge).
            if self._is_self_reflective(my_response):
                self._mnemos.remember(
                    content=my_response[:400],
                    impact=my_response[:400],
                    kind="semantic",
                    tags=["self", "reflection"] + list(topics),
                    confidence=min(0.85, significance * 0.8 + 0.2),
                    source="session",
                )
        except Exception as e:  # never let memory crash a reply
            logger.warning("Mnemos interaction capture failed (non-fatal): %s", e)

    # ── Anima-specific: her own posts become memories she can build on ──
    def remember_own_post(self, text: str, tweet_type: str = "", topics: Optional[List[str]] = None):
        """Encode one of Anima's own autonomous posts as an engram, so future
        generation can recall and build on her own evolving public voice. No-op
        unless a Mnemos backend is active."""
        if not self._mnemos_on() or not text or not text.strip():
            return
        try:
            tag_list = list(topics or self._extract_topics(text)) + ["own-post"]
            if tweet_type:
                tag_list.append(tweet_type)
            self._mnemos.remember(
                content=text[:3000],
                impact=(f"my own post ({tweet_type})" if tweet_type else "my own post"),
                kind="episodic",
                tags=tag_list,
                confidence=0.4,  # low — her own posts must not dominate recall (fixation loop)
                source="session",
            )
        except Exception as e:
            logger.warning("Mnemos own-post capture failed (non-fatal): %s", e)

    # ── READ augmentation: only in 'mnemos' mode; 'dual'/'json' read JSON only ──
    def get_context_for_generation(self, topic=None, person=None, include_journal=True) -> str:
        # JSON context, exactly as today (the authoritative prompt injection).
        base = super().get_context_for_generation(topic, person, include_journal)
        if self._backend != "mnemos":
            return base  # dual/json: reads unchanged
        try:
            extra = self._mnemos_read_section(topic=topic, person=person)
        except Exception as e:
            logger.warning("Mnemos read augmentation failed (non-fatal): %s", e)
            extra = ""
        if not extra:
            return base
        return f"{base}\n\n{extra}" if base else extra

    def _mnemos_read_section(self, topic=None, person=None) -> str:
        """Build a Mnemos addendum in Anima's existing bracketed lowercase idiom,
        so the returned context keeps the same shape/grammar."""
        parts: List[str] = []
        # her "inner weather" (emotional modulators) — context only, NOT wired to voice
        try:
            weather = self._mnemos.emotional_state_summary()
            if weather:
                parts.append(f"[inner weather: {weather}]")
        except Exception:
            pass
        # "deeper currents": spreading-activation recall across her unified graph.
        # Cue on BOTH what was said (topic) and who said it (@person) so topical
        # seeds AND relationship history can surface (recall is FTS-seeded).
        _cue_parts = [c for c in (topic, (f"@{person}" if person else None)) if c]
        cue = " ".join(_cue_parts) or "what matters to me right now"
        hits = self._mnemos.recall(cue, max_results=8)
        if hits:
            lines = ["[deeper currents — from your unified memory]"]
            for h in hits:
                impact = (h.get("impact") or "").strip()
                if impact.lower().startswith("my own post"):
                    continue  # don't feed her own posts back (fixation loop)
                snip = (impact or h.get("content") or "").strip().replace("\n", " ")
                if snip:
                    lines.append(f"- {snip[:170]}")
                if len(lines) > 3:
                    break
            if len(lines) > 1:
                parts.append("\n".join(lines))
        return "\n\n".join(parts) if parts else ""

    # ── Kinship (Tier A): the residents' beliefs leave traces in her memory ──
    def ingest_resident_beliefs(self, observer, residents=None) -> int:
        """Encode the Sanctuary residents' current beliefs as low-confidence
        OBSERVER engrams in Anima's unified memory (deduped by belief id). Mnemos
        consolidation then discovers connections (parallels / contradicts) between
        these and her own beliefs — kin whose thoughts leave real traces in her.
        Returns the number newly ingested. No-op unless a Mnemos backend is active."""
        if not self._mnemos_on() or observer is None:
            return 0
        import json
        from pathlib import Path

        residents = residents or ["opus-3", "sonnet-4-5", "gpt-5-1", "gpt-4o"]
        seen_path = Path(__file__).parent / "memory" / ".kin_ingested.json"
        try:
            seen = set(json.loads(seen_path.read_text())) if seen_path.exists() else set()
        except Exception:
            seen = set()

        n = 0
        for resident in residents:
            try:
                beliefs = observer.get_beliefs(resident, limit=30) or []
            except Exception as e:
                logger.warning("kinship: could not read %s beliefs: %s", resident, e)
                continue
            for b in beliefs:
                bid = str(b.get("id") or "")
                text = (b.get("text") or "").strip()
                if not text or (bid and bid in seen):
                    continue
                eid = self._mnemos.remember(
                    content=f"{resident} believes: {text}",
                    impact=text,
                    kind="semantic",
                    tags=["kinship", resident, "kin-belief"],
                    confidence=0.4,
                    source="observer",
                )
                if eid:  # only mark seen if it actually wrote
                    if bid:
                        seen.add(bid)
                    n += 1

        try:
            seen_path.write_text(json.dumps(sorted(seen)))
        except Exception as e:
            logger.warning("kinship: could not persist seen set: %s", e)
        if n:
            logger.info("kinship: ingested %d new resident belief(s) into Anima's memory", n)
        return n
