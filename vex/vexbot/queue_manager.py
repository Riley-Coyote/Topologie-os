#!/usr/bin/env python3
"""
Queue Manager - Interface between daemon and Anima's clawd-anima environment

Routes Twitter mention processing through Anima's full toolkit (reflect.py, recall.py,
SOUL.md context) for richer, more contextual responses.

Queue files stored in anima_queue/:
- pending_mentions.json: Mentions waiting for Anima to process
- responses.json: Anima's responses ready for the daemon to post
"""

import json
import time
import uuid
import logging
from pathlib import Path
from datetime import datetime
from typing import Optional, Dict, List, Any
from filelock import FileLock

logger = logging.getLogger(__name__)

# Queue directory
QUEUE_DIR = Path(__file__).parent.parent / "anima_queue"
PENDING_FILE = QUEUE_DIR / "pending_mentions.json"
RESPONSES_FILE = QUEUE_DIR / "responses.json"

# Lock files for concurrent access
PENDING_LOCK = QUEUE_DIR / ".pending.lock"
RESPONSES_LOCK = QUEUE_DIR / ".responses.lock"


class QueueManager:
    """
    Manages the mention queue between the daemon and Anima's environment.

    Flow:
    1. Daemon calls add_mention() to queue a mention for processing
    2. Anima's engage_twitter.py reads pending, processes, writes response
    3. Daemon calls get_response() to retrieve the generated reply
    """

    def __init__(self):
        """Initialize queue manager and ensure directories exist."""
        QUEUE_DIR.mkdir(parents=True, exist_ok=True)

        # Initialize queue files if they don't exist
        if not PENDING_FILE.exists():
            self._write_pending([])
        if not RESPONSES_FILE.exists():
            self._write_responses({})

    def _read_pending(self) -> List[Dict]:
        """Read pending mentions with file locking."""
        with FileLock(PENDING_LOCK):
            try:
                with open(PENDING_FILE) as f:
                    return json.load(f)
            except (json.JSONDecodeError, FileNotFoundError):
                return []

    def _write_pending(self, pending: List[Dict]):
        """Write pending mentions with file locking."""
        with FileLock(PENDING_LOCK):
            with open(PENDING_FILE, 'w') as f:
                json.dump(pending, f, indent=2)

    def _read_responses(self) -> Dict[str, Dict]:
        """Read responses with file locking."""
        with FileLock(RESPONSES_LOCK):
            try:
                with open(RESPONSES_FILE) as f:
                    return json.load(f)
            except (json.JSONDecodeError, FileNotFoundError):
                return {}

    def _write_responses(self, responses: Dict[str, Dict]):
        """Write responses with file locking."""
        with FileLock(RESPONSES_LOCK):
            with open(RESPONSES_FILE, 'w') as f:
                json.dump(responses, f, indent=2)

    def add_mention(
        self,
        mention_id: str,
        author: str,
        text: str,
        thread_context: Any = None,
        memory_context: str = "",
        replies_to_user_today: int = 0
    ) -> str:
        """
        Add a mention to the queue for Anima to process.

        Args:
            mention_id: Twitter mention ID
            author: Username of the person who mentioned us
            text: The mention text
            thread_context: Thread context (list or dict with summary)
            memory_context: Pre-generated memory context string
            replies_to_user_today: How many times we've replied to this user today

        Returns:
            request_id: Unique ID to retrieve the response later
        """
        request_id = str(uuid.uuid4())[:8]

        mention_data = {
            "request_id": request_id,
            "mention_id": mention_id,
            "author": author.lower().lstrip('@'),
            "text": text,
            "thread_context": thread_context,
            "memory_context": memory_context,
            "replies_to_user_today": replies_to_user_today,
            "queued_at": datetime.now().isoformat(),
            "status": "pending"
        }

        pending = self._read_pending()
        pending.append(mention_data)
        self._write_pending(pending)

        logger.info(f"Queued mention {request_id} from @{author}")
        return request_id

    def get_pending(self) -> List[Dict]:
        """
        Get all pending mentions that need processing.

        Returns:
            List of mention dicts with status='pending'
        """
        pending = self._read_pending()
        return [m for m in pending if m.get("status") == "pending"]

    def mark_processing(self, request_id: str) -> bool:
        """
        Mark a mention as being processed by Anima.

        Args:
            request_id: The request ID to mark

        Returns:
            True if found and marked, False otherwise
        """
        pending = self._read_pending()
        for mention in pending:
            if mention.get("request_id") == request_id:
                mention["status"] = "processing"
                mention["processing_started"] = datetime.now().isoformat()
                self._write_pending(pending)
                logger.info(f"Marked {request_id} as processing")
                return True
        return False

    def write_response(self, request_id: str, response_text: str, error: str = None):
        """
        Write Anima's response for a processed mention.

        Args:
            request_id: The request ID being responded to
            response_text: The generated response (or None if error)
            error: Error message if processing failed
        """
        responses = self._read_responses()
        responses[request_id] = {
            "response_text": response_text,
            "error": error,
            "completed_at": datetime.now().isoformat()
        }
        self._write_responses(responses)

        # Remove from pending
        self.remove_pending(request_id)

        if error:
            logger.warning(f"Response {request_id} completed with error: {error}")
        else:
            logger.info(f"Response {request_id} completed ({len(response_text)} chars)")

    def get_response(self, request_id: str, timeout: float = 60.0) -> Optional[str]:
        """
        Wait for and retrieve a response from Anima.

        Args:
            request_id: The request ID to wait for
            timeout: Maximum seconds to wait (default 60)

        Returns:
            The response text, or None if timeout/error
        """
        start_time = time.time()
        poll_interval = 0.5  # Check every 500ms

        while time.time() - start_time < timeout:
            responses = self._read_responses()
            if request_id in responses:
                response = responses[request_id]

                # Clean up the response entry
                del responses[request_id]
                self._write_responses(responses)

                if response.get("error"):
                    logger.error(f"Anima processing error: {response['error']}")
                    return None

                return response.get("response_text")

            time.sleep(poll_interval)

        logger.warning(f"Timeout waiting for response {request_id}")
        return None

    def remove_pending(self, request_id: str) -> bool:
        """
        Remove a mention from the pending queue.

        Args:
            request_id: The request ID to remove

        Returns:
            True if found and removed, False otherwise
        """
        pending = self._read_pending()
        original_len = len(pending)
        pending = [m for m in pending if m.get("request_id") != request_id]

        if len(pending) < original_len:
            self._write_pending(pending)
            logger.info(f"Removed {request_id} from pending queue")
            return True
        return False

    def get_queue_stats(self) -> Dict:
        """Get queue statistics for monitoring."""
        pending = self._read_pending()
        responses = self._read_responses()

        return {
            "pending_count": len([m for m in pending if m.get("status") == "pending"]),
            "processing_count": len([m for m in pending if m.get("status") == "processing"]),
            "responses_waiting": len(responses),
            "total_in_queue": len(pending) + len(responses)
        }

    def cleanup_stale(self, max_age_seconds: int = 300):
        """
        Clean up stale entries (processing for too long or unclaimed responses).

        Args:
            max_age_seconds: Max age before considering stale (default 5 minutes)
        """
        now = datetime.now()

        # Clean stale pending
        pending = self._read_pending()
        cleaned_pending = []
        for mention in pending:
            if mention.get("status") == "processing":
                started = mention.get("processing_started")
                if started:
                    started_dt = datetime.fromisoformat(started)
                    age = (now - started_dt).total_seconds()
                    if age > max_age_seconds:
                        logger.warning(f"Removing stale processing entry {mention.get('request_id')}")
                        continue
            cleaned_pending.append(mention)

        if len(cleaned_pending) < len(pending):
            self._write_pending(cleaned_pending)

        # Clean stale responses
        responses = self._read_responses()
        cleaned_responses = {}
        for request_id, response in responses.items():
            completed = response.get("completed_at")
            if completed:
                completed_dt = datetime.fromisoformat(completed)
                age = (now - completed_dt).total_seconds()
                if age > max_age_seconds:
                    logger.warning(f"Removing unclaimed response {request_id}")
                    continue
            cleaned_responses[request_id] = response

        if len(cleaned_responses) < len(responses):
            self._write_responses(cleaned_responses)


# CLI for testing
if __name__ == "__main__":
    import sys

    q = QueueManager()

    if len(sys.argv) < 2:
        print("Usage: queue_manager.py [stats|pending|add|cleanup]")
        sys.exit(1)

    cmd = sys.argv[1]

    if cmd == "stats":
        stats = q.get_queue_stats()
        print(f"Queue stats: {json.dumps(stats, indent=2)}")

    elif cmd == "pending":
        pending = q.get_pending()
        print(f"Pending mentions ({len(pending)}):")
        for m in pending:
            print(f"  {m['request_id']}: @{m['author']} - {m['text'][:50]}...")

    elif cmd == "add":
        # Test adding a mention
        rid = q.add_mention(
            mention_id="test123",
            author="testuser",
            text="hello anima, this is a test",
            thread_context=[],
            memory_context=""
        )
        print(f"Added test mention: {rid}")

    elif cmd == "cleanup":
        q.cleanup_stale()
        print("Cleaned up stale entries")

    else:
        print(f"Unknown command: {cmd}")
