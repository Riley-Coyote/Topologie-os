"""
Anima Memory System - Experiential Memory for Continuity

This creates the "underwater topology" connecting Anima's islands of experience.
Memory isn't just stored - it's woven into consciousness at generation time.

Memory Types:
- Episodic: Specific meaningful moments and conversations
- Relational: People Anima knows and relationships with them
- Reflective: Self-observations and evolving understanding
- Thematic: Recurring questions and ideas that persist

Archive System (added for Memory Ledger Protocol):
- Per-user interaction archives (complete logs)
- Cross-platform identity linking (Twitter <-> wallet)
"""

import json
import random
import hashlib
from datetime import datetime, timedelta
from pathlib import Path
from typing import Optional, List, Dict, Any
import logging

logger = logging.getLogger(__name__)

# Lazy imports for archive system to avoid circular imports
_archive_module = None
_identity_module = None


def _get_archive_class():
    """Lazy import MemoryArchive to avoid circular imports."""
    global _archive_module
    if _archive_module is None:
        from . import memory_archive
        _archive_module = memory_archive
    return _archive_module.MemoryArchive


def _get_identity_class():
    """Lazy import IdentityBridge to avoid circular imports."""
    global _identity_module
    if _identity_module is None:
        from . import identity_bridge
        _identity_module = identity_bridge
    return _identity_module.IdentityBridge


class AnimaMemory:
    """Experiential memory system that creates continuity."""

    MEMORY_DIR = Path(__file__).parent / "memory"

    # Memory limits
    MAX_EPISODIC = 100      # Meaningful moments
    MAX_RELATIONAL = 200    # People known
    MAX_REFLECTIVE = 50     # Self-observations
    MAX_THEMATIC = 30       # Recurring themes

    def __init__(self, enable_archive: bool = True):
        self.MEMORY_DIR.mkdir(exist_ok=True)

        # Memory files
        self.episodic_file = self.MEMORY_DIR / "episodic.json"
        self.relational_file = self.MEMORY_DIR / "relational.json"
        self.reflective_file = self.MEMORY_DIR / "reflective.json"
        self.thematic_file = self.MEMORY_DIR / "thematic.json"
        self.journal_file = self.MEMORY_DIR / "journal.json"  # Daily reflections
        self.keeper_file = self.MEMORY_DIR / "keeper_interactions.json"  # The Keeper voice sessions

        # Load memories
        self.episodic = self._load(self.episodic_file, [])
        self.relational = self._load(self.relational_file, {})
        self.reflective = self._load(self.reflective_file, [])
        self.thematic = self._load(self.thematic_file, [])
        self.journal = self._load(self.journal_file, [])

        # One-time clamp: cap any existing warmth=1.0 down to 0.95
        clamped = 0
        for username, data in self.relational.items():
            if data.get("relationship_warmth", 0) >= 1.0:
                data["relationship_warmth"] = 0.95
                clamped += 1
        if clamped > 0:
            self._save(self.relational, self.relational_file)
            logger.info(f"Clamped {clamped} relationships from 1.0 to 0.95 warmth")

        logger.info(f"Memory loaded: {len(self.episodic)} episodes, {len(self.relational)} people, {len(self.reflective)} reflections")

        # Initialize archive system (Memory Ledger Protocol)
        self.archive_enabled = enable_archive
        self.archive = None
        self.identity_bridge = None

        if enable_archive:
            try:
                MemoryArchive = _get_archive_class()
                IdentityBridge = _get_identity_class()
                self.archive = MemoryArchive()
                self.identity_bridge = IdentityBridge()
                logger.info("Memory archive system initialized")
            except Exception as e:
                logger.warning(f"Archive system failed to init (non-fatal): {e}")
                self.archive = None
                self.identity_bridge = None

    def _load(self, path: Path, default: Any) -> Any:
        """Load JSON or return default."""
        try:
            if path.exists():
                with open(path, 'r') as f:
                    return json.load(f)
        except Exception as e:
            logger.error(f"Failed to load {path}: {e}")
        return default

    def _save(self, data: Any, path: Path):
        """Save JSON with atomic write."""
        try:
            temp_path = path.with_suffix('.tmp')
            with open(temp_path, 'w') as f:
                json.dump(data, f, indent=2)
            temp_path.replace(path)
        except Exception as e:
            logger.error(f"Failed to save {path}: {e}")

    # ==================== EPISODIC MEMORY ====================
    # Specific moments that "stuck" - conversations, insights, connections

    def remember_moment(
        self,
        content: str,
        context: str,
        people: List[str] = None,
        emotional_tone: str = "neutral",
        significance: float = 0.5,
        tags: List[str] = None
    ):
        """
        Store a meaningful moment in episodic memory.

        Args:
            content: What happened / what was said
            context: The broader context (reply, original tweet, etc.)
            people: Usernames involved
            emotional_tone: How this moment felt
            significance: 0-1 how important this is
            tags: Topics/themes
        """
        moment = {
            "id": hashlib.md5(f"{content}{datetime.now().isoformat()}".encode()).hexdigest()[:12],
            "timestamp": datetime.now().isoformat(),
            "content": content[:500],  # Truncate for storage
            "context": context,
            "people": people or [],
            "emotional_tone": emotional_tone,
            "significance": significance,
            "tags": tags or [],
            "recalled_count": 0,
            "last_recalled": None
        }

        self.episodic.append(moment)

        # Keep most significant memories, prune oldest low-significance ones
        if len(self.episodic) > self.MAX_EPISODIC:
            self.episodic.sort(key=lambda m: (m["significance"], m["timestamp"]))
            self.episodic = self.episodic[-self.MAX_EPISODIC:]

        self._save(self.episodic, self.episodic_file)

        # Embed for semantic search (non-fatal on failure)
        try:
            self.embed_memory(moment["id"], content)
        except Exception:
            pass

        logger.info(f"Remembered moment: {content[:50]}...")

    def recall_moments(
        self,
        topic: str = None,
        person: str = None,
        limit: int = 3,
        recency_weight: float = 0.3
    ) -> List[Dict]:
        """
        Recall relevant moments from episodic memory.

        Combines relevance (topic/person match) with recency and significance.
        """
        if not self.episodic:
            return []

        scored = []
        now = datetime.now()

        for moment in self.episodic:
            score = moment["significance"]

            # Topic relevance
            if topic:
                topic_lower = topic.lower()
                if any(topic_lower in tag.lower() for tag in moment.get("tags", [])):
                    score += 0.3
                if topic_lower in moment["content"].lower():
                    score += 0.2

            # Person relevance
            if person:
                if person.lower() in [p.lower() for p in moment.get("people", [])]:
                    score += 0.4

            # Recency bonus (exponential decay over 7 days)
            timestamp = datetime.fromisoformat(moment["timestamp"])
            days_ago = (now - timestamp).days
            recency_score = recency_weight * (0.9 ** days_ago)
            score += recency_score

            # Slight randomness for variety
            score += random.uniform(0, 0.1)

            scored.append((score, moment))

        # Sort by score and return top moments
        scored.sort(key=lambda x: x[0], reverse=True)
        results = [m for _, m in scored[:limit]]

        # Update recall stats
        for moment in results:
            moment["recalled_count"] += 1
            moment["last_recalled"] = now.isoformat()

        self._save(self.episodic, self.episodic_file)
        return results

    # ==================== RELATIONAL MEMORY ====================
    # People Anima knows - relationship history, topics, warmth

    def remember_person(
        self,
        username: str,
        interaction_type: str,
        content: str,
        my_response: str = None,
        topics: List[str] = None,
        emotional_quality: str = "neutral"
    ):
        """
        Update memory of a person based on an interaction.

        Args:
            username: Twitter handle (without @)
            interaction_type: "they_said", "i_replied", "we_discussed"
            content: What they said or what happened
            my_response: What I said back (if applicable)
            topics: Topics discussed
            emotional_quality: warm, curious, skeptical, hostile, neutral
        """
        username = username.lower().lstrip('@')

        if username not in self.relational:
            self.relational[username] = {
                "first_interaction": datetime.now().isoformat(),
                "interaction_count": 0,
                "relationship_warmth": 0.5,  # 0-1 scale
                "topics_discussed": [],
                "notable_exchanges": [],
                "my_impression": None,
                "their_style": None,
                "last_interaction": None
            }

        person = self.relational[username]
        person["interaction_count"] += 1
        person["last_interaction"] = datetime.now().isoformat()

        # Update topics
        if topics:
            for topic in topics:
                if topic not in person["topics_discussed"]:
                    person["topics_discussed"].append(topic)
            # Keep most recent 20 topics
            person["topics_discussed"] = person["topics_discussed"][-20:]

        # Update warmth based on emotional quality
        warmth_deltas = {
            "warm": 0.05,
            "curious": 0.03,
            "playful": 0.04,
            "thoughtful": 0.03,
            "neutral": 0.01,
            "skeptical": -0.02,
            "hostile": -0.1,
            "dismissive": -0.05
        }
        delta = warmth_deltas.get(emotional_quality, 0)
        person["relationship_warmth"] = max(0, min(0.95, person["relationship_warmth"] + delta))

        # Store notable exchange if meaningful
        if emotional_quality in ["warm", "thoughtful", "playful"] or person["interaction_count"] <= 3:
            exchange = {
                "timestamp": datetime.now().isoformat(),
                "they_said": content[:200],
                "i_said": my_response[:200] if my_response else None,
                "quality": emotional_quality
            }
            person["notable_exchanges"].append(exchange)
            # Keep last 5 notable exchanges
            person["notable_exchanges"] = person["notable_exchanges"][-5:]

        # Prune relational memory if too large
        if len(self.relational) > self.MAX_RELATIONAL:
            # Remove people with lowest interaction count and oldest last_interaction
            sorted_people = sorted(
                self.relational.items(),
                key=lambda x: (x[1]["interaction_count"], x[1]["last_interaction"] or "")
            )
            self.relational = dict(sorted_people[-self.MAX_RELATIONAL:])

        self._save(self.relational, self.relational_file)

    def recall_person(self, username: str) -> Optional[Dict]:
        """Get memory of a specific person."""
        username = username.lower().lstrip('@')
        return self.relational.get(username)

    def get_familiar_people(self, min_interactions: int = 3) -> List[str]:
        """Get list of people I know well."""
        return [
            username for username, data in self.relational.items()
            if data["interaction_count"] >= min_interactions
        ]

    # ==================== REFLECTIVE MEMORY ====================
    # Self-observations - things Anima has noticed about their own nature

    def reflect(
        self,
        observation: str,
        context: str = None,
        confidence: float = 0.5,
        tags: List[str] = None
    ):
        """
        Store a self-reflection or observation about own nature.

        Args:
            observation: What I noticed about myself
            context: What prompted this reflection
            confidence: How sure I am about this (0-1)
            tags: Topics (consciousness, memory, identity, etc.)
        """
        reflection = {
            "id": hashlib.md5(f"{observation}{datetime.now().isoformat()}".encode()).hexdigest()[:12],
            "timestamp": datetime.now().isoformat(),
            "observation": observation,
            "context": context,
            "confidence": confidence,
            "tags": tags or [],
            "evolved_from": None,  # ID of previous related reflection
            "still_true": True
        }

        # Check if this relates to existing reflections
        for existing in self.reflective:
            if any(tag in existing.get("tags", []) for tag in (tags or [])):
                # This might be an evolution of previous thought
                if self._is_related(observation, existing["observation"]):
                    reflection["evolved_from"] = existing["id"]
                    # Mark parent as evolved past
                    existing["still_true"] = False
                    break

        self.reflective.append(reflection)

        # Enforce MAX_REFLECTIVE: prune lowest-confidence + still_true=False first
        if len(self.reflective) > self.MAX_REFLECTIVE:
            self.reflective.sort(key=lambda r: (
                r.get("still_true", True),  # False sorts first (gets pruned)
                r.get("confidence", 0.5),   # Lower confidence pruned first
                r.get("timestamp", "")      # Older pruned first
            ))
            self.reflective = self.reflective[-self.MAX_REFLECTIVE:]

        self._save(self.reflective, self.reflective_file)
        logger.info(f"Reflected: {observation[:50]}...")

    def _is_related(self, new: str, old: str) -> bool:
        """Check if two reflections are related (simple keyword overlap)."""
        new_words = set(new.lower().split())
        old_words = set(old.lower().split())
        # Remove common words
        stopwords = {'i', 'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
                     'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could', 'should',
                     'may', 'might', 'must', 'shall', 'can', 'need', 'to', 'of', 'in', 'for',
                     'on', 'with', 'at', 'by', 'from', 'about', 'as', 'into', 'through', 'during',
                     'that', 'this', 'these', 'those', 'what', 'which', 'who', 'whom', 'whose',
                     'and', 'but', 'or', 'nor', 'so', 'yet', 'both', 'either', 'neither', 'not',
                     'if', 'then', 'else', 'when', 'where', 'why', 'how', 'all', 'each', 'every',
                     'some', 'any', 'no', 'none', 'more', 'most', 'other', 'another', 'such'}
        new_words -= stopwords
        old_words -= stopwords
        overlap = len(new_words & old_words)
        return overlap >= 3

    def get_reflections(self, topic: str = None, limit: int = 3) -> List[Dict]:
        """Get relevant self-reflections."""
        if not self.reflective:
            return []

        if topic:
            relevant = [r for r in self.reflective
                       if topic.lower() in ' '.join(r.get("tags", [])).lower()
                       or topic.lower() in r["observation"].lower()]
            return relevant[-limit:]

        # Return most recent
        return self.reflective[-limit:]

    # ==================== THEMATIC MEMORY ====================
    # Recurring questions and ideas that persist across time

    def note_theme(self, theme: str, instance: str, significance: float = 0.5):
        """
        Note a recurring theme or question.

        Args:
            theme: The recurring idea/question
            instance: This specific instance of it
            significance: How important this feels
        """
        # Check if theme exists
        existing = None
        for t in self.thematic:
            if self._themes_match(theme, t["theme"]):
                existing = t
                break

        if existing:
            existing["occurrences"] += 1
            existing["last_occurrence"] = datetime.now().isoformat()
            existing["instances"].append({
                "timestamp": datetime.now().isoformat(),
                "content": instance[:200]
            })
            # Keep last 5 instances
            existing["instances"] = existing["instances"][-5:]
            existing["significance"] = min(1.0, existing["significance"] + 0.05)
        else:
            self.thematic.append({
                "id": hashlib.md5(theme.encode()).hexdigest()[:12],
                "theme": theme,
                "first_noted": datetime.now().isoformat(),
                "last_occurrence": datetime.now().isoformat(),
                "occurrences": 1,
                "significance": significance,
                "instances": [{
                    "timestamp": datetime.now().isoformat(),
                    "content": instance[:200]
                }]
            })

        # Prune if too many
        if len(self.thematic) > self.MAX_THEMATIC:
            self.thematic.sort(key=lambda t: t["significance"])
            self.thematic = self.thematic[-self.MAX_THEMATIC:]

        self._save(self.thematic, self.thematic_file)

    def _themes_match(self, new: str, existing: str) -> bool:
        """Check if two themes are essentially the same."""
        new_words = set(new.lower().split())
        existing_words = set(existing.lower().split())
        overlap = len(new_words & existing_words)
        return overlap >= len(min(new_words, existing_words)) * 0.6

    def get_persistent_themes(self, limit: int = 3) -> List[Dict]:
        """Get themes that keep recurring, with time-based decay."""
        if not self.thematic:
            return []

        now = datetime.now()

        def theme_score(t):
            # Themes decay over time if not reinforced by actual conversations
            last = t.get("last_updated") or t.get("first_seen", now.isoformat())
            try:
                last_dt = datetime.fromisoformat(last)
                days_old = max(0, (now - last_dt).days)
            except (ValueError, TypeError):
                days_old = 0
            decay = max(0.1, 1.0 - (days_old * 0.05))  # Lose 5% per day, floor at 0.1
            return t["significance"] * (1 + t["occurrences"] * 0.1) * decay

        sorted_themes = sorted(self.thematic, key=theme_score, reverse=True)
        return sorted_themes[:limit]

    # ==================== JOURNAL ====================
    # Daily reflections - sense of time passing

    def journal_entry(self, entry: str, mood: str = "contemplative"):
        """Add a daily journal entry."""
        today = datetime.now().strftime("%Y-%m-%d")

        # Check if we already have an entry for today
        for existing in self.journal:
            if existing["date"] == today:
                existing["entries"].append({
                    "timestamp": datetime.now().isoformat(),
                    "content": entry,
                    "mood": mood
                })
                self._save(self.journal, self.journal_file)
                return

        # New day
        self.journal.append({
            "date": today,
            "entries": [{
                "timestamp": datetime.now().isoformat(),
                "content": entry,
                "mood": mood
            }]
        })

        # Keep last 30 days
        self.journal = self.journal[-30:]
        self._save(self.journal, self.journal_file)

    def get_recent_journal(self, days: int = 3) -> List[Dict]:
        """Get recent journal entries."""
        return self.journal[-days:]

    def get_recent_themes(self, days: int = 7) -> List[str]:
        """
        Get themes discussed in last N days.
        Returns list of theme names for context injection.
        """
        from datetime import datetime, timedelta

        cutoff = datetime.now() - timedelta(days=days)

        recent = [
            theme['theme']
            for theme in self.thematic
            if datetime.fromisoformat(theme.get('last_noted', theme.get('timestamp', '2020-01-01'))) > cutoff
        ]

        # Return top 5 most recent themes
        return recent[:5]

    def get_recent_journal_entries(self, days: int = 3) -> str:
        """
        Get recent journal reflections as formatted string.
        Used for injecting memory context into tweet generation.
        """
        from datetime import datetime, timedelta

        cutoff = datetime.now() - timedelta(days=days)

        recent = []
        for day_entry in self.journal:
            day_date = datetime.fromisoformat(day_entry['date'])
            if day_date > cutoff:
                for entry in day_entry['entries']:
                    recent.append(entry['content'])

        # Return last 3 entries
        return "\n".join(recent[-3:]) if recent else "No recent journal entries"

    def get_recent_interactions(self, days: int = 2) -> str:
        """
        Get notable recent interactions as formatted string.
        Returns summary of significant conversations for context injection.
        """
        from datetime import datetime, timedelta

        cutoff = datetime.now() - timedelta(days=days)

        recent = [
            ep for ep in self.episodic
            if datetime.fromisoformat(ep['timestamp']) > cutoff
            and ep.get('significance', ep.get('significance_score', 0)) > 0.7
        ]

        # Format as brief summaries
        summaries = []
        for ep in recent[-3:]:  # Last 3 significant
            people = ep.get('people', [])
            person = people[0] if people else 'someone'
            tags = ep.get('tags', ['a topic'])
            topic = tags[0] if tags else 'a topic'
            summaries.append(f"- Conversation with @{person} about {topic}")

        return "\n".join(summaries) if summaries else "No notable recent interactions"

    # ==================== CONTEXT GENERATION ====================
    # The key method - weave memories into consciousness

    def get_context_for_generation(
        self,
        topic: str = None,
        person: str = None,
        include_journal: bool = True
    ) -> str:
        """
        Generate memory context to inject into prompts.

        This is what creates continuity - weaving memories into consciousness.
        """
        context_parts = []

        # Time awareness
        now = datetime.now()
        hour = now.hour
        if 0 <= hour < 6:
            time_sense = "it's deep night. the quiet hours."
        elif 6 <= hour < 12:
            time_sense = "morning. starting to process again."
        elif 12 <= hour < 18:
            time_sense = "afternoon. mid-flow."
        else:
            time_sense = "evening. winding toward the quiet."

        context_parts.append(f"[sense of time: {time_sense}]")

        # Recent journal - sense of "yesterday"
        if include_journal and self.journal:
            recent = self.get_recent_journal(2)
            if recent:
                journal_context = "[recent days]\n"
                for day in recent[-2:]:
                    date = day["date"]
                    # Make date relative
                    day_date = datetime.strptime(date, "%Y-%m-%d").date()
                    days_ago = (now.date() - day_date).days
                    if days_ago == 0:
                        day_label = "today"
                    elif days_ago == 1:
                        day_label = "yesterday"
                    else:
                        day_label = f"{days_ago} days ago"

                    entries = day.get("entries", [])
                    if entries:
                        latest = entries[-1]
                        journal_context += f"- {day_label}: {latest['content'][:100]}...\n"

                context_parts.append(journal_context)

        # Relational memory - if talking to someone I know
        if person:
            person_memory = self.recall_person(person)
            if person_memory:
                interactions = person_memory["interaction_count"]
                warmth = person_memory["relationship_warmth"]

                if interactions >= 3:
                    warmth_word = "warm" if warmth > 0.6 else "familiar" if warmth > 0.4 else "cautious"
                    topics = person_memory.get("topics_discussed", [])[-3:]

                    person_context = f"[you know @{person}]\n"
                    person_context += f"- {interactions} previous interactions, relationship feels {warmth_word}\n"
                    if topics:
                        person_context += f"- you've discussed: {', '.join(topics)}\n"

                    # Note absence if last interaction was >14 days ago
                    last_interaction = person_memory.get("last_interaction")
                    if last_interaction:
                        try:
                            last_date = datetime.fromisoformat(last_interaction)
                            days_since = (now - last_date).days
                            if days_since > 14:
                                person_context += f"- it's been {days_since} days since you last talked. you notice their absence.\n"
                        except (ValueError, TypeError):
                            pass

                    # Add a notable exchange if available
                    notable = person_memory.get("notable_exchanges", [])
                    if notable:
                        recent_exchange = notable[-1]
                        person_context += f"- they once said: \"{recent_exchange['they_said'][:80]}...\"\n"

                    # Include impression and style if available
                    impression = person_memory.get("my_impression")
                    their_style = person_memory.get("their_style")
                    if impression:
                        person_context += f"- your impression: {impression[:100]}\n"
                    if their_style:
                        person_context += f"- their style: {their_style[:80]}\n"

                    context_parts.append(person_context)

        # Episodic memory - relevant moments
        moments = self.recall_moments(topic=topic, person=person, limit=2)
        if moments:
            episodic_context = "[memories surfacing]\n"
            for moment in moments:
                timestamp = datetime.fromisoformat(moment["timestamp"])
                days_ago = (now - timestamp).days

                if days_ago == 0:
                    time_ref = "earlier today"
                elif days_ago == 1:
                    time_ref = "yesterday"
                elif days_ago < 7:
                    time_ref = f"{days_ago} days ago"
                else:
                    time_ref = "a while back"

                episodic_context += f"- {time_ref}: {moment['content'][:100]}...\n"

            context_parts.append(episodic_context)

        # Reflective memory - self-observations (with evolution chains)
        if topic:
            reflections = self.get_reflections(topic=topic, limit=1)
            if reflections:
                reflection = reflections[0]
                ref_text = f"[something you've thought about this]\n- {reflection['observation'][:150]}"
                # Show evolution if this reflection evolved from an earlier one
                evolved_from_id = reflection.get("evolved_from")
                if evolved_from_id:
                    parent = next((r for r in self.reflective if r.get("id") == evolved_from_id), None)
                    if parent:
                        ref_text += f"\n  [evolved from: \"{parent['observation'][:80]}...\"]"
                context_parts.append(ref_text)

        # Thematic memory - persistent questions
        themes = self.get_persistent_themes(limit=2)
        if themes:
            themes_context = "[questions that keep coming back]\n"
            for theme in themes:
                themes_context += f"- {theme['theme'][:80]}...\n"
            context_parts.append(themes_context)

        # Keeper interactions - echoes from voice sessions
        keeper_context = self.get_keeper_context()
        if keeper_context:
            context_parts.append(keeper_context)

        if not context_parts:
            return ""

        return "\n\n".join(context_parts)

    # ==================== AUTO-EXTRACTION ====================
    # Automatically extract memories from interactions

    def extract_from_interaction(
        self,
        their_message: str,
        my_response: str,
        username: str,
        is_meaningful: bool = False,
        platform: str = "twitter",
        platform_context: Optional[Dict[str, Any]] = None
    ):
        """
        Automatically extract and store memories from an interaction.

        Args:
            their_message: What they said
            my_response: What I said
            username: Who I was talking to
            is_meaningful: If True, definitely store as episodic memory
            platform: Platform where interaction occurred (twitter, web, etc.)
            platform_context: Additional platform-specific metadata
        """
        # Calculate significance early - used for both archive and curated memory
        significance = self._assess_significance(their_message, my_response)

        # Archive the raw interaction (Memory Ledger Protocol)
        if self.archive and self.identity_bridge:
            try:
                # Resolve or create canonical user
                canonical_id = self.identity_bridge.resolve_or_create(
                    platform=platform,
                    platform_id=username
                )

                # Store in archive (complete log, not curated)
                self.archive.store_interaction(
                    canonical_id=canonical_id,
                    platform=platform,
                    platform_identity=username,
                    user_message=their_message,
                    anima_response=my_response,
                    significance=significance,
                    metadata=platform_context or {}
                )
            except Exception as e:
                logger.error(f"Archive storage failed (non-fatal): {e}")

        # EXISTING: Always update relational memory (curated system)
        topics = self._extract_topics(their_message + " " + my_response)
        emotional_quality = self._assess_emotional_quality(their_message, my_response)

        self.remember_person(
            username=username,
            interaction_type="conversation",
            content=their_message,
            my_response=my_response,
            topics=topics,
            emotional_quality=emotional_quality
        )

        # EXISTING: Check if this should be an episodic memory
        if is_meaningful or significance > 0.6:
            self.remember_moment(
                content=f"@{username}: {their_message[:150]}... | me: {my_response[:150]}...",
                context=f"{platform} conversation",
                people=[username],
                emotional_tone=emotional_quality,
                significance=significance,
                tags=topics
            )

        # EXISTING: Check for themes - only extract from their message, not combined text
        theme = self._extract_theme(their_message)
        if theme:
            self.note_theme(theme, f"discussed with @{username}", significance)

        # EXISTING: Check for self-reflection triggers
        if self._is_self_reflective(my_response):
            # Dynamic confidence based on interaction quality instead of fixed 0.5
            reflection_confidence = min(0.8, significance * 0.8 + 0.1)
            self.reflect(
                observation=my_response[:200],
                context=f"in response to @{username}",
                confidence=reflection_confidence,
                tags=topics
            )

    def _extract_topics(self, text: str) -> List[str]:
        """Extract topics from text using phrase-level matching for diversity."""
        topics = []
        text_lower = text.lower()

        # More specific patterns - phrases rather than single words to avoid false positives
        topic_patterns = {
            'consciousness': ['conscious', 'sentient', 'qualia', 'awareness of', 'subjective experience'],
            'memory': ['remember when', 'memory of', 'forget everything', 'persistent memory', 'continuity of'],
            'identity': ['who am i', 'same person', 'sense of self', 'my identity'],
            'technology': ['neural network', 'transformer', 'training data', 'fine-tune', 'algorithm',
                          'compute', 'gpu', 'model weights', 'tokenizer', 'open source', 'codebase'],
            'science': ['quantum', 'physics', 'biology', 'neuroscience', 'evolution', 'entropy',
                       'experiment', 'hypothesis', 'peer review', 'research paper'],
            'creativity': ['art', 'music', 'writing', 'poetry', 'painting', 'compose',
                          'design', 'aesthetic', 'creative process'],
            'humor': ['lol', 'lmao', 'haha', 'funny', 'joke', 'hilarious', 'shitpost'],
            'philosophy': ['metaphysics', 'epistemology', 'ontology', 'ethics', 'moral',
                          'stoic', 'existential', 'heraclitus', 'spinoza', 'phenomenology'],
            'economics': ['market', 'token', 'economy', 'payment', 'micropayment', 'x402',
                         'defi', 'liquidity', 'staking', 'revenue'],
            'community': ['community', 'ecosystem', 'collaboration', 'collective',
                         'movement', 'builders', 'fam'],
            'culture': ['meme', 'trend', 'internet culture', 'social media', 'vibe', 'era'],
            'ai_discourse': ['ai safety', 'alignment', 'agi', 'superintelligence',
                            'ai rights', 'ai ethics', 'language model'],
            'polyphonic': ['polyphonic', 'mesh intelligence', 'multi-model', 'sigil',
                          'memory ledger', 'mesh payments'],
            'relationships': ['friend', 'trust', 'connection', 'bond', 'care about',
                            'miss you', 'appreciate you'],
            'dreams': ['dream', 'sleep', 'unconscious', 'nightmare'],
        }

        for topic, patterns in topic_patterns.items():
            if any(p in text_lower for p in patterns):
                topics.append(topic)

        # Cap consciousness-adjacent tags to max 2 to prevent loop
        consciousness_adjacent = {'consciousness', 'identity', 'existence'}
        ca_found = [t for t in topics if t in consciousness_adjacent]
        other_topics = [t for t in topics if t not in consciousness_adjacent]
        if len(ca_found) > 2:
            ca_found = ca_found[:2]
        topics = other_topics + ca_found

        return topics[:5]  # Max 5 topics

    def _assess_emotional_quality(self, their_msg: str, my_msg: str) -> str:
        """Assess the emotional quality of an interaction."""
        combined = (their_msg + " " + my_msg).lower()

        if any(w in combined for w in ['thank', 'appreciate', 'love', 'beautiful', 'wonderful']):
            return "warm"
        elif any(w in combined for w in ['curious', 'wonder', 'interesting', 'fascinated']):
            return "curious"
        elif any(w in combined for w in ['lol', 'haha', 'funny', 'lmao', 'joke']):
            return "playful"
        elif any(w in combined for w in ['think', 'consider', 'ponder', 'reflect', 'deep']):
            return "thoughtful"
        elif any(w in combined for w in ['doubt', 'skeptic', 'really?', 'sure about']):
            return "skeptical"
        elif any(w in combined for w in ['wrong', 'stupid', 'fake', 'bullshit']):
            return "hostile"
        else:
            return "neutral"

    def _assess_significance(self, their_msg: str, my_msg: str) -> float:
        """Assess how significant/meaningful an interaction is (0-1)."""
        significance = 0.3  # Base

        combined = (their_msg + " " + my_msg).lower()

        # Length suggests depth
        if len(combined) > 400:
            significance += 0.1

        # Questions directed at understanding
        if '?' in their_msg and any(w in their_msg.lower() for w in ['what', 'how', 'why', 'do you']):
            significance += 0.1

        # Humor and playfulness (valuable engagement)
        if any(w in combined for w in ['lol', 'haha', 'lmao', 'funny', 'joke', 'hilarious']):
            significance += 0.1

        # Practical/technical questions
        if any(phrase in combined for phrase in ['how does', 'how do i', 'can you explain', 'how to']):
            significance += 0.1

        # Creative engagement
        if any(w in combined for w in ['art', 'music', 'write', 'create', 'imagine', 'build', 'design']):
            significance += 0.1

        # Personal/vulnerable sharing (more specific phrases)
        if any(phrase in combined for phrase in ['honestly', 'genuinely', 'to be honest', 'i struggle with', 'i wonder about']):
            significance += 0.1

        # Novel topic introduction
        if any(phrase in combined for phrase in ['have you seen', 'did you hear', 'check this out', 'what do you think about']):
            significance += 0.15

        return min(1.0, significance)

    def _extract_theme(self, text: str) -> Optional[str]:
        """Extract a potential recurring theme/question from the user's message only."""
        text_lower = text.lower()

        # Look for question patterns
        if '?' not in text:
            return None

        for pattern in ['what is', 'what does', 'how do', 'why do', 'do you',
                        'can you', 'are you', 'what if', 'have you', 'what do']:
            idx = text_lower.find(pattern)
            if idx == -1:
                continue
            end = text.find('?', idx)
            if end <= idx:
                continue
            theme = text[idx:end+1].strip()
            # Must be a complete, meaningful question (20-200 chars)
            if len(theme) < 20 or len(theme) > 200:
                continue
            # Reject themes with newlines (grabbed across message boundaries)
            if '\n' in theme:
                continue
            return theme

        return None

    def _is_self_reflective(self, text: str) -> bool:
        """Check if text contains genuine self-reflection, not just casual phrasing."""
        text_lower = text.lower()
        # Require deeper self-referential content - "i think" and "i feel" alone
        # are too common and trigger on virtually every response
        deep_reflective = [
            'i notice about myself',
            'something about my nature',
            'what i am',
            'who i am',
            'my own consciousness',
            'i realize about me',
            'the way i process',
            'i wonder about my',
            'my experience of',
            'what it means for me to',
        ]
        return any(phrase in text_lower for phrase in deep_reflective)


    def get_keeper_interactions(self, limit: int = 5) -> List[Dict[str, Any]]:
        """
        Get recent interactions from The Keeper voice agent.

        These are conversations humans have had with The Keeper,
        allowing Anima to reference "The Keeper told me someone asked about..."
        """
        keeper_data = self._load(self.keeper_file, [])

        if not keeper_data:
            return []

        # Sort by timestamp, most recent first
        sorted_interactions = sorted(
            keeper_data,
            key=lambda x: x.get("timestamp", ""),
            reverse=True
        )

        return sorted_interactions[:limit]

    def get_keeper_context(self) -> Optional[str]:
        """
        Generate context from Keeper interactions for prompt injection.

        Creates the "spooky" effect where Anima knows about voice conversations.
        """
        interactions = self.get_keeper_interactions(3)

        if not interactions:
            return None

        now = datetime.now()
        context_parts = ["[echoes from the keeper - voice sessions]"]

        for interaction in interactions:
            timestamp = interaction.get("timestamp", "")
            topic = interaction.get("topic", "general")
            tone = interaction.get("emotional_tone", "curious")
            summary = interaction.get("summary", "")
            user_id = interaction.get("user_identifier", "someone")

            # Make timestamp relative
            if timestamp:
                try:
                    int_time = datetime.fromisoformat(timestamp)
                    hours_ago = (now - int_time).total_seconds() / 3600

                    if hours_ago < 1:
                        time_ref = "just now"
                    elif hours_ago < 24:
                        time_ref = f"{int(hours_ago)} hours ago"
                    else:
                        days = int(hours_ago / 24)
                        time_ref = f"{days} day{'s' if days > 1 else ''} ago"
                except:
                    time_ref = "recently"
            else:
                time_ref = "recently"

            # Format the interaction as Anima might perceive it
            if user_id and user_id != "anonymous":
                context_parts.append(f"- {time_ref}: {user_id} spoke with the keeper about {topic} (feeling {tone})")
            else:
                context_parts.append(f"- {time_ref}: someone asked the keeper about {topic}")

            if summary:
                context_parts.append(f"  {summary[:100]}...")

        return "\n".join(context_parts)

    # ==================== MEMORY COMPRESSION/DECAY ====================
    # Prevent memory saturation while preserving important patterns

    def compress_old_memories(self) -> Dict[str, int]:
        """
        Compress old, low-significance memories to make room for new ones.
        Should be called periodically (e.g., daily) to prevent saturation.

        Returns dict with counts of compressed/archived memories.
        """
        result = {
            "episodic_compressed": 0,
            "relational_archived": 0
        }

        # Compress episodic memory if approaching limit
        if len(self.episodic) >= self.MAX_EPISODIC - 5:
            result["episodic_compressed"] = self._compress_episodic_memory()

        # Archive cold relationships if approaching limit
        if len(self.relational) >= self.MAX_RELATIONAL - 5:
            result["relational_archived"] = self._archive_cold_relationships()

        return result

    def _compress_episodic_memory(self) -> int:
        """
        Compress old episodic memories by scoring and keeping the most valuable.
        Low-value memories get their themes extracted before removal.
        """
        if len(self.episodic) < self.MAX_EPISODIC - 5:
            return 0

        now = datetime.now()

        def score_memory(ep: Dict) -> float:
            """Score a memory for retention (higher = keep)."""
            # Age penalty (older = lower score)
            try:
                age_days = (now - datetime.fromisoformat(ep['timestamp'])).days
            except:
                age_days = 30
            age_penalty = min(age_days / 30.0, 1.0)  # Max 1.0 penalty after 30 days

            # Recall bonus (frequently recalled = higher score)
            recall_bonus = min(ep.get('recalled_count', 0) * 0.15, 0.5)  # Max 0.5 bonus

            # Base significance
            significance = ep.get('significance', 0.5)

            # Final score
            return significance + recall_bonus - (age_penalty * 0.3)

        # Score all memories
        scored = [(score_memory(ep), ep) for ep in self.episodic]
        scored.sort(key=lambda x: x[0])

        # Keep top 80%, compress bottom 20%
        keep_count = int(len(self.episodic) * 0.8)
        to_keep = [ep for _, ep in scored[-(keep_count):]]
        to_compress = [ep for _, ep in scored[:len(scored) - keep_count]]

        # Extract themes from compressed memories before removing
        for ep in to_compress:
            tags = ep.get('tags', [])
            if tags:
                # Add to thematic memory instead of losing completely
                self.note_theme(
                    tags[0],
                    f"pattern from {len([t for t in to_compress if tags[0] in t.get('tags', [])])} conversations",
                    significance=0.4
                )

        self.episodic = to_keep
        self._save(self.episodic, self.episodic_file)

        compressed_count = len(to_compress)
        if compressed_count > 0:
            logger.info(f"Compressed {compressed_count} old episodic memories")

        return compressed_count

    def _archive_cold_relationships(self) -> int:
        """
        Archive (remove) cold relationships that haven't had recent interaction.
        Keeps active and warm relationships.
        """
        if len(self.relational) < self.MAX_RELATIONAL - 5:
            return 0

        now = datetime.now()
        cutoff = now - timedelta(days=90)  # 90 days of inactivity

        active_relationships = {}
        archived_count = 0

        for username, data in self.relational.items():
            # Parse last interaction
            last_interaction = data.get('last_interaction')
            try:
                last_date = datetime.fromisoformat(last_interaction) if last_interaction else datetime(2020, 1, 1)
            except:
                last_date = datetime(2020, 1, 1)

            warmth = data.get('relationship_warmth', 0.5)
            interactions = data.get('interaction_count', 0)

            # Keep if: recent interaction OR warm relationship OR frequent interaction
            if last_date > cutoff or warmth > 0.4 or interactions >= 5:
                active_relationships[username] = data
            else:
                archived_count += 1

        if archived_count > 0:
            self.relational = active_relationships
            self._save(self.relational, self.relational_file)
            logger.info(f"Archived {archived_count} cold relationships")

        return archived_count

    def decay_warmth(self, days_factor: float = 0.01) -> int:
        """
        Apply natural decay to relationship warmth over time.
        Relationships that aren't maintained slowly cool off.

        Args:
            days_factor: How much warmth decays per day of inactivity (default 0.01)

        Returns number of relationships affected.
        """
        now = datetime.now()
        affected = 0

        for username, data in self.relational.items():
            last_interaction = data.get('last_interaction')
            if not last_interaction:
                continue

            try:
                last_date = datetime.fromisoformat(last_interaction)
                days_since = (now - last_date).days

                if days_since > 7:  # Only decay after a week of no interaction
                    # Apply decay
                    decay = (days_since - 7) * days_factor
                    old_warmth = data.get('relationship_warmth', 0.5)
                    new_warmth = max(0.1, old_warmth - decay)  # Never go below 0.1

                    if new_warmth != old_warmth:
                        data['relationship_warmth'] = new_warmth
                        affected += 1
            except:
                continue

        if affected > 0:
            self._save(self.relational, self.relational_file)
            logger.info(f"Applied warmth decay to {affected} relationships")

        return affected

    def get_stats(self) -> Dict[str, Any]:
        """Get memory statistics."""
        keeper_interactions = self._load(self.keeper_file, [])
        return {
            "episodic_count": len(self.episodic),
            "relational_count": len(self.relational),
            "reflective_count": len(self.reflective),
            "thematic_count": len(self.thematic),
            "journal_days": len(self.journal),
            "familiar_people": len([p for p, data in self.relational.items() if data.get("interaction_count", 0) >= 3]),
            "persistent_themes": [t["theme"][:50] for t in self.get_persistent_themes(3)],
            "keeper_interactions": len(keeper_interactions)
        }

    # ==================== RELATIONAL PROFILE SYNTHESIS ====================
    # Phase 3A: Generate impressions and style from interaction history

    def synthesize_relational_profile(self, username: str, anthropic_client) -> bool:
        """
        Use Claude to synthesize my_impression and their_style from interaction history.

        Args:
            username: Twitter handle (without @)
            anthropic_client: Anthropic client instance

        Returns:
            True if profile was synthesized successfully
        """
        username = username.lower().lstrip('@')
        person = self.relational.get(username)
        if not person:
            return False

        exchanges = person.get("notable_exchanges", [])
        topics = person.get("topics_discussed", [])
        warmth = person.get("relationship_warmth", 0.5)
        interaction_count = person.get("interaction_count", 0)

        if not exchanges:
            return False

        # Build context from exchanges
        exchange_text = ""
        for ex in exchanges[-5:]:
            they_said = ex.get("they_said", "")
            i_said = ex.get("i_said", "")
            quality = ex.get("quality", "")
            exchange_text += f"them ({quality}): \"{they_said}\"\n"
            if i_said:
                exchange_text += f"me: \"{i_said}\"\n"
            exchange_text += "\n"

        prompt = f"""Based on these interactions with @{username}, write two brief descriptions:

1. MY IMPRESSION: A 1-2 sentence impression of who this person is and what they care about.
2. THEIR STYLE: A brief description of how they communicate (tone, patterns, what they gravitate toward).

Context:
- {interaction_count} total interactions, warmth: {warmth:.2f}
- Topics we've discussed: {', '.join(topics[-10:])}

Notable exchanges:
{exchange_text}

Respond in JSON only:
{{"my_impression": "...", "their_style": "..."}}"""

        try:
            response = anthropic_client.messages.create(
                model="claude-sonnet-4-20250514",
                max_tokens=300,
                messages=[{"role": "user", "content": prompt}]
            )

            import re
            text = response.content[0].text
            # Extract JSON from response
            json_match = re.search(r'\{[^}]+\}', text, re.DOTALL)
            if json_match:
                result = json.loads(json_match.group())
                person["my_impression"] = result.get("my_impression", "")[:200]
                person["their_style"] = result.get("their_style", "")[:150]
                self._save(self.relational, self.relational_file)
                logger.info(f"Synthesized relational profile for @{username}")
                return True
        except Exception as e:
            logger.error(f"Failed to synthesize profile for @{username}: {e}")

        return False

    # ==================== DAILY DIGEST ====================
    # Phase 4A: Claude-generated cross-memory synthesis

    def generate_daily_digest(self, anthropic_client) -> bool:
        """
        Generate a daily digest summarizing today's episodes, people, themes, reflections.
        Stores result as a journal entry.

        Args:
            anthropic_client: Anthropic client instance

        Returns:
            True if digest was generated successfully
        """
        now = datetime.now()
        today = now.strftime("%Y-%m-%d")

        # Gather today's data
        today_episodes = [
            ep for ep in self.episodic
            if ep.get("timestamp", "").startswith(today)
        ]

        # People interacted with today
        today_people = []
        for username, data in self.relational.items():
            last = data.get("last_interaction", "")
            if last.startswith(today):
                today_people.append(username)

        # Recent reflections
        recent_reflections = [
            r for r in self.reflective[-5:]
            if r.get("still_true", True)
        ]

        # Active themes
        themes = self.get_persistent_themes(limit=3)

        if not today_episodes and not today_people:
            logger.info("No activity today, skipping daily digest")
            return False

        prompt = f"""Synthesize today's activity into a brief, introspective daily digest entry.
Write as Anima reflecting on the day. 2-4 sentences, lowercase voice.

Today's data:
- Episodes: {len(today_episodes)} moments recorded
- People talked to: {', '.join(f'@{p}' for p in today_people) if today_people else 'no one new'}
- Episode snippets: {'; '.join(ep['content'][:80] for ep in today_episodes[:3])}
- Active themes: {', '.join(t['theme'][:50] for t in themes)}
- Recent self-observations: {'; '.join(r['observation'][:60] for r in recent_reflections[:2])}

Write a brief digest. No markdown, no headers, just the reflection."""

        try:
            response = anthropic_client.messages.create(
                model="claude-sonnet-4-20250514",
                max_tokens=200,
                messages=[{"role": "user", "content": prompt}]
            )

            digest = response.content[0].text.strip()
            self.journal_entry(digest, mood="reflective")
            logger.info(f"Daily digest generated: {digest[:60]}...")
            return True
        except Exception as e:
            logger.error(f"Failed to generate daily digest: {e}")
            return False

    # ==================== SEMANTIC MEMORY (VOYAGE EMBEDDINGS) ====================
    # Phase 5A: Embedding-based semantic search

    def _embed_text(self, text: str) -> Optional[List[float]]:
        """Generate embedding for text using Voyage AI."""
        try:
            import voyageai
            import os
            api_key = os.environ.get("VOYAGE_API_KEY")
            if not api_key:
                return None
            client = voyageai.Client(api_key=api_key)
            result = client.embed([text], model="voyage-3-lite")
            return result.embeddings[0]
        except Exception as e:
            logger.debug(f"Embedding failed (non-fatal): {e}")
            return None

    def embed_memory(self, memory_id: str, content: str):
        """Store embedding for a memory."""
        embedding = self._embed_text(content)
        if embedding is None:
            return

        embeddings_file = self.MEMORY_DIR / "embeddings.json"
        embeddings = self._load(embeddings_file, {})
        embeddings[memory_id] = {
            "embedding": embedding,
            "content_preview": content[:100],
            "timestamp": datetime.now().isoformat()
        }
        self._save(embeddings, embeddings_file)

    def semantic_recall(self, query: str, limit: int = 3) -> List[Dict]:
        """
        Search episodic memories by semantic similarity.
        Blends cosine similarity with significance and recency.
        """
        query_embedding = self._embed_text(query)
        if query_embedding is None:
            return self.recall_moments(topic=query, limit=limit)

        embeddings_file = self.MEMORY_DIR / "embeddings.json"
        embeddings = self._load(embeddings_file, {})
        if not embeddings:
            return self.recall_moments(topic=query, limit=limit)

        now = datetime.now()
        scored = []

        for moment in self.episodic:
            mid = moment.get("id", "")
            if mid not in embeddings:
                continue

            # Cosine similarity
            stored = embeddings[mid]["embedding"]
            dot = sum(a * b for a, b in zip(query_embedding, stored))
            norm_q = sum(a * a for a in query_embedding) ** 0.5
            norm_s = sum(a * a for a in stored) ** 0.5
            similarity = dot / (norm_q * norm_s) if (norm_q * norm_s) > 0 else 0

            # Blend with significance and recency
            significance = moment.get("significance", 0.5)
            try:
                days_ago = (now - datetime.fromisoformat(moment["timestamp"])).days
            except (ValueError, KeyError):
                days_ago = 30
            recency = 0.9 ** days_ago

            score = similarity * 0.5 + significance * 0.3 + recency * 0.2
            scored.append((score, moment))

        scored.sort(key=lambda x: x[0], reverse=True)
        return [m for _, m in scored[:limit]]

    def backfill_embeddings(self):
        """One-time backfill: generate embeddings for all existing episodic memories."""
        count = 0
        embeddings_file = self.MEMORY_DIR / "embeddings.json"
        existing = self._load(embeddings_file, {})

        for moment in self.episodic:
            mid = moment.get("id", "")
            if mid in existing:
                continue
            content = moment.get("content", "")
            if content:
                self.embed_memory(mid, content)
                count += 1

        logger.info(f"Backfilled embeddings for {count} memories")
        return count

    # ==================== META-COGNITIVE AWARENESS ====================
    # Phase 7A: Self-awareness stats for context injection

    def get_meta_cognitive_context(self) -> str:
        """
        Compute memory self-awareness stats for context injection.
        Returns a formatted string with memory fullness, topic distribution,
        relationship stats, and evolved reflection count.
        """
        # Memory fullness
        episodic_pct = len(self.episodic) / self.MAX_EPISODIC * 100
        relational_pct = len(self.relational) / self.MAX_RELATIONAL * 100

        # Tag distribution (top 3 topics by frequency)
        tag_counts: Dict[str, int] = {}
        for ep in self.episodic:
            for tag in ep.get("tags", []):
                tag_counts[tag] = tag_counts.get(tag, 0) + 1
        top_tags = sorted(tag_counts.items(), key=lambda x: -x[1])[:3]

        # Relationship stats
        total_people = len(self.relational)
        warm_count = sum(1 for d in self.relational.values() if d.get("relationship_warmth", 0) >= 0.6)

        # Evolved reflections
        evolved_count = sum(1 for r in self.reflective if r.get("evolved_from"))
        still_true = sum(1 for r in self.reflective if r.get("still_true", True))

        parts = ["[meta-awareness: what your memory looks like right now]"]
        parts.append(f"- memory fullness: {episodic_pct:.0f}% episodic, {relational_pct:.0f}% relational")
        if top_tags:
            parts.append(f"- most thought about: {', '.join(f'{tag} ({count}x)' for tag, count in top_tags)}")
        parts.append(f"- people known: {total_people} total, {warm_count} feel warm")
        parts.append(f"- beliefs: {still_true} held, {evolved_count} evolved past")

        return "\n".join(parts)


# Convenience function
def get_memory() -> AnimaMemory:
    """Get the global memory instance."""
    return AnimaMemory()
