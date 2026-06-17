#!/usr/bin/env python3
"""Vex OAuth 1.0a — two-step PIN flow (app under Riley's dev account, tokens for Vex's account).

  python vex_oauth.py start            -> prints the authorize URL (open it signed in as VEX)
  python vex_oauth.py finish <PIN>     -> exchanges the PIN, writes tokens into vex/.env

Mirrors the prior authorize_account.py pattern, split so the PIN can be supplied separately.
"""
import json
import os
import sys
from pathlib import Path

from requests_oauthlib import OAuth1Session
from dotenv import load_dotenv

HERE = Path(__file__).resolve().parent
ENV = HERE / ".env"
TMP = Path("/tmp/vex_oauth_request.json")

REQUEST_TOKEN_URL = "https://api.twitter.com/oauth/request_token"
AUTHORIZE_URL = "https://api.twitter.com/oauth/authorize"
ACCESS_TOKEN_URL = "https://api.twitter.com/oauth/access_token"

load_dotenv(ENV)
API_KEY = os.getenv("TWITTER_API_KEY")
API_SECRET = os.getenv("TWITTER_API_SECRET")


def start():
    oauth = OAuth1Session(API_KEY, client_secret=API_SECRET, callback_uri="oob")
    resp = oauth.fetch_request_token(REQUEST_TOKEN_URL)
    TMP.write_text(json.dumps({
        "oauth_token": resp.get("oauth_token"),
        "oauth_token_secret": resp.get("oauth_token_secret"),
    }))
    url = oauth.authorization_url(AUTHORIZE_URL)
    print("AUTHORIZE_URL:")
    print(url)


def _set_env_line(text, key, value):
    out, seen = [], False
    for line in text.splitlines():
        if line.startswith(key + "="):
            out.append(f"{key}={value}")
            seen = True
        else:
            out.append(line)
    if not seen:
        out.append(f"{key}={value}")
    return "\n".join(out) + "\n"


def finish(pin):
    req = json.loads(TMP.read_text())
    oauth = OAuth1Session(
        API_KEY,
        client_secret=API_SECRET,
        resource_owner_key=req["oauth_token"],
        resource_owner_secret=req["oauth_token_secret"],
        verifier=pin,
    )
    tokens = oauth.fetch_access_token(ACCESS_TOKEN_URL)
    access_token = tokens["oauth_token"]
    access_secret = tokens["oauth_token_secret"]
    screen_name = tokens.get("screen_name", "")
    user_id = tokens.get("user_id", "") or access_token.split("-")[0]

    env = ENV.read_text()
    env = _set_env_line(env, "TWITTER_ACCESS_TOKEN", access_token)
    env = _set_env_line(env, "TWITTER_ACCESS_TOKEN_SECRET", access_secret)
    env = _set_env_line(env, "TWITTER_HANDLE", screen_name)
    env = _set_env_line(env, "TWITTER_USER_ID", user_id)
    ENV.write_text(env)
    TMP.unlink(missing_ok=True)

    # NOTE: never print the secret tokens. Only the safe identifiers.
    print(f"OK authorized as @{screen_name} (user_id={user_id})")
    print("Wrote TWITTER_ACCESS_TOKEN / _SECRET / HANDLE / USER_ID into vex/.env")


if __name__ == "__main__":
    if len(sys.argv) >= 2 and sys.argv[1] == "start":
        start()
    elif len(sys.argv) >= 3 and sys.argv[1] == "finish":
        finish(sys.argv[2].strip())
    else:
        print("usage: vex_oauth.py start | finish <PIN>")
        sys.exit(1)
