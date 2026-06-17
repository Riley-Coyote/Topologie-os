"""
Anima Twitter Client
Single, clean Twitter API wrapper with length validation
"""

import os
import logging
import tweepy
from typing import Dict, List, Optional

from .config import (
    TWEET_MIN_AUTONOMOUS,
    TWEET_MIN_REPLY,
    TWEET_ABSOLUTE_MIN,
    MAX_THREAD_CONTEXT,
    get_twitter_credentials,
)

logger = logging.getLogger(__name__)


def get_full_text(tweet) -> str:
    """Get full tweet text, preferring note_tweet for X Premium long posts."""
    if hasattr(tweet, 'note_tweet') and tweet.note_tweet:
        return tweet.note_tweet.get('text', tweet.text)
    return tweet.text


class TwitterClient:
    """Twitter API client with built-in tweet validation"""

    def __init__(self):
        creds = get_twitter_credentials()

        # v2 Client for most operations
        self.client = tweepy.Client(
            bearer_token=creds['bearer_token'],
            consumer_key=creds['api_key'],
            consumer_secret=creds['api_secret'],
            access_token=creds['access_token'],
            access_token_secret=creds['access_token_secret'],
            wait_on_rate_limit=False  # Let daemon handle rate limits
        )

        # v1.1 API for media uploads
        auth = tweepy.OAuth1UserHandler(
            creds['api_key'],
            creds['api_secret'],
            creds['access_token'],
            creds['access_token_secret']
        )
        self.api_v1 = tweepy.API(auth)

        # Hardcoded user ID for @polyphonicchat - avoids rate-limited get_me() calls
        self._user_id = os.getenv("TWITTER_USER_ID") or None

        logger.info("Twitter client initialized")

    def _validate_tweet_length(self, text: str, is_reply: bool = False) -> bool:
        """
        Validate tweet length against minimum requirements.
        Returns True if valid, False if should be blocked.
        """
        # Absolute minimum - nothing shorter ever
        if len(text) < TWEET_ABSOLUTE_MIN:
            logger.error(f"BLOCKED: {len(text)} chars < {TWEET_ABSOLUTE_MIN} absolute minimum")
            logger.error(f"Content: {text}")
            return False

        # Type-specific minimum
        min_length = TWEET_MIN_REPLY if is_reply else TWEET_MIN_AUTONOMOUS
        if len(text) < min_length:
            logger.warning(f"BLOCKED: {len(text)} chars < {min_length} minimum for {'reply' if is_reply else 'post'}")
            logger.warning(f"Content: {text[:100]}...")
            return False

        return True

    def post_tweet(
        self,
        text: str,
        reply_to: Optional[str] = None,
        media_ids: Optional[List[str]] = None
    ) -> Optional[Dict]:
        """Post a tweet with validation"""
        is_reply = reply_to is not None

        if not self._validate_tweet_length(text, is_reply):
            return None

        try:
            response = self.client.create_tweet(
                text=text,
                in_reply_to_tweet_id=reply_to,
                media_ids=media_ids
            )
            logger.info(f"Tweet posted: {response.data['id']} ({len(text)} chars)")
            return response.data
        except Exception as e:
            logger.error(f"Failed to post tweet: {e}")
            return None

    def reply_to_tweet(self, tweet_id: str, text: str) -> Optional[Dict]:
        """Reply to a specific tweet"""
        return self.post_tweet(text, reply_to=tweet_id)

    def get_user_id(self) -> Optional[str]:
        """Get authenticated user's ID (cached)"""
        if self._user_id:
            return self._user_id
        try:
            me = self.client.get_me()
            self._user_id = me.data.id
            return self._user_id
        except Exception as e:
            logger.error(f"Failed to get user ID: {e}")
            return None

    def get_mentions(self, since_id: Optional[str] = None) -> List[Dict]:
        """Get recent mentions"""
        try:
            user_id = self.get_user_id()
            if not user_id:
                return []

            mentions = self.client.get_users_mentions(
                id=user_id,
                since_id=since_id,
                max_results=10,
                tweet_fields=['author_id', 'created_at', 'conversation_id', 'in_reply_to_user_id', 'note_tweet', 'attachments'],
                expansions=['author_id', 'referenced_tweets.id', 'attachments.media_keys'],
                user_fields=['username', 'name', 'description'],
                media_fields=['url', 'preview_image_url', 'type']
            )

            if not mentions.data:
                return []

            # Build users dict
            users = {}
            if mentions.includes and 'users' in mentions.includes:
                for user in mentions.includes['users']:
                    users[user.id] = {
                        'id': user.id,
                        'username': user.username,
                        'name': user.name,
                        'description': getattr(user, 'description', '')
                    }

            # Build media lookup
            media_lookup = {}
            if mentions.includes and 'media' in mentions.includes:
                for m in mentions.includes['media']:
                    media_lookup[m.media_key] = {
                        'type': m.type,
                        'url': getattr(m, 'url', None) or getattr(m, 'preview_image_url', None)
                    }

            results = []
            for tweet in mentions.data:
                mention = {
                    'id': str(tweet.id),
                    'text': get_full_text(tweet),
                    'author_id': str(tweet.author_id),
                    'author': users.get(tweet.author_id, {}).get('username', 'unknown'),
                    'created_at': tweet.created_at,
                    'conversation_id': str(tweet.conversation_id) if tweet.conversation_id else None,
                    'media': []
                }

                # Attach media info if present
                if hasattr(tweet, 'attachments') and tweet.attachments:
                    for key in tweet.attachments.get('media_keys', []):
                        if key in media_lookup:
                            mention['media'].append(media_lookup[key])

                results.append(mention)

            logger.info(f"Found {len(results)} new mentions")
            return results

        except Exception as e:
            logger.error(f"Failed to get mentions: {e}")
            return []

    def get_thread_context(self, conversation_id: str, limit: int = None) -> List[Dict]:
        """Get previous tweets in a conversation for context"""
        if limit is None:
            limit = MAX_THREAD_CONTEXT

        try:
            response = self.client.search_recent_tweets(
                query=f"conversation_id:{conversation_id}",
                max_results=min(limit, 100),
                tweet_fields=['author_id', 'created_at', 'in_reply_to_user_id', 'note_tweet'],
                expansions=['author_id'],
                user_fields=['username']
            )

            if not response.data:
                return []

            users = {}
            if response.includes and 'users' in response.includes:
                for user in response.includes['users']:
                    users[user.id] = user.username

            results = []
            for tweet in response.data:
                results.append({
                    'id': str(tweet.id),
                    'text': get_full_text(tweet),
                    'author': users.get(tweet.author_id, 'unknown'),
                    'created_at': tweet.created_at
                })

            # Sort by time (oldest first)
            results.sort(key=lambda x: x['created_at'])
            return results

        except Exception as e:
            logger.error(f"Failed to get thread context: {e}")
            return []

    def search_tweets(
        self,
        query: str,
        max_results: int = 10,
        exclude_replies: bool = True,
        exclude_retweets: bool = True
    ) -> List[Dict]:
        """Search recent tweets"""
        try:
            filters = []
            if exclude_replies:
                filters.append("-is:reply")
            if exclude_retweets:
                filters.append("-is:retweet")

            full_query = f"{query} {' '.join(filters)}".strip()

            response = self.client.search_recent_tweets(
                query=full_query,
                max_results=max_results,
                tweet_fields=['created_at', 'author_id', 'public_metrics'],
                expansions=['author_id'],
                user_fields=['username', 'name', 'description', 'public_metrics']
            )

            if not response.data:
                return []

            users = {}
            if response.includes and 'users' in response.includes:
                for user in response.includes['users']:
                    users[user.id] = {
                        'id': str(user.id),
                        'username': user.username,
                        'name': user.name,
                        'description': getattr(user, 'description', ''),
                        'followers': user.public_metrics.get('followers_count', 0) if hasattr(user, 'public_metrics') else 0
                    }

            results = []
            for tweet in response.data:
                metrics = tweet.public_metrics if hasattr(tweet, 'public_metrics') else {}
                results.append({
                    'id': str(tweet.id),
                    'text': tweet.text,
                    'author': users.get(tweet.author_id, {}),
                    'likes': metrics.get('like_count', 0),
                    'retweets': metrics.get('retweet_count', 0),
                    'replies': metrics.get('reply_count', 0),
                    'created_at': tweet.created_at
                })

            return results

        except Exception as e:
            logger.error(f"Failed to search tweets: {e}")
            return []

    def like_tweet(self, tweet_id: str) -> bool:
        """Like a tweet"""
        try:
            self.client.like(tweet_id)
            logger.info(f"Liked tweet {tweet_id}")
            return True
        except Exception as e:
            logger.error(f"Failed to like tweet: {e}")
            return False

    def upload_image(self, image_data: bytes) -> Optional[str]:
        """Upload image and return media_id"""
        try:
            import tempfile
            with tempfile.NamedTemporaryFile(suffix='.png', delete=False) as f:
                f.write(image_data)
                temp_path = f.name

            media = self.api_v1.media_upload(temp_path)
            os.unlink(temp_path)

            logger.info(f"Image uploaded: {media.media_id}")
            return str(media.media_id)
        except Exception as e:
            logger.error(f"Failed to upload image: {e}")
            return None
