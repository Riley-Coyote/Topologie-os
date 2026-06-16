#!/usr/bin/env python3
"""run.py — launchd shim for bash scripts living under ~/Documents.

launchd can run /opt/homebrew/bin/python3 (which has TCC access to ~/Documents) but NOT
/bin/bash directly (EPERM under TCC's per-binary grants). python3 stays alive as the
responsible PARENT process, so the /bin/bash child it spawns inherits the access.

usage (from a launchd plist):
  ProgramArguments = [/opt/homebrew/bin/python3, <repo>/atelier/run.py, <script.sh>, args...]
"""
import subprocess, sys
sys.exit(subprocess.run(['/bin/bash'] + sys.argv[1:]).returncode)
