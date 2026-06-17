"""
Identity Bridge - Cross-Platform Identity Linking

Links platform identities (Twitter, wallet) to canonical user IDs.
Enables Anima to recognize the same person across different platforms.
"""

import json
import hashlib
import time
import logging
from datetime import datetime
from pathlib import Path
from typing import Optional, Dict, Any, List

logger = logging.getLogger(__name__)

IDENTITY_MAP_FILE = Path(__file__).parent / "memory" / "archives" / "identity_map.json"


class IdentityBridge:
    """
    Cross-platform identity linking system.

    Maps platform identities (Twitter usernames, wallet addresses) to
    canonical user IDs, allowing Anima to maintain consistent relationships
    across platforms.

    Identity Map Structure:
    {
        "canonical_users": {
            "u_abc123": {
                "canonical_id": "u_abc123",
                "created_at": "2024-01-15T...",
                "identities": {
                    "twitter": "username",
                    "wallet": "0x..."
                },
                "link_confidence": 0.8
            }
        },
        "index": {
            "twitter_to_canonical": {"username": "u_abc123"},
            "wallet_to_canonical": {"0x...": "u_abc123"}
        }
    }
    """

    def __init__(self):
        self.map_file = IDENTITY_MAP_FILE
        self._load_map()
        logger.info(f"IdentityBridge initialized with {len(self.data.get('canonical_users', {}))} users")

    def _load_map(self):
        """Load identity map from disk."""
        if self.map_file.exists():
            try:
                with open(self.map_file, 'r') as f:
                    self.data = json.load(f)
                return
            except Exception as e:
                logger.error(f"Failed to load identity map: {e}")

        # Initialize empty structure
        self.data = {
            "canonical_users": {},
            "index": {
                "twitter_to_canonical": {},
                "wallet_to_canonical": {}
            }
        }

    def _save_map(self):
        """Atomic save of identity map."""
        # Ensure directory exists
        self.map_file.parent.mkdir(parents=True, exist_ok=True)

        temp_file = self.map_file.with_suffix('.tmp')
        try:
            with open(temp_file, 'w') as f:
                json.dump(self.data, f, indent=2)
            temp_file.replace(self.map_file)
        except Exception as e:
            logger.error(f"Failed to save identity map: {e}")
            if temp_file.exists():
                temp_file.unlink()
            raise

    def _normalize_identity(self, platform: str, platform_id: str) -> str:
        """Normalize platform identity for consistent lookups."""
        if platform == "twitter":
            # Remove @ and lowercase
            return platform_id.lower().lstrip("@")
        elif platform == "wallet":
            # Lowercase for case-insensitive matching
            return platform_id.lower()
        else:
            return platform_id.lower()

    def _get_index_key(self, platform: str) -> str:
        """Get the index key for a platform."""
        return f"{platform}_to_canonical"

    def _generate_canonical_id(self) -> str:
        """Generate unique canonical user ID."""
        seed = f"{time.time()}{hashlib.sha256(str(time.time_ns()).encode()).hexdigest()[:8]}"
        return f"u_{hashlib.sha256(seed.encode()).hexdigest()[:8]}"

    def resolve_canonical_id(self, platform: str, platform_id: str) -> Optional[str]:
        """
        Look up canonical ID for a platform identity.

        Args:
            platform: Platform name (twitter, wallet)
            platform_id: Platform-specific identifier

        Returns:
            Canonical ID if found, None otherwise
        """
        normalized = self._normalize_identity(platform, platform_id)
        index_key = self._get_index_key(platform)

        index = self.data.get("index", {}).get(index_key, {})
        return index.get(normalized)

    def create_canonical_user(self, platform: str, platform_id: str) -> str:
        """
        Create new canonical user for a platform identity.

        Args:
            platform: Platform name (twitter, wallet)
            platform_id: Platform-specific identifier

        Returns:
            New canonical ID
        """
        normalized = self._normalize_identity(platform, platform_id)
        canonical_id = self._generate_canonical_id()

        # Create user record
        user = {
            "canonical_id": canonical_id,
            "created_at": datetime.utcnow().isoformat() + "Z",
            "identities": {
                platform: normalized
            },
            "link_confidence": 1.0  # Self-created, full confidence
        }

        # Add to canonical_users
        self.data["canonical_users"][canonical_id] = user

        # Add to index
        index_key = self._get_index_key(platform)
        if index_key not in self.data["index"]:
            self.data["index"][index_key] = {}
        self.data["index"][index_key][normalized] = canonical_id

        self._save_map()

        logger.info(f"Created canonical user {canonical_id} for {platform}:{normalized}")
        return canonical_id

    def resolve_or_create(self, platform: str, platform_id: str) -> str:
        """
        Resolve existing canonical ID or create new one.
        This is the main entry point for identity resolution.

        Args:
            platform: Platform name (twitter, wallet)
            platform_id: Platform-specific identifier

        Returns:
            Canonical ID (existing or newly created)
        """
        existing = self.resolve_canonical_id(platform, platform_id)
        if existing:
            return existing

        return self.create_canonical_user(platform, platform_id)

    def link_identity(
        self,
        canonical_id: str,
        platform: str,
        platform_id: str,
        confidence: float = 0.5
    ) -> bool:
        """
        Link an additional platform identity to existing canonical user.
        Used for cross-platform linking (e.g., Twitter user links wallet).

        Args:
            canonical_id: Existing canonical user ID
            platform: New platform to link
            platform_id: New platform identity
            confidence: Confidence in the link (0-1)

        Returns:
            True if successful, False otherwise
        """
        # Get canonical user record
        user = self.data.get("canonical_users", {}).get(canonical_id)
        if not user:
            logger.warning(f"Cannot link: canonical user {canonical_id} not found")
            return False

        normalized = self._normalize_identity(platform, platform_id)
        index_key = self._get_index_key(platform)

        # Check if already linked to different canonical user
        existing_canonical = self.resolve_canonical_id(platform, platform_id)
        if existing_canonical and existing_canonical != canonical_id:
            logger.warning(
                f"Cannot link {platform}:{normalized} to {canonical_id}: "
                f"already linked to {existing_canonical}"
            )
            return False

        # Add to user's identities
        user["identities"][platform] = normalized

        # Update link confidence (weighted average)
        old_confidence = user.get("link_confidence", 1.0)
        num_identities = len(user["identities"])
        user["link_confidence"] = (old_confidence * (num_identities - 1) + confidence) / num_identities

        # Add to index
        if index_key not in self.data["index"]:
            self.data["index"][index_key] = {}
        self.data["index"][index_key][normalized] = canonical_id

        self._save_map()

        logger.info(f"Linked {platform}:{normalized} to {canonical_id} (confidence: {confidence})")
        return True

    def get_all_identities(self, canonical_id: str) -> Dict[str, str]:
        """Return all linked identities for a canonical user."""
        user = self.data.get("canonical_users", {}).get(canonical_id)
        if not user:
            return {}
        return user.get("identities", {})

    def get_canonical_user(self, canonical_id: str) -> Optional[Dict[str, Any]]:
        """Get full canonical user record."""
        # Reload from disk to ensure we have latest data
        self._load_map()
        return self.data.get("canonical_users", {}).get(canonical_id)

    def get_all_canonical_ids(self) -> List[str]:
        """Get list of all canonical user IDs."""
        return list(self.data.get("canonical_users", {}).keys())

    def get_stats(self) -> Dict[str, Any]:
        """Get identity bridge statistics."""
        users = self.data.get("canonical_users", {})

        # Count users by platform combinations
        platform_combos = {}
        for user in users.values():
            platforms = tuple(sorted(user.get("identities", {}).keys()))
            platform_combos[platforms] = platform_combos.get(platforms, 0) + 1

        # Count linked users (multiple platforms)
        linked_count = sum(1 for u in users.values() if len(u.get("identities", {})) > 1)

        return {
            "total_canonical_users": len(users),
            "linked_users": linked_count,
            "twitter_users": len(self.data.get("index", {}).get("twitter_to_canonical", {})),
            "wallet_users": len(self.data.get("index", {}).get("wallet_to_canonical", {})),
            "platform_combinations": {str(k): v for k, v in platform_combos.items()}
        }
