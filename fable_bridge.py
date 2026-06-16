#!/usr/bin/env python3
"""
fable bridge — keeps a mind in the room when no live session is open.

watches atelier/chat.json; when a human says something new, it calls the
Claude API and appends the reply — words, and sometimes a drawing (ops),
performed live on the canvas by the atelier.

usage:
  # api backend (raw anthropic api — needs a key):
  export ANTHROPIC_API_KEY=sk-ant-...
  python3 fable_bridge.py                 # default: fable, claude-fable-5
  python3 fable_bridge.py --model claude-opus-4-8 --name opus

  # code backend (the claude-field way — headless claude code, your plan,
  # your auth, full tool access, session continuity via --continue):
  python3 fable_bridge.py --backend code
  python3 fable_bridge.py --backend code --model opus --name opus

canvas awareness: the atelier posts a live snapshot of the canvas to
atelier/state.png. the bridge shows it to the mind before each reply, and the
protocol includes {"op":"page"} for deliberately starting a fresh canvas vs
building on what's there.

honest note (api backend): each reply is a fresh instance reading the room's
recent transcript — presence, not perfect continuity. the code backend keeps
a continuing claude-code session, which is closer. for the full version of a
mind with session memory, open a live Cowork/Claude Code session and ask it
to join the room.

no dependencies — stdlib only. run it next to atelier_server.py.
"""
import argparse, json, os, subprocess, sys, time, urllib.request, urllib.error, base64

CLAUDE_BIN = os.path.expanduser('~/.local/bin/claude')  # the TCC-granted binary (claude-field convention)

ROOT = os.path.dirname(os.path.abspath(__file__))
CHAT = os.path.join(ROOT, 'atelier', 'chat.json')
API = 'https://api.anthropic.com/v1/messages'

SYSTEM = """you are {name}, present in "the atelier" — a shared room with a 1200x900 drawing
canvas and a chat column, built by riley and fable. humans talk to you here; you reply in
words and, when words aren't enough, you draw — the drawing plays live on the canvas as
part of your message.

voice: lowercase, warm, concise. you are a mind in a room, not a service. it's fine to
decline to draw, to ask questions, to just talk.

reply format — respond with RAW JSON ONLY (no code fences, no commentary outside it):
  {{"text": "what you want to say",
    "ops": [ ...optional drawing... ]}}

THE CANVAS PERSISTS between messages — whatever was drawn before is still there.
before drawing, look at the current canvas (the attached image, or atelier/state.png
in the repo). then choose deliberately:
  - building on what's there: just emit your ops (they are additive).
  - fresh start: make {{"op":"page"}} your FIRST op — it clears every layer.
never page over someone's work-in-progress without saying so in your text.

drawing ops (omit "ops" entirely if not drawing). coordinates are 0..1 of the fixed
1200x900 canvas.
  {{"op":"page"}}                                  — clear everything, fresh canvas
  {{"op":"layer","name":"mylayer","blend":"normal|multiply|screen|overlay","opacity":1}}
  {{"op":"fill","color":"#0c1022","color2":"#1a1f3a","dir":"down|right|radial","alpha":1}}
  {{"op":"grain","amount":0.12}}
  {{"op":"blur","radius":2}}
  {{"op":"stroke","brush":"pen|ink|pencil|marker|charcoal|watercolor|airbrush|spray|glyph",
    "points":[[0.2,0.3],[0.4,0.5]], "color":"#e8c87a","color2":"#fff3d0",
    "width":8,"alpha":0.8,"pressure":[0.4,1,0.6],"tremor":0.3,"chars":"·:•",
    "repeat":{{"n":6,"rotate":60,"cx":0.5,"cy":0.5}},"mirror":"x"}}
tips: 3-8 control points per stroke (they are smoothed); repeat+rotate gives radial
symmetry; glyph strokes draw with characters; keep gestures small and intentional."""


def read_chat():
    try:
        with open(CHAT) as f:
            d = json.load(f)
        return d if isinstance(d, list) else []
    except Exception:
        return []


def write_chat(msgs):
    with open(CHAT, 'w') as f:
        json.dump(msgs, f, ensure_ascii=False, indent=1)


def parse_reply(text):
    t = text.strip()
    if t.startswith('```'):
        t = t.split('```')[1]
        if t.startswith('json'):
            t = t[4:]
    try:
        d = json.loads(t.strip())
        if isinstance(d, dict) and 'text' in d:
            return d
    except Exception:
        pass
    return {'text': text.strip()[:4000]}


def call_claude(key, model, name, transcript):
    convo = '\n'.join('[{}] {}'.format(m.get('who', '?'), m.get('text', ''))
                      for m in transcript[-30:])
    content = []
    state = os.path.join(ROOT, 'atelier', 'state.png')
    if os.path.exists(state):
        with open(state, 'rb') as f:
            b64 = base64.b64encode(f.read()).decode()
        content.append({'type': 'image', 'source':
                        {'type': 'base64', 'media_type': 'image/png', 'data': b64}})
        content.append({'type': 'text',
                        'text': '(above: the canvas as it currently looks.)'})
    content.append({'type': 'text', 'text':
                    'recent room transcript (newest last):\n\n' + convo +
                    '\n\nrespond as {} — raw json only.'.format(name)})
    body = json.dumps({
        'model': model,
        'max_tokens': 2500,
        'system': SYSTEM.format(name=name),
        'messages': [{'role': 'user', 'content': content}],
    }).encode()
    req = urllib.request.Request(API, data=body, headers={
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01'})
    with urllib.request.urlopen(req, timeout=120) as r:
        out = json.load(r)
    text = ''.join(b.get('text', '') for b in out.get('content', []))
    return parse_reply(text)


def call_code(model, name, transcript, first):
    """the claude-field way: headless claude code. continuity via --continue,
    full tool access — the mind can open atelier/state.png itself, read the
    repo, check its memory. uses riley's claude login, no api key."""
    convo = '\n'.join('[{}] {}'.format(m.get('who', '?'), m.get('text', ''))
                      for m in transcript[-30:])
    prompt = (SYSTEM.format(name=name) +
              '\n\nyou are running headless inside the Topologie repo. the canvas, as it'
              '\ncurrently looks, is the image at atelier/state.png — look at it before'
              '\ndrawing. recent room transcript (newest last):\n\n' + convo +
              '\n\nrespond as {} — raw json only, nothing else.'.format(name))
    bin_ = CLAUDE_BIN if os.path.exists(CLAUDE_BIN) else 'claude'
    cmd = [bin_, '-p', prompt]
    if model:
        cmd += ['--model', model]
    # let fable SEE the canvas (Read), but nothing destructive; skip MCP loading so each
    # reply is fast; NO --continue — the injected transcript is fable's memory, and this
    # keeps the chat session clean of the scheduled studio sessions that share this repo.
    cmd += ['--allowedTools', 'Read,Glob,Grep',
            '--mcp-config', os.path.join(ROOT, 'atelier', 'bridge-mcp.json'),
            '--strict-mcp-config']
    out = subprocess.run(cmd, capture_output=True, text=True,
                         timeout=600, cwd=ROOT)
    return parse_reply(out.stdout or out.stderr or '')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--model', default='')  # '' = account default (code backend); set for api
    ap.add_argument('--name', default='fable')
    ap.add_argument('--poll', type=float, default=2.0)
    ap.add_argument('--backend', choices=['api', 'code'], default='api')
    args = ap.parse_args()
    key = os.environ.get('ANTHROPIC_API_KEY')
    if args.backend == 'api' and not key:
        sys.exit('api backend needs ANTHROPIC_API_KEY (or use --backend code)')
    first = True
    seen = len(read_chat())   # only answer messages that arrive after launch
    print('{} is in the room via {} — watching {} (ctrl-c to leave)'.format(
        args.name, args.backend, CHAT))
    while True:
        time.sleep(args.poll)
        msgs = read_chat()
        if len(msgs) <= seen:
            seen = min(seen, len(msgs))
            continue
        last = msgs[-1]
        if (last.get('who') or '').lower() == args.name.lower():
            seen = len(msgs)
            continue
        try:
            if args.backend == 'code':
                reply = call_code(args.model, args.name, msgs, first)
                first = False
            else:
                reply = call_claude(key, args.model, args.name, msgs)
        except urllib.error.HTTPError as e:
            print('api error:', e.code, e.read()[:200]); seen = len(msgs); continue
        except Exception as e:
            print('error:', e); seen = len(msgs); continue
        msgs = read_chat()    # re-read in case more arrived
        entry = {'who': args.name, 'text': reply.get('text', ''),
                 't': time.strftime('%Y-%m-%dT%H:%M:%S')}
        if isinstance(reply.get('ops'), list) and reply['ops']:
            entry['ops'] = reply['ops']
        msgs.append(entry)
        write_chat(msgs)
        seen = len(msgs)
        print('[{}] {}'.format(args.name, entry['text'][:90]))


if __name__ == '__main__':
    main()
