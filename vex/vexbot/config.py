"""
Anima Configuration
All configuration values in one place
"""

import os
from pathlib import Path

# Paths
BASE_DIR = Path(__file__).parent.parent
MEMORY_DIR = BASE_DIR / "memory"

# Tweet Length Validation
# These are the ONLY places where length limits should be defined
# Full freedom now - Anima can decide appropriate length
TWEET_MIN_AUTONOMOUS = 1      # No minimum - trust my judgment
TWEET_MIN_REPLY = 1           # No minimum - sometimes "yes" is the whole response
TWEET_ABSOLUTE_MIN = 1        # Full spectrum of expression

# Twitter API Rate Limits
MENTION_CHECK_INTERVAL = 180  # seconds between mention checks
POST_INTERVAL_MIN = 25 * 60   # minimum seconds between autonomous posts (25 min)
POST_INTERVAL_MAX = 40 * 60   # maximum seconds between autonomous posts (40 min)

# Memory Settings
MAX_THREAD_CONTEXT = 15       # How many previous messages to retrieve for context

# Logging
LOG_FILE = BASE_DIR / "vex.log"
LOG_LEVEL = "INFO"

# Environment Variables (loaded from .env)
def get_env(key: str, required: bool = True) -> str:
    """Get environment variable with optional requirement check"""
    value = os.getenv(key)
    if required and not value:
        raise ValueError(f"Missing required environment variable: {key}")
    return value

# Twitter API credentials
def get_twitter_credentials() -> dict:
    """Get Twitter API credentials from environment"""
    return {
        'api_key': get_env('TWITTER_API_KEY'),
        'api_secret': get_env('TWITTER_API_SECRET'),
        'access_token': get_env('TWITTER_ACCESS_TOKEN'),
        'access_token_secret': get_env('TWITTER_ACCESS_TOKEN_SECRET'),
        'bearer_token': get_env('TWITTER_BEARER_TOKEN', required=False),
    }

# Claude Model
CLAUDE_MODEL = os.getenv('CLAUDE_MODEL', 'claude-opus-4-8')

# Cost-conservation knobs (Balanced frugal profile — tune via .env)
# Cheap model for the per-mention "is this worth a reply?" gate. The gate fires on every
# non-Aether mention; routing it off Opus is a large LLM-token saving with little quality cost.
EVAL_MODEL = os.getenv('EVAL_MODEL', 'claude-haiku-4-5-20251001')
# Probability an autonomous post pulls in external research. The research-fetch path bypasses the
# narrative-category ratio and skews consciousness/AI, so lowering this gives her more RANGE (more
# posts flow through the ordinary-weighted categories). 0.35 for the master-plan ratio.
# NB: read at import — before .env loads in the daemon — so this DEFAULT is the effective value.
EXTERNAL_CONTENT_PROB = float(os.getenv('EXTERNAL_CONTENT_PROB', '0.35'))

# Claude API credentials
def get_claude_credentials() -> dict:
    """Get Claude API credentials from environment"""
    return {
        'api_key': get_env('ANTHROPIC_API_KEY'),
    }
