"""
Temporary generation backend: route Anima's Claude calls through the Claude
Code subscription via the Claude Agent SDK, instead of the metered Anthropic
API.

Why: the ANTHROPIC_API_KEY account is out of credits. This lets Anima keep
generating (in her own voice, on the same Opus model) off the local Claude
subscription until API credits are restored.

Enable:  GENERATION_BACKEND=cli   (in .env)
Disable: GENERATION_BACKEND=api   (default) — restores normal API behavior.
This file has zero effect unless the toggle is set to "cli", so it is safe to
leave in place and trivial to remove later.

It mimics the only slice of the anthropic.Anthropic client that bot.py uses:

    client.messages.create(model=, max_tokens=, temperature=, system=, messages=)
        -> response,  where  response.content[0].text  is the generated string
"""

import asyncio
import logging
import os
import time

logger = logging.getLogger(__name__)

# The Claude Code subscription path is a coding-agent harness pressed into service
# as a plain text generator. It is intermittently flaky: the CLI occasionally emits
# a result flagged is_error=True (surfacing as "Claude Code returned an error result:
# success") or returns no text, then succeeds on a fresh attempt seconds later. These
# are transient, so we retry with backoff inside the backend — every call site benefits
# (especially the no-retry gallery-caption path). Tunable via env.
_CLI_RETRIES = int(os.getenv("CLI_BACKEND_RETRIES", "3"))         # total attempts
_CLI_BACKOFF = [float(s) for s in os.getenv("CLI_BACKEND_BACKOFF", "3,10").split(",")]

# Used for the few call sites that pass no `system` (the should-reply JSON
# decision and the image-description path). Keeps Claude Code's coding-agent
# persona from leaking in when no Anima prompt is supplied.
_NEUTRAL_SYSTEM = (
    "you are a concise, helpful assistant. follow the user's instructions exactly "
    "and return only what is asked for."
)


class _TextBlock:
    """Stand-in for an anthropic content block: exposes .text and .type."""
    __slots__ = ("text", "type")

    def __init__(self, text: str):
        self.text = text
        self.type = "text"


class _Response:
    """Stand-in for an anthropic Message: response.content[0].text works."""
    __slots__ = ("content",)

    def __init__(self, text: str):
        self.content = [_TextBlock(text)]


def _messages_to_prompt(messages) -> str:
    """Flatten anthropic-style messages into a single prompt string.

    Handles both plain-string content and content-block lists. Image blocks
    are acknowledged but not transmitted — vision is degraded in CLI mode.
    """
    parts = []
    had_image = False
    for msg in messages or []:
        role = msg.get("role", "user")
        content = msg.get("content", "")

        if isinstance(content, str):
            text = content
        else:
            chunks = []
            for block in content:
                if not isinstance(block, dict):
                    chunks.append(str(block))
                    continue
                btype = block.get("type")
                if btype == "text":
                    chunks.append(block.get("text", ""))
                elif btype == "image":
                    had_image = True
                    chunks.append("[an image was attached but cannot be viewed in this mode]")
                elif block.get("text"):
                    chunks.append(block["text"])
            text = "\n".join(c for c in chunks if c)

        if role == "assistant":
            parts.append(f"(earlier, you said): {text}")
        else:
            parts.append(text)

    if had_image:
        logger.warning("CLI backend: image content cannot be processed — responding to text only")

    return "\n\n".join(p for p in parts if p)


async def _generate(prompt: str, system: str, model: str) -> str:
    from claude_agent_sdk import query, ClaudeAgentOptions, AssistantMessage, TextBlock

    options = ClaudeAgentOptions(
        system_prompt=system if system else _NEUTRAL_SYSTEM,
        model=model,
        allowed_tools=[],          # pure generation — no tools
        setting_sources=[],        # do NOT load any CLAUDE.md / project settings
        max_turns=1,
        permission_mode="bypassPermissions",
    )

    parts = []
    async for message in query(prompt=prompt, options=options):
        if isinstance(message, AssistantMessage):
            for block in message.content:
                if isinstance(block, TextBlock):
                    parts.append(block.text)
    return "".join(parts).strip()


class _Messages:
    def create(self, model: str = None, max_tokens: int = None,
               temperature: float = None, system: str = None,
               messages=None, **kwargs) -> _Response:
        # max_tokens / temperature are intentionally not forwarded: the Agent
        # SDK does not expose them. Output length/voice is governed by the
        # prompt and system prompt, which is sufficient for Anima's use.
        prompt = _messages_to_prompt(messages)
        model = model or "claude-opus-4-5-20251101"

        # The SDK/CLI must authenticate via the subscription, not the (empty)
        # API key. If ANTHROPIC_API_KEY is in the environment the CLI will try
        # to bill the API. Remove it for the duration of the spawned call.
        # Safe: the daemon is single-threaded.
        previous_key = os.environ.pop("ANTHROPIC_API_KEY", None)
        try:
            last_err = None
            attempts = max(1, _CLI_RETRIES)
            for i in range(attempts):
                try:
                    text = asyncio.run(_generate(prompt, system, model))
                    if text:
                        if i:
                            logger.info("CLI backend recovered on attempt %d/%d", i + 1, attempts)
                        return _Response(text)
                    last_err = RuntimeError("CLI backend returned an empty response")
                except Exception as e:  # noqa: BLE001 — transient CLI faults; retry below
                    last_err = e
                logger.warning("CLI backend attempt %d/%d failed: %s", i + 1, attempts, last_err)
                if i < attempts - 1:
                    time.sleep(_CLI_BACKOFF[min(i, len(_CLI_BACKOFF) - 1)])
            raise last_err if last_err else RuntimeError("CLI backend returned an empty response")
        finally:
            if previous_key is not None:
                os.environ["ANTHROPIC_API_KEY"] = previous_key


class CLIBackendClient:
    """Drop-in stand-in for anthropic.Anthropic exposing .messages.create()."""

    def __init__(self):
        # Surface a clear error now (not mid-generation) if the SDK is missing.
        import claude_agent_sdk  # noqa: F401
        self.messages = _Messages()
        logger.info("CLI backend initialized — Claude Agent SDK / subscription auth")
