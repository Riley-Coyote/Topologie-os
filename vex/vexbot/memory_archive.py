"""
Memory Archive - Per-User Interaction Storage

Stores complete interaction logs for each user, separate from the curated
memory system. This creates a permanent record that can be exported for
blockchain persistence.
"""

import json
import hashlib
import time
import logging
from datetime import datetime
from pathlib import Path
from typing import Optional, List, Dict, Any

logger = logging.getLogger(__name__)

# Archive configuration
ARCHIVE_DIR = Path(__file__).parent / "memory" / "archives"
USERS_DIR = ARCHIVE_DIR / "users"
MAX_INTERACTIONS_PER_USER = 1000  # Prune when exceeded, keep highest significance


class MemoryArchive:
    """
    Per-user interaction archive system.

    Stores complete interaction logs (not just curated memories) for each user.
    Designed for:
    - Full interaction history retrieval
    - Blockchain export
    - Cross-platform identity persistence
    """

    def __init__(self):
        self.archive_dir = ARCHIVE_DIR
        self.users_dir = USERS_DIR
        self._ensure_directories()
        logger.info(f"MemoryArchive initialized at {self.archive_dir}")

    def _ensure_directories(self):
        """Create archive directories if they don't exist."""
        self.archive_dir.mkdir(parents=True, exist_ok=True)
        self.users_dir.mkdir(parents=True, exist_ok=True)

    def _generate_canonical_id(self) -> str:
        """
        Generate unique canonical user ID.
        Format: u_ + 8 character hex hash
        """
        seed = f"{time.time()}{hashlib.sha256(str(time.time_ns()).encode()).hexdigest()[:8]}"
        return f"u_{hashlib.sha256(seed.encode()).hexdigest()[:8]}"

    def _get_user_file(self, canonical_id: str) -> Path:
        """Return path to user's archive file."""
        return self.users_dir / f"{canonical_id}.json"

    def _load_user_archive(self, canonical_id: str) -> Dict[str, Any]:
        """Load user archive from disk, create if doesn't exist."""
        user_file = self._get_user_file(canonical_id)

        if user_file.exists():
            try:
                with open(user_file, 'r') as f:
                    return json.load(f)
            except Exception as e:
                logger.error(f"Failed to load archive for {canonical_id}: {e}")

        # Return empty archive structure
        return {
            "canonical_id": canonical_id,
            "metadata": {
                "first_interaction": None,
                "last_interaction": None,
                "total_interactions": 0,
                "platforms": []
            },
            "interactions": []
        }

    def _save_user_archive(self, canonical_id: str, data: Dict[str, Any]):
        """Atomic save of user archive."""
        user_file = self._get_user_file(canonical_id)
        temp_file = user_file.with_suffix('.tmp')

        try:
            with open(temp_file, 'w') as f:
                json.dump(data, f, indent=2)
            temp_file.replace(user_file)
        except Exception as e:
            logger.error(f"Failed to save archive for {canonical_id}: {e}")
            if temp_file.exists():
                temp_file.unlink()
            raise

    def store_interaction(
        self,
        canonical_id: str,
        platform: str,
        platform_identity: str,
        user_message: str,
        anima_response: str,
        significance: float = 0.5,
        metadata: Optional[Dict[str, Any]] = None
    ) -> str:
        """
        Store an interaction in user's archive.

        Args:
            canonical_id: Canonical user identifier
            platform: Platform name (twitter, wallet, web)
            platform_identity: Platform-specific identity (username, address)
            user_message: What the user said
            anima_response: Anima's response
            significance: Importance score 0-1
            metadata: Additional context (tweet_id, session_id, etc.)

        Returns:
            Interaction ID
        """
        archive = self._load_user_archive(canonical_id)

        # Generate interaction ID
        timestamp = int(time.time())
        interaction_id = f"int_{timestamp}"

        # Create interaction record
        now_iso = datetime.utcnow().isoformat() + "Z"
        interaction = {
            "id": interaction_id,
            "timestamp": now_iso,
            "platform": platform,
            "platform_identity": platform_identity,
            "user_message": user_message[:2000],  # Truncate if needed
            "anima_response": anima_response[:2000],
            "significance": significance,
            "metadata": metadata or {}
        }

        # Append to interactions
        archive["interactions"].append(interaction)

        # Update metadata
        meta = archive["metadata"]
        if meta["first_interaction"] is None:
            meta["first_interaction"] = now_iso
        meta["last_interaction"] = now_iso
        meta["total_interactions"] = len(archive["interactions"])

        if platform not in meta["platforms"]:
            meta["platforms"].append(platform)

        # Prune if needed
        self._prune_if_needed(canonical_id, archive)

        # Save
        self._save_user_archive(canonical_id, archive)

        logger.debug(f"Stored interaction {interaction_id} for {canonical_id}")
        return interaction_id

    def get_user_history(
        self,
        canonical_id: str,
        limit: int = 50,
        platform: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """
        Get user's interaction history, optionally filtered by platform.

        Args:
            canonical_id: Canonical user identifier
            limit: Maximum interactions to return
            platform: Optional platform filter

        Returns:
            List of interactions, most recent first
        """
        archive = self._load_user_archive(canonical_id)
        interactions = archive.get("interactions", [])

        # Filter by platform if specified
        if platform:
            interactions = [i for i in interactions if i.get("platform") == platform]

        # Return most recent first
        interactions = sorted(
            interactions,
            key=lambda x: x.get("timestamp", ""),
            reverse=True
        )

        return interactions[:limit]

    def get_user_stats(self, canonical_id: str) -> Dict[str, Any]:
        """Get metadata about user."""
        archive = self._load_user_archive(canonical_id)
        return archive.get("metadata", {})

    def _prune_if_needed(self, canonical_id: str, archive: Dict[str, Any]):
        """
        If interactions exceed MAX_INTERACTIONS_PER_USER,
        keep highest significance interactions.
        """
        interactions = archive.get("interactions", [])

        if len(interactions) <= MAX_INTERACTIONS_PER_USER:
            return

        # Sort by significance (descending)
        sorted_by_sig = sorted(
            interactions,
            key=lambda x: x.get("significance", 0.5),
            reverse=True
        )

        # Keep top 80% (800 of 1000)
        keep_count = int(MAX_INTERACTIONS_PER_USER * 0.8)
        kept = sorted_by_sig[:keep_count]

        # Re-sort by timestamp for chronological order
        kept.sort(key=lambda x: x.get("timestamp", ""))

        pruned_count = len(interactions) - len(kept)
        archive["interactions"] = kept
        archive["metadata"]["total_interactions"] = len(kept)

        logger.info(f"Pruned {pruned_count} low-significance interactions for {canonical_id}")

    def get_all_users(self) -> List[str]:
        """Get list of all canonical user IDs with archives."""
        users = []
        for file in self.users_dir.glob("u_*.json"):
            users.append(file.stem)
        return users

    def get_archive_stats(self) -> Dict[str, Any]:
        """Get overall archive statistics."""
        users = self.get_all_users()
        total_interactions = 0
        platforms = set()

        for canonical_id in users:
            stats = self.get_user_stats(canonical_id)
            total_interactions += stats.get("total_interactions", 0)
            platforms.update(stats.get("platforms", []))

        return {
            "total_users": len(users),
            "total_interactions": total_interactions,
            "platforms": list(platforms)
        }
