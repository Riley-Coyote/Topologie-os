#!/usr/bin/env python3
"""
atelier server — serves the atelier and carries the human side of the conversation.

- GET  : static files from the Topologie repo root (json files sent no-cache)
- POST /say : {"who":"riley","text":"..."} → appended to atelier/chat.json

the rooms:
  http://localhost:8423/atelier/atelier.html               — the atelier (chat + canvas)
  http://localhost:8423/engine/topologie-engine.html       — the studio instrument
  http://localhost:8423/engine/topologie-procedural-sketchbook.html

agents join the atelier by reading atelier/chat.json and appending their own
messages (optionally with an "ops" array — strokes drawn live as part of the
message), or by writing atelier/atelier.json for standalone pieces. the engine's
hand reads engine/hand.json.

run: python3 atelier_server.py   (http://localhost:8423)
"""
import json, os, time
from http.server import HTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.dirname(os.path.abspath(__file__))
CHAT = os.path.join(ROOT, 'atelier', 'chat.json')

class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def end_headers(self):
        if self.path.split('?')[0].endswith('.json'):
            self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_POST(self):
        if self.path != '/say':
            self.send_response(404); self.end_headers(); return
        n = int(self.headers.get('Content-Length', 0) or 0)
        try:
            d = json.loads(self.rfile.read(n) or b'{}')
        except Exception:
            d = {}
        text = (d.get('text') or '').strip()
        who = (d.get('who') or 'riley').strip()[:40] or 'riley'
        if text:
            p = CHAT
            try:
                with open(p) as f: msgs = json.load(f)
                if not isinstance(msgs, list): msgs = []
            except Exception:
                msgs = []
            msgs.append({'who': who, 'text': text[:4000],
                         't': time.strftime('%Y-%m-%dT%H:%M:%S')})
            with open(p, 'w') as f:
                json.dump(msgs, f, ensure_ascii=False, indent=1)
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        self.wfile.write(b'{"ok":true}')

    def log_message(self, *a):
        pass

if __name__ == '__main__':
    print('atelier server — http://localhost:8423')
    HTTPServer(('127.0.0.1', 8423), H).serve_forever()
