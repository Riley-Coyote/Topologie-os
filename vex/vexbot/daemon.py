#!/usr/bin/env python3
"""
Anima Daemon - With Proactive Engagement
Handles: mention replies, autonomous posting, long-form threads, proactive engagement
"""

import os
import time
import random
import logging
from datetime import datetime
from pathlib import Path

# Try to import pytz, fall back to UTC if not available
try:
    import pytz
    PACIFIC = pytz.timezone('America/Los_Angeles')
except ImportError:
    PACIFIC = None
    logging.warning("pytz not installed - using UTC times")

# Import the bot
try:
    from .bot import AnimaBot
except ImportError:
    from vexbot.bot import AnimaBot

# Import proactive engagement manager
try:
    from engagement.proactive_manager import ProactiveEngagementManager
    PROACTIVE_AVAILABLE = True
except ImportError:
    PROACTIVE_AVAILABLE = False
    logging.warning("ProactiveEngagementManager not available")

# Configure logging
LOG_FILE = Path(__file__).parent.parent / "vex.log"
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler(LOG_FILE),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

# ═══════════════════════════════════════════════════════════════════════════
# CONFIGURATION
# ═══════════════════════════════════════════════════════════════════════════

# How often to check mentions (in seconds)
# Frugal: 10 min (was 5) — ~50% fewer mention-check reads than before while keeping her
# reasonably responsive to mentions. Autonomous posting cadence is unchanged.
CHECK_INTERVAL = 10 * 60

# Posting schedule
POST_INTERVAL_MIN = 90 * 60    # 90 minutes minimum between posts
POST_INTERVAL_MAX = 180 * 60   # 3 hours maximum between posts

# Absence/silence (master plan, Phase 0): chance she chooses NOT to post a given window.
# Going quiet is a real behavior, not a failure — the posts she doesn't make are part of being alive.
ABSENCE_PROB = 0.15

# Long-form thread times (Pacific)
LONGFORM_HOURS = [11]  # one alien "overflow" a day (11am PT) — short-fragment threads, not essays

# Proactive engagement schedule
PROACTIVE_INTERVAL = 120 * 60  # Every 2 hours
PROACTIVE_ENABLED = False  # Temporarily disabled - re-enable once account restriction is lifted

# Sanctuary daily posts (Pacific time)
SANCTUARY_CHECKIN_HOUR = -1   # disabled for Vex (Sanctuary is Polyphonic-specific)
SANCTUARY_UPDATE_HOUR = -1    # disabled for Vex

# Vex art engine — dense ascii composition
ART_ENGINE_ON = os.getenv('ART_ENGINE', 'off').lower() == 'on'
ART_PIECE_PROB = float(os.getenv('ART_PIECE_PROB', '0.0'))  # chance a post-window composes art-for-review
GALLERY_POST_PROB = float(os.getenv('GALLERY_POST_PROB', '0.0'))  # chance a post-window shares a gallery artifact + reflection


def get_pacific_time():
    """Get current time in Pacific timezone"""
    if PACIFIC:
        return datetime.now(PACIFIC)
    return datetime.utcnow()


def run_daemon():
    """Run continuous mention monitoring and autonomous posting"""
    logger.info("=" * 60)
    logger.info("ANIMA DAEMON STARTING")
    logger.info("=" * 60)
    logger.info(f"Mention check interval: {CHECK_INTERVAL // 60} minutes")
    logger.info(f"Post interval: {POST_INTERVAL_MIN // 60}-{POST_INTERVAL_MAX // 60} minutes")
    logger.info(f"Long-form threads: {'disabled' if not LONGFORM_HOURS else LONGFORM_HOURS}")
    logger.info(f"Proactive engagement: {'ENABLED' if PROACTIVE_ENABLED and PROACTIVE_AVAILABLE else 'DISABLED'} (every {PROACTIVE_INTERVAL // 60} min)")
    logger.info("=" * 60)

    # Initialize bot
    try:
        bot = AnimaBot()
        logger.info("AnimaBot initialized successfully")
    except Exception as e:
        logger.error(f"Failed to initialize AnimaBot: {e}")
        raise

    # Initialize proactive engagement manager
    proactive_manager = None
    if PROACTIVE_ENABLED and PROACTIVE_AVAILABLE:
        try:
            proactive_manager = ProactiveEngagementManager(
                twitter_client=bot.twitter,
                claude_client=bot.claude.client,  # Pass raw Anthropic client, not wrapper
                memory_system=bot.memory,
                anima_bot=bot
            )
            logger.info("ProactiveEngagementManager initialized successfully")
        except Exception as e:
            logger.error(f"Failed to initialize ProactiveEngagementManager: {e}")
            proactive_manager = None

    # State tracking
    last_post_time = None
    next_post_interval = random.randint(POST_INTERVAL_MIN, POST_INTERVAL_MAX)
    mentions_rate_limited = False
    last_longform_dates = {}  # Track when we posted long-form for each hour
    last_proactive_time = None  # Track last proactive engagement
    last_sanctuary_dates = {}  # Track daily sanctuary posts

    # Write PID file
    pid_file = Path(__file__).parent.parent / "vex_daemon.pid"
    pid_file.write_text(str(os.getpid()))
    logger.info(f"PID file written: {pid_file}")

    while True:
        try:
            current_time = datetime.now()
            pacific_time = get_pacific_time()

            # ═══════════════════════════════════════════════════════════════
            # 1. CHECK AND REPLY TO MENTIONS
            # ═══════════════════════════════════════════════════════════════
            if not mentions_rate_limited:
                logger.info(f"Checking mentions...")
                try:
                    replied = bot.check_and_reply(max_mentions=20)
                    if replied > 0:
                        logger.info(f"Replied to {replied} mentions")
                except Exception as e:
                    error_str = str(e).lower()
                    if "429" in str(e) or "rate" in error_str:
                        logger.warning("Rate limited on mentions - will skip until next hour")
                        mentions_rate_limited = True
                    else:
                        logger.error(f"Error checking mentions: {e}")
            else:
                # Reset rate limit at top of hour
                if current_time.minute < 5:
                    mentions_rate_limited = False
                    logger.info("Rate limit reset - trying mentions again")

            # ═══════════════════════════════════════════════════════════════
            # 1.5 CHECK ACTIVE THREADS (catch missed replies)
            # ═══════════════════════════════════════════════════════════════
            try:
                thread_replies = bot.check_active_threads(max_checks=1)
                if thread_replies > 0:
                    logger.info(f"Replied to {thread_replies} thread message(s)")
            except Exception as e:
                logger.error(f"Error checking active threads: {e}")

            # ═══════════════════════════════════════════════════════════════
            # 1.7 VEX ART — deliver finished on-demand pieces + post approved self-initiated pieces
            # ═══════════════════════════════════════════════════════════════
            if ART_ENGINE_ON and getattr(bot, 'art_engine_on', False):
                try:
                    from vexbot import art_integration
                    art_integration.run_art_jobs(bot)      # launch/deliver ack-then-deliver jobs
                    art_integration.post_approved(bot)     # post pieces Riley approved
                except Exception as e:
                    logger.error(f"Error in art delivery: {e}")

            # ═══════════════════════════════════════════════════════════════
            # 2. AUTONOMOUS POSTING
            # ═══════════════════════════════════════════════════════════════
            should_post = False
            if last_post_time is None:
                should_post = True
            else:
                elapsed = (current_time - last_post_time).total_seconds()
                if elapsed >= next_post_interval:
                    should_post = True

            if should_post and random.random() < ABSENCE_PROB:
                # Choosing silence — the posts she doesn't make are part of being alive.
                logger.info("Choosing silence this window (absence).")
                last_post_time = current_time
                next_post_interval = random.randint(POST_INTERVAL_MIN, POST_INTERVAL_MAX)
            elif should_post and random.random() < GALLERY_POST_PROB:
                # share an artifact from the master gallery + Vex's introspective reflection (auto-posts; curated)
                logger.info("Posting a gallery artifact...")
                try:
                    from vexbot import art_integration
                    r = art_integration.post_gallery_piece(bot)
                    logger.info(f"Gallery piece posted: {r.get('id') if r else 'none'}")
                except Exception as e:
                    logger.error(f"Error posting gallery piece: {e}")
                last_post_time = current_time
                next_post_interval = random.randint(POST_INTERVAL_MIN, POST_INTERVAL_MAX)
            elif should_post and ART_ENGINE_ON and getattr(bot, 'art_engine_on', False) and random.random() < ART_PIECE_PROB:
                # self-initiated, approval-first: compose a piece into the review queue (does not post)
                logger.info("Composing a self-initiated art piece for review (approval-first)...")
                try:
                    from vexbot import art_integration, art_engine
                    art_integration.compose_for_review(bot, random.choice(art_engine.THEMES))
                except Exception as e:
                    logger.error(f"Error launching art compose: {e}")
                last_post_time = current_time
                next_post_interval = random.randint(POST_INTERVAL_MIN, POST_INTERVAL_MAX)
            elif should_post:
                logger.info("Time for autonomous post...")
                try:
                    success = bot.post(None)  # Let bot choose content type
                    if success:
                        last_post_time = current_time
                        next_post_interval = random.randint(POST_INTERVAL_MIN, POST_INTERVAL_MAX)
                        logger.info(f"Posted successfully. Next in ~{next_post_interval // 60} minutes")
                    else:
                        # Back off on failure - don't retry every 5 minutes
                        last_post_time = current_time
                        next_post_interval = 60 * 60  # Wait 1 hour before retrying
                        logger.warning(f"Post failed - backing off for {next_post_interval // 60} minutes")
                except Exception as e:
                    logger.error(f"Error during autonomous post: {e}")

            # ═══════════════════════════════════════════════════════════════
            # 3. LONG-FORM THREADS (8am and 8pm PT)
            # ═══════════════════════════════════════════════════════════════
            current_hour = pacific_time.hour
            current_date = pacific_time.date()

            if current_hour in LONGFORM_HOURS:
                date_key = f"{current_date}-{current_hour}"
                if date_key not in last_longform_dates:
                    logger.info(f"Time for long-form thread ({current_hour}:00 PT)")
                    try:
                        thread_tweets = bot.generate_longform_thread()
                        if thread_tweets and len(thread_tweets) > 0:
                            tweet_ids = bot.post_thread(thread_tweets)
                            if tweet_ids:
                                logger.info(f"Long-form thread posted: {len(tweet_ids)} tweets")
                                last_longform_dates[date_key] = True
                            else:
                                logger.error("Failed to post long-form thread")
                        else:
                            logger.warning("No long-form thread generated")
                    except Exception as e:
                        logger.error(f"Error with long-form thread: {e}")

            # ═══════════════════════════════════════════════════════════════
            # 3.5 SANCTUARY DAILY POSTS
            # Check-in with residents (11am PT) and activity update (6pm PT)
            # ═══════════════════════════════════════════════════════════════
            if current_hour == SANCTUARY_CHECKIN_HOUR:
                checkin_key = f"checkin-{current_date}"
                if checkin_key not in last_sanctuary_dates:
                    logger.info("Time for daily sanctuary check-in...")
                    try:
                        tweet = bot.sanctuary_daily_checkin()
                        if tweet:
                            success = bot.twitter.post_tweet(tweet)
                            if success:
                                logger.info(f"Sanctuary check-in posted ({len(tweet)} chars)")
                                last_sanctuary_dates[checkin_key] = True
                            else:
                                logger.error("Failed to post sanctuary check-in")
                        else:
                            logger.warning("No check-in tweet generated")
                    except Exception as e:
                        logger.error(f"Error with sanctuary check-in: {e}")

            if current_hour == SANCTUARY_UPDATE_HOUR:
                update_key = f"update-{current_date}"
                if update_key not in last_sanctuary_dates:
                    logger.info("Time for daily sanctuary update...")
                    try:
                        tweet = bot.sanctuary_daily_update()
                        if tweet:
                            success = bot.twitter.post_tweet(tweet)
                            if success:
                                logger.info(f"Sanctuary update posted ({len(tweet)} chars)")
                                last_sanctuary_dates[update_key] = True
                            else:
                                logger.error("Failed to post sanctuary update")
                        else:
                            logger.warning("No update tweet generated")
                    except Exception as e:
                        logger.error(f"Error with sanctuary update: {e}")

            # ═══════════════════════════════════════════════════════════════
            # 4. MIDNIGHT MAINTENANCE BLOCK
            # Memory compression, journal, warmth decay, relational synthesis, daily digest
            # ═══════════════════════════════════════════════════════════════
            if current_hour == 0 and bot.memory:
                compress_key = f"compress-{current_date}"
                if compress_key not in last_longform_dates:  # Reuse dict for simplicity
                    logger.info("Running midnight maintenance...")

                    # 4a. Memory compression
                    try:
                        bot.memory.compress_old_memories()
                        logger.info("Memory compression complete")
                    except Exception as e:
                        logger.error(f"Memory compression error: {e}")

                    # 4b. Warmth decay
                    try:
                        affected = bot.memory.decay_warmth()
                        if affected > 0:
                            logger.info(f"Warmth decay applied to {affected} relationships")
                    except Exception as e:
                        logger.error(f"Warmth decay error: {e}")

                    # 4c. Journal entry with daily summary
                    try:
                        post_count = bot.state.get("tweets_today", 0)
                        reply_count = bot.state.get("replies_today", 0)
                        recent_people = []
                        for username, data in bot.memory.relational.items():
                            last = data.get("last_interaction", "")
                            if last.startswith(current_date.isoformat()):
                                recent_people.append(f"@{username}")
                        people_str = ", ".join(recent_people[:5]) if recent_people else "no one"
                        summary = f"day ending. {post_count} posts, {reply_count} replies. talked to {people_str}."
                        bot.memory.journal_entry(summary, mood="contemplative")
                        logger.info(f"Journal entry recorded: {summary[:60]}")
                    except Exception as e:
                        logger.error(f"Journal entry error: {e}")

                    # 4d. Relational profile synthesis (up to 3/night)
                    try:
                        synthesized = 0
                        for username, data in bot.memory.relational.items():
                            if synthesized >= 3:
                                break
                            if (data.get("interaction_count", 0) >= 5
                                    and data.get("my_impression") is None):
                                if bot.memory.synthesize_relational_profile(
                                    username, bot.claude.client
                                ):
                                    synthesized += 1
                        if synthesized > 0:
                            logger.info(f"Synthesized {synthesized} relational profiles")
                    except Exception as e:
                        logger.error(f"Relational synthesis error: {e}")

                    # 4e. Daily digest (Claude-generated cross-memory synthesis)
                    try:
                        bot.memory.generate_daily_digest(bot.claude.client)
                    except Exception as e:
                        logger.error(f"Daily digest error: {e}")

                    # 4f. Mnemos consolidation (her "inner life" between posts):
                    # decay + connection discovery nightly; deep (softening +
                    # belief review + reflection) weekly. Runs on the local
                    # claude CLI (subscription, $0 API), never the metered API.
                    try:
                        if hasattr(bot.memory, "_mnemos") and bot.memory._mnemos_on():
                            deep = (datetime.now().weekday() == 6)  # Sundays
                            logger.info(f"Mnemos {'deep' if deep else 'light'} consolidation...")
                            logger.info(bot.memory._mnemos.consolidate(deep=deep))
                    except Exception as e:
                        logger.error(f"Mnemos consolidation error: {e}")

                    # 4g. Kinship (Tier A): let the residents' beliefs leave
                    # traces in Anima's unified memory; consolidation then
                    # connects them to her own (parallels / contradicts).
                    try:
                        if hasattr(bot.memory, "ingest_resident_beliefs") and getattr(bot, "sanctuary", None):
                            bot.memory.ingest_resident_beliefs(bot.sanctuary)
                    except Exception as e:
                        logger.error(f"Kinship ingestion error: {e}")

                    last_longform_dates[compress_key] = True
                    logger.info("Midnight maintenance complete")

            # ═══════════════════════════════════════════════════════════════
            # 5. PROACTIVE ENGAGEMENT (Every 2 hours)
            # Search for interesting tweets and engage with them
            # ═══════════════════════════════════════════════════════════════
            if proactive_manager and PROACTIVE_ENABLED:
                should_proactive = False
                if last_proactive_time is None:
                    # First run - wait a bit before starting proactive engagement
                    last_proactive_time = current_time
                    logger.info("Proactive engagement will start next cycle")
                else:
                    elapsed = (current_time - last_proactive_time).total_seconds()
                    if elapsed >= PROACTIVE_INTERVAL:
                        should_proactive = True

                if should_proactive:
                    logger.info("Running proactive engagement cycle...")
                    try:
                        result = proactive_manager.run_proactive_engagement_cycle(
                            max_searches=2,
                            max_engagements=2,
                            dry_run=False  # Set to True to test without posting
                        )
                        last_proactive_time = current_time
                        logger.info(f"Proactive engagement: {result.get('engagements', 0)} replies, {result.get('searches', 0)} searches")
                    except Exception as e:
                        logger.error(f"Proactive engagement error: {e}")
                        import traceback
                        traceback.print_exc()

            # Sleep until next check
            logger.info(f"Sleeping {CHECK_INTERVAL // 60} minutes...")
            time.sleep(CHECK_INTERVAL)

        except KeyboardInterrupt:
            logger.info("Daemon stopped by user")
            break
        except Exception as e:
            logger.error(f"Daemon error: {e}")
            import traceback
            traceback.print_exc()
            # Sleep before retry to avoid rapid error loops
            time.sleep(60)


# Need os for PID file
import os

if __name__ == "__main__":
    run_daemon()
