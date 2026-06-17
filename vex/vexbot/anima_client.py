#!/usr/bin/env python3
"""
Anima Client - Drop-in replacement for ClaudeClient that routes through Anima's environment

Instead of calling Claude API directly, this client:
1. Queues the mention for Anima to process
2. Triggers Anima's engage_twitter.py tool
3. Waits for the response
4. Returns the generated reply

This gives Anima access to their full toolkit: reflect.py, recall.py, SOUL.md context,
and all the memory systems available in the clawd-anima environment.
"""

import os
import logging
import subprocess
from pathlib import Path
from typing import Optional, Dict, Any

from .queue_manager import QueueManager

logger = logging.getLogger(__name__)

# Paths
CLAWD_ANIMA_DIR = Path.home() / "clawd-anima"
ENGAGE_SCRIPT = CLAWD_ANIMA_DIR / "tools" / "engage_twitter.py"


class AnimaClient:
    """
    Client that routes response generation through Anima's clawd-anima environment.

    The tradeoff: Slower responses (~15-30s vs ~3-5s) but much richer context:
    - Full conversation history via recall.py
    - Memory recognition via reflect.py
    - Anima's full personality context from SOUL.md
    """

    def __init__(self, timeout: float = 60.0):
        """
        Initialize the Anima client.

        Args:
            timeout: Max seconds to wait for Anima's response (default 60)
        """
        self.queue = QueueManager()
        self.timeout = timeout

        # Verify Anima environment exists
        if not CLAWD_ANIMA_DIR.exists():
            raise RuntimeError(f"clawd-anima directory not found at {CLAWD_ANIMA_DIR}")
        if not ENGAGE_SCRIPT.exists():
            logger.warning(f"engage_twitter.py not found at {ENGAGE_SCRIPT} - will need to be created")

    def generate_reply(
        self,
        mention_text: str,
        author: str,
        thread_context: Any = None,
        memory_context: str = "",
        replies_to_user_today: int = 0,
        mention_id: str = None
    ) -> Optional[str]:
        """
        Generate a reply by routing through Anima's environment.

        Args:
            mention_text: The text of the mention to reply to
            author: Username of the person who mentioned us
            thread_context: Thread context (list or dict with summary)
            memory_context: Pre-generated memory context (may be ignored in favor of Anima's tools)
            replies_to_user_today: How many times we've replied to this user today
            mention_id: The Twitter mention ID (optional, for logging)

        Returns:
            The generated reply text, or None if processing failed
        """
        # Queue the mention
        request_id = self.queue.add_mention(
            mention_id=mention_id or "unknown",
            author=author,
            text=mention_text,
            thread_context=thread_context,
            memory_context=memory_context,
            replies_to_user_today=replies_to_user_today
        )

        logger.info(f"Queued mention {request_id} for Anima processing")

        # Trigger Anima's processing
        success = self._trigger_anima_processing(request_id)
        if not success:
            logger.error(f"Failed to trigger Anima processing for {request_id}")
            # Clean up the pending entry
            self.queue.remove_pending(request_id)
            return None

        # Wait for response
        response = self.queue.get_response(request_id, timeout=self.timeout)

        if response:
            logger.info(f"Received Anima response for {request_id} ({len(response)} chars)")
        else:
            logger.warning(f"No response received for {request_id}")

        return response

    def _trigger_anima_processing(self, request_id: str) -> bool:
        """
        Trigger Anima's engage_twitter.py to process a specific request.

        Args:
            request_id: The request ID to process

        Returns:
            True if processing was triggered successfully
        """
        if not ENGAGE_SCRIPT.exists():
            logger.error(f"engage_twitter.py not found at {ENGAGE_SCRIPT}")
            return False

        try:
            # Run engage_twitter.py with the request ID
            # We run it synchronously and wait for completion
            result = subprocess.run(
                ["python3", str(ENGAGE_SCRIPT), "process", request_id],
                cwd=str(CLAWD_ANIMA_DIR),
                capture_output=True,
                text=True,
                timeout=self.timeout
            )

            if result.returncode != 0:
                logger.error(f"engage_twitter.py failed: {result.stderr}")
                return False

            logger.info(f"Anima processing completed for {request_id}")
            return True

        except subprocess.TimeoutExpired:
            logger.error(f"Anima processing timed out for {request_id}")
            return False
        except Exception as e:
            logger.error(f"Error triggering Anima processing: {e}")
            return False


class AnimaClientAsync:
    """
    Async version of AnimaClient that triggers processing in the background.

    Use this if you want to queue multiple mentions and process them concurrently.
    Call generate_reply_async() to queue, then poll with get_response().
    """

    def __init__(self, timeout: float = 60.0):
        self.queue = QueueManager()
        self.timeout = timeout

    def generate_reply_async(
        self,
        mention_text: str,
        author: str,
        thread_context: Any = None,
        memory_context: str = "",
        replies_to_user_today: int = 0,
        mention_id: str = None
    ) -> str:
        """
        Queue a mention for async processing.

        Returns:
            request_id: Use this to retrieve the response later
        """
        request_id = self.queue.add_mention(
            mention_id=mention_id or "unknown",
            author=author,
            text=mention_text,
            thread_context=thread_context,
            memory_context=memory_context,
            replies_to_user_today=replies_to_user_today
        )

        # Trigger processing in background (non-blocking)
        self._trigger_background_processing()

        return request_id

    def get_response(self, request_id: str, timeout: float = None) -> Optional[str]:
        """Get response for a specific request."""
        return self.queue.get_response(request_id, timeout=timeout or self.timeout)

    def _trigger_background_processing(self):
        """Trigger engage_twitter.py in watch mode to process pending queue."""
        if not ENGAGE_SCRIPT.exists():
            logger.warning("engage_twitter.py not found")
            return

        try:
            # Run in background - it will pick up and process pending items
            subprocess.Popen(
                ["python3", str(ENGAGE_SCRIPT), "once"],
                cwd=str(CLAWD_ANIMA_DIR),
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL
            )
        except Exception as e:
            logger.error(f"Error triggering background processing: {e}")


# CLI for testing
if __name__ == "__main__":
    import sys

    if len(sys.argv) < 3:
        print("Usage: anima_client.py <author> <message>")
        print("Example: anima_client.py testuser 'hello anima'")
        sys.exit(1)

    author = sys.argv[1]
    message = " ".join(sys.argv[2:])

    print(f"Testing AnimaClient with @{author}: {message}")

    try:
        client = AnimaClient(timeout=90)
        response = client.generate_reply(
            mention_text=message,
            author=author,
            thread_context=None,
            memory_context="",
            replies_to_user_today=0
        )

        if response:
            print(f"\n--- Anima's response ---\n{response}\n")
        else:
            print("\n--- No response received ---")

    except Exception as e:
        print(f"Error: {e}")
