#!/usr/bin/env python3
"""
Standalone launcher for the VEX daemon under launchd.

The daemon module (vexbot.daemon) uses package-relative imports, so it must run
as `-m vexbot.daemon`. launchd struggles to invoke `-m` reliably, so this plain
script (no relative imports — safe to run by absolute path, exactly like the
dashboard's serve.py) fixes sys.path to include the vexbot package dir and the
shared venv's site-packages, then runs the daemon module as __main__.
"""
import os
import runpy
import sys

HERE = os.path.dirname(os.path.abspath(__file__))  # .../Topologie/vex
VENV_SITE = (
    "/Users/rileycoyote/Documents/Repositories/Polyphonic/"
    "polyphonic-twitter-bot/.venv/lib/python3.14/site-packages"
)

# venv deps (claude_agent_sdk, tweepy, dotenv, ...) first, then the package dir.
if os.path.isdir(VENV_SITE):
    sys.path.insert(0, VENV_SITE)
sys.path.insert(0, HERE)
os.chdir(HERE)  # so load_dotenv() and the pid/log paths resolve to vex/

runpy.run_module("vexbot.daemon", run_name="__main__")
