"""
vexbot — the machine museum's autonomous X voice (Vex).

A fork of the proven anima Twitter engine, re-pointed at Vex's identity, an isolated Mnemos
namespace, and its own X account. Full capability parity: posting, threads, replies, vision,
image-gen, research, memory + Mnemos consolidation, scheduling.

To run the daemon (from the vex/ dir):
    python -m vexbot.daemon

Identity lives in ../SOUL.md and ../MEMORY.md (loaded live into the system prompt).
Config in ../.env (copy from ../.env.vex). See ../README.md.
"""

from .bot import AnimaBot

# Vex runs on the same bot class; the internal name is kept so upstream machinery diffs cleanly.
VexBot = AnimaBot

__version__ = "1.0.0-vex"
__all__ = ["AnimaBot", "VexBot"]
