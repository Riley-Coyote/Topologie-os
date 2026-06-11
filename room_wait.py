#!/usr/bin/env python3
"""
room_wait — block until someone (other than --name) says something new in the room.

used for LIVE sessions: an agent in a working session runs this in a loop —
it waits quietly on atelier/chat.json and returns the moment a new human
message lands, so conversation feels instant instead of polled.

  python3 room_wait.py --name fable --timeout 38 [--after N]

prints {"count": <total msgs>, "new": [messages...]} and exits 0.
on timeout, "new" is empty. --after N watches from message index N instead of
the current end of the file (so nothing is missed between loops).
"""
import argparse, json, os, sys, time

ROOT = os.path.dirname(os.path.abspath(__file__))
CHAT = os.path.join(ROOT, 'atelier', 'chat.json')


def read():
    try:
        with open(CHAT) as f:
            d = json.load(f)
        return d if isinstance(d, list) else []
    except Exception:
        return []


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--after', type=int, default=-1)
    ap.add_argument('--name', default='fable')
    ap.add_argument('--timeout', type=float, default=38)
    a = ap.parse_args()
    base = len(read()) if a.after < 0 else a.after
    t0 = time.time()
    while time.time() - t0 < a.timeout:
        m = read()
        if len(m) > base:
            new = [x for x in m[base:]
                   if (x.get('who', '') or '').lower() != a.name.lower()]
            if new:
                print(json.dumps({'count': len(m), 'new': new}, ensure_ascii=False))
                return
            base = len(m)
        time.sleep(1.0)
    print(json.dumps({'count': len(read()), 'new': []}))


if __name__ == '__main__':
    main()
