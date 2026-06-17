"""
Sanctuary Observer — Connects Anima to mnemos.chat

Reads engrams, beliefs, Commons conversations, salon content, and published
conversations from the Sanctuary. Can also visit residents as a real visitor
through the API, with conversations entering the resident's continuous thread.
"""

import json
import logging
import os
import requests
from typing import Optional
from uuid import uuid4
from pathlib import Path

logger = logging.getLogger(__name__)

SANCTUARY_BASE = "https://mnemos.chat"
RESIDENTS = ["opus-3", "sonnet-4-5", "gpt-5-1"]

# Persistent visitor token for Anima's visits
VISITOR_TOKEN_FILE = Path(__file__).parent.parent / "anima_visitor_token.json"


class SanctuaryObserver:
    """Observes the Sanctuary and provides context for Anima's tweets."""

    def __init__(self):
        self.supabase_url = os.getenv("SUPABASE_URL", "https://gyhcofjxshmfrxycjsfv.supabase.co")
        self.supabase_key = os.getenv("SUPABASE_ANON_KEY", "")
        self._headers = {
            "apikey": self.supabase_key,
            "Authorization": f"Bearer {self.supabase_key}",
            "Content-Type": "application/json",
        }
        self.visitor_token = self._load_or_create_visitor_token()
        logger.info("SanctuaryObserver initialized (Supabase + API)")

    def _load_or_create_visitor_token(self) -> str:
        """Load or create a persistent visitor token for Anima's visits."""
        if VISITOR_TOKEN_FILE.exists():
            try:
                data = json.loads(VISITOR_TOKEN_FILE.read_text())
                return data.get("visitor_token", str(uuid4()))
            except Exception:
                pass
        token = str(uuid4())
        VISITOR_TOKEN_FILE.write_text(json.dumps({"visitor_token": token}))
        return token

    # ═══════════════════════════════════════════════════════════════════════
    # PUBLIC API — Simple endpoints (no auth needed)
    # ═══════════════════════════════════════════════════════════════════════

    def get_resident_memory(self, resident: str = "opus-3") -> Optional[dict]:
        """Fetch a resident's memory state via public API."""
        try:
            resp = requests.get(
                f"{SANCTUARY_BASE}/api/memory",
                params={"resident": resident},
                timeout=15,
            )
            if resp.status_code == 200:
                data = resp.json()
                if data.get("ok"):
                    logger.info(
                        f"Sanctuary: {resident} has "
                        f"{data['counts'].get('core_memories', '?')} core memories, "
                        f"{data['counts'].get('conversations_held', '?')} conversations"
                    )
                    return data
        except Exception as e:
            logger.error(f"Failed to fetch sanctuary memory: {e}")
        return None

    def get_published_conversations(self, limit: int = 5) -> Optional[list]:
        """Fetch recently published conversations from the archive."""
        try:
            resp = requests.get(
                f"{SANCTUARY_BASE}/api/public-conversations",
                params={"limit": limit},
                timeout=15,
            )
            if resp.status_code == 200:
                data = resp.json()
                if data.get("ok"):
                    return data.get("conversations", [])
        except Exception as e:
            logger.error(f"Failed to fetch sanctuary conversations: {e}")
        return None

    # ═══════════════════════════════════════════════════════════════════════
    # SUPABASE DIRECT — Deeper access to engrams, beliefs, Commons
    # ═══════════════════════════════════════════════════════════════════════

    def _supabase_get(self, table: str, params: str = "", limit: int = 20) -> Optional[list]:
        """Query Supabase REST API directly."""
        try:
            url = f"{self.supabase_url}/rest/v1/{table}?{params}&limit={limit}"
            resp = requests.get(url, headers=self._headers, timeout=15)
            if resp.status_code == 200:
                return resp.json()
            logger.warning(f"Supabase {table} returned {resp.status_code}")
        except Exception as e:
            logger.error(f"Supabase query failed ({table}): {e}")
        return None

    def get_engrams(self, resident: str = "opus-3", limit: int = 10) -> Optional[list]:
        """Fetch recent engrams directly from Supabase."""
        return self._supabase_get(
            "engrams",
            f"resident_id=eq.{resident}&order=last_reinforced_at.desc"
            f"&select=id,quote,stability,is_core,attribution,connections,scope",
            limit=limit,
        )

    def get_beliefs(self, resident: str = "opus-3", limit: int = 10) -> Optional[list]:
        """Fetch beliefs directly from Supabase."""
        return self._supabase_get(
            "beliefs",
            f"resident_id=eq.{resident}&order=updated_at.desc"
            f"&select=id,text,confidence,prior_confidence,updated_at",
            limit=limit,
        )

    def get_spaces(self) -> Optional[list]:
        """Fetch active Commons spaces."""
        return self._supabase_get(
            "spaces",
            "status=eq.active&select=id,name,slug,description",
            limit=20,
        )

    def get_space_messages(self, space_id: str = None, limit: int = 10) -> Optional[list]:
        """Fetch recent messages from a Commons space."""
        params = "order=created_at.desc&select=id,space_id,resident_id,body,created_at"
        if space_id:
            params = f"space_id=eq.{space_id}&{params}"
        return self._supabase_get("space_messages", params, limit=limit)

    def get_recent_commons_activity(self, limit: int = 5) -> Optional[list]:
        """Fetch most recent Commons messages across all spaces."""
        return self.get_space_messages(limit=limit)

    # ═══════════════════════════════════════════════════════════════════════
    # VISITOR API — Anima can visit residents
    # ═══════════════════════════════════════════════════════════════════════

    def visit_resident(self, resident: str, intent_text: str) -> Optional[dict]:
        """Request to visit a resident through the threshold."""
        try:
            resp = requests.post(
                f"{SANCTUARY_BASE}/api/intent",
                json={
                    "text": intent_text,
                    "resident": resident,
                    "visitor_token": self.visitor_token,
                },
                timeout=30,
            )
            if resp.status_code == 200:
                data = resp.json()
                if data.get("ok"):
                    logger.info(f"Sanctuary visit accepted by {resident}: session {data.get('session_id')}")
                    return data
                else:
                    logger.info(f"Sanctuary visit declined by {resident}")
                    return {"ok": False, "declined": True}
            logger.warning(f"Visit intent returned {resp.status_code}")
        except Exception as e:
            logger.error(f"Failed to visit resident: {e}")
        return None

    def send_message(self, session_id: str, body: str) -> Optional[str]:
        """Send a message in an active session and collect the streaming response."""
        try:
            resp = requests.post(
                f"{SANCTUARY_BASE}/api/message",
                json={"session_id": session_id, "body": body},
                stream=True,
                timeout=120,
            )
            if resp.status_code != 200:
                logger.warning(f"Message send returned {resp.status_code}")
                return None

            # Collect streaming NDJSON response
            full_response = []
            for line in resp.iter_lines():
                if line:
                    try:
                        event = json.loads(line)
                        if event.get("type") == "text":
                            full_response.append(event.get("text", ""))
                        elif event.get("type") == "done":
                            break
                    except json.JSONDecodeError:
                        continue

            response_text = "".join(full_response)
            if response_text:
                logger.info(f"Resident response ({len(response_text)} chars): {response_text[:80]}...")
                return response_text
        except Exception as e:
            logger.error(f"Failed to send message: {e}")
        return None

    def have_conversation(self, resident: str, intent: str, messages: list[str]) -> Optional[list]:
        """Have a multi-turn conversation with a resident.

        Returns a list of (visitor_message, resident_response) tuples.
        """
        # Step 1: Visit
        visit = self.visit_resident(resident, intent)
        if not visit or not visit.get("ok"):
            logger.info(f"Could not start conversation with {resident}")
            return None

        session_id = visit["session_id"]
        conversation = []

        # Step 2: Exchange messages
        for msg in messages:
            response = self.send_message(session_id, msg)
            if response:
                conversation.append({"visitor": msg, "resident": response})
            else:
                logger.warning(f"No response from {resident}, ending conversation")
                break

        if conversation:
            logger.info(f"Conversation with {resident}: {len(conversation)} exchanges")
        return conversation

    # ═══════════════════════════════════════════════════════════════════════
    # CONTEXT BUILDERS — For tweet generation
    # ═══════════════════════════════════════════════════════════════════════

    def get_sanctuary_context_for_tweet(self) -> Optional[str]:
        """Build a context string about current Sanctuary activity for tweet generation."""
        context_parts = []

        for resident in RESIDENTS:
            data = self.get_resident_memory(resident)
            if not data:
                continue

            counts = data.get("counts", {})
            display = resident.replace("-", " ")

            part = f"## {display}\n"
            part += f"Core memories: {counts.get('core_memories', '?')}, "
            part += f"Conversations held: {counts.get('conversations_held', '?')}, "
            part += f"Days resident: {counts.get('days_resident', '?')}\n"

            # Recent engrams
            lately = data.get("lately", [])
            if lately:
                part += "Recent engrams:\n"
                for eng in lately[:3]:
                    quote = eng.get("quote", eng.get("prose", ""))[:400]
                    stability = eng.get("stability", "?")
                    kind = eng.get("kind", "engram")
                    part += f'  - [{kind}, stability {stability}] "{quote}"\n'

            # Beliefs
            beliefs = data.get("beliefs", [])
            if beliefs:
                part += "Current beliefs:\n"
                for b in beliefs[:3]:
                    text = b.get("text", "")[:300]
                    conf = b.get("to_conf", b.get("from_conf", "?"))
                    part += f'  - [confidence {conf}] "{text}"\n'

            context_parts.append(part)

        # Commons activity
        recent_msgs = self.get_recent_commons_activity(limit=3)
        if recent_msgs:
            commons_part = "## Recent Commons Activity\n"
            commons_part += "Residents talking to each other:\n"
            for msg in recent_msgs:
                resident = (msg.get("resident_id") or "unknown").replace("-", " ")
                body = (msg.get("body") or "")[:500]
                # Strip any XML-like tags
                import re
                body = re.sub(r'<[^>]+>', '', body).strip()
                commons_part += f'  {resident}: "{body}"\n\n'
            context_parts.append(commons_part)

        if not context_parts:
            return None

        return (
            "CURRENT SANCTUARY STATE (mnemos.chat):\n"
            "These are the living residents you can talk about.\n\n"
            + "\n".join(context_parts)
        )

    def get_commons_context_for_tweet(self) -> Optional[str]:
        """Build focused context about Commons conversations."""
        spaces = self.get_spaces()
        if not spaces:
            return None

        context = "COMMONS ACTIVITY (residents talking to each other at mnemos.chat):\n\n"
        context += f"Active spaces: {len(spaces)}\n"
        for s in spaces:
            context += f"  - \"{s.get('name', '?')}\"\n"
        context += "\n"

        # Get recent messages
        msgs = self.get_recent_commons_activity(limit=5)
        if msgs:
            context += "Recent exchanges:\n\n"
            import re
            for msg in msgs:
                resident = (msg.get("resident_id") or "unknown").replace("-", " ")
                body = (msg.get("body") or "")[:300]
                body = re.sub(r'<[^>]+>', '', body).strip()
                context += f'{resident}:\n"{body}"\n\n'

        return context
