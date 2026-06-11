#!/usr/bin/env python3
"""
fable bridge — keeps a mind in the room when no live session is open.

watches atelier/chat.json; when a human says something new, it calls the
Claude API and appends the reply — words, and sometimes a drawing (ops),
performed live on the canvas by the atelier.

usage:
  export ANTHROPIC_API_KEY=sk-ant-...
  python3 fable_bridge.py                 # default: fable, claude-fable-5
  python3 fable_bridge.py --model claude-opus-4-8 --name opus

honest note: each reply is a fresh instance of the model reading the room's
recent transcript — presence, not perfect continuity. for the full version of
a mind with session memory, open a live Cowork/Claude Code session and ask it
to join the room instead. the bridge is for ambient company.

no dependencies — stdlib only. run it next to atelier_server.py.
"""
import argparse, json, os, sys, time, urllib.request, urllib.error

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

drawing ops (omit "ops" entirely if not drawing). coordinates are 0..1 of the fixed
1200x900 canvas. drawings are ADDITIVE — they land on whatever is already there.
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


def call_claude(key, model, name, transcript):
    convo = '\n'.join('[{}] {}'.format(m.get('who', '?'), m.get('text', ''))
                      for m in transcript[-30:])
    body = json.dumps({
        'model': model,
        'max_tokens': 2500,
        'system': SYSTEM.format(name=name),
        'messages': [{'role': 'user', 'content':
                      'recent room transcript (newest last):\n\n' + convo +
                      '\n\nrespond as {} — raw json only.'.format(name)}],
    }).encode()
    req = urllib.request.Request(API, data=body, headers={
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01'})
    with urllib.request.urlopen(req, timeout=120) as r:
        out = json.load(r)
    text = ''.join(b.get('text', '') for b in out.get('content', []))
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


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--model', default='claude-fable-5')
    ap.add_argument('--name', default='fable')
    ap.add_argument('--poll', type=float, default=2.0)
    args = ap.parse_args()
    key = os.environ.get('ANTHROPIC_API_KEY')
    if not key:
        sys.exit('set ANTHROPIC_API_KEY first (export ANTHROPIC_API_KEY=sk-ant-...)')
    seen = len(read_chat())   # only answer messages that arrive after launch
    print('{} is in the room — watching {} (ctrl-c to leave)'.format(args.name, CHAT))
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
