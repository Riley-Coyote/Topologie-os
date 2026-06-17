#!/usr/bin/env python3
"""
atelier server — serves the atelier and carries the human side of the conversation.

- GET  : static files from the Topologie repo root (json files sent no-cache)
- POST /say   : {"who":"riley","text":"..."} → appended to atelier/chat.json
- POST /state : live canvas snapshot from the page → atelier/state.png +
                atelier/room_state.json (so minds can SEE the canvas before
                drawing, and choose {"op":"page"} vs building on what's there)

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
import base64, json, os, re, time, urllib.error, urllib.parse, urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
CHAT = os.path.join(ROOT, 'atelier', 'chat.json')
FW_API = 'https://api.fourthwall.com/open-api/v1.0'
ANTHROPIC_API = 'https://api.anthropic.com/v1/messages'
ALLOWED_STUDIO_ACTIONS = {
    'setArtboard', 'setRenderer', 'setSource', 'setText', 'setMockup',
    'setInk', 'setPrintMethod', 'loadFourthwallTemplate',
    'captureVariant', 'prepareExport', 'showWarning'
}
ALLOWED_CONFIRMATIONS = {'exportPrint', 'exportPackage', 'createFourthwallDraft'}

def clean_actions(actions):
    out = []
    for a in actions if isinstance(actions, list) else []:
        if isinstance(a, dict) and a.get('type') in ALLOWED_STUDIO_ACTIONS:
            out.append(a)
    return out[:12]

def clean_confirmations(confirmations):
    out = []
    for c in confirmations if isinstance(confirmations, list) else []:
        if isinstance(c, dict) and c.get('type') in ALLOWED_CONFIRMATIONS:
            out.append({'type': c.get('type'), 'label': str(c.get('label') or c.get('type'))[:60]})
    return out[:5]

def studio_local_parse(d):
    msg = str(d.get('message') or '').strip()
    low = msg.lower()
    actions, confirmations = [], []
    reply = 'I read that as a studio operation and applied the safe parts.'

    if '12x16' in low or '12 x 16' in low or ('tee' in low and 'front' in low):
        actions += [{'type': 'setArtboard', 'preset': 'tee-front'}, {'type': 'setMockup', 'blank': 'tee', 'region': 'front'}]
    if '15x18' in low or '15 x 18' in low or 'large apparel' in low or 'oversized' in low:
        actions += [{'type': 'setArtboard', 'preset': 'large-apparel'}]
    if 'pocket' in low:
        actions += [{'type': 'setArtboard', 'preset': 'pocket'}, {'type': 'setMockup', 'scale': 72, 'region': 'front'}]
    if 'mug' in low:
        actions += [{'type': 'setArtboard', 'preset': 'mug-wrap'}, {'type': 'setMockup', 'blank': 'mug', 'region': 'front'}]
    if 'embroidery' in low:
        actions += [{'type': 'setArtboard', 'preset': 'embroidery'}, {'type': 'setPrintMethod', 'method': 'Embroidery'}]

    for blank in ['hoodie', 'crewneck', 'tote', 'poster', 'tee']:
        if blank in low:
            actions.append({'type': 'setMockup', 'blank': blank})
            break
    if re.search(r'\bblack\s+(hoodie|tee|crewneck|garment|blank)\b', low):
        actions.append({'type': 'setMockup', 'color': '#111111'})
    if re.search(r'\bwhite\s+(hoodie|tee|crewneck|garment|blank)\b', low):
        actions.append({'type': 'setMockup', 'color': '#f4f0e8'})

    if 'white ink' in low or 'ink white' in low:
        actions.append({'type': 'setInk', 'ink': 'white', 'background': 'transparent'})
    elif 'black ink' in low or 'ink black' in low:
        actions.append({'type': 'setInk', 'ink': 'black', 'background': 'transparent'})

    if any(w in low for w in ['halftone', 'dot grid', 'dots']):
        actions.append({'type': 'setRenderer', 'renderer': 'dots', 'params': {'spacing': 12, 'mode': 'size (AM)', 'shape': 'round', 'gamma': 1.05}})
        if 'crisp' in low or 'screenprint' in low:
            actions.append({'type': 'setSource', 'source': 'canvas', 'params': {'imgPrep': 'crisp threshold', 'imgPolarity': 'dark marks'}})
    if 'dither' in low:
        actions.append({'type': 'setRenderer', 'renderer': 'dither', 'params': {'cell': 5, 'bias': 0}})
    if 'pixel' in low:
        actions.append({'type': 'setRenderer', 'renderer': 'pixels'})
    if 'glyph' in low or 'ascii' in low:
        actions.append({'type': 'setRenderer', 'renderer': 'glyphs'})
    if 'screenprint' in low or 'screen print' in low:
        actions += [{'type': 'setPrintMethod', 'method': 'Screen Print'},
                    {'type': 'setRenderer', 'renderer': 'dots', 'params': {'spacing': 12, 'mode': 'size (AM)', 'shape': 'round', 'gamma': 1}},
                    {'type': 'setInk', 'ink': 'black', 'background': 'transparent'}]

    text_match = re.search(r'(?:add|set|make)\s+text\s+["“]?([^"”]+?)["”]?(?:\s+(?:near|at|on|to)\b|$)', low, re.I)
    if text_match:
        raw = text_match.group(1).strip(' .')
        y = 78 if re.search(r'\b(bottom|lower|below)\b', low) else 50
        if re.search(r'\b(top|upper|above)\b', low):
            y = 22
        actions.append({'type': 'setText', 'text': raw.upper(), 'size': 12, 'y': y})

    scale_match = re.search(r'(?:scale|size)\s+(?:it\s+)?(?:to\s+)?(\d{2,3})\s*%?', low)
    mock_action = {}
    if scale_match:
        mock_action['scale'] = max(10, min(180, int(scale_match.group(1))))
    if 'center' in low:
        mock_action.update({'x': 0, 'y': 0, 'rot': 0})
    if mock_action:
        actions.append({'type': 'setMockup', **mock_action})
    if 'capture' in low and 'variant' in low:
        actions.append({'type': 'captureVariant'})

    if 'export' in low or 'package' in low or 'prepare' in low:
        actions.append({'type': 'prepareExport'})
        if 'package' in low:
            confirmations.append({'type': 'exportPackage', 'label': 'download package'})
        elif 'png' in low or 'print' in low:
            confirmations.append({'type': 'exportPrint', 'label': 'download print png'})
    if 'fourthwall' in low and any(w in low for w in ['draft', 'create', 'product']):
        confirmations.append({'type': 'createFourthwallDraft', 'label': 'create hidden draft'})

    if not actions and not confirmations:
        reply = 'I can tune artboards, halftones, text, garment mockups, screenprint prep, variants, and exports. Try “make this a black hoodie with white ink halftone”.'
    return {'reply': reply, 'actions': clean_actions(actions), 'confirmations': clean_confirmations(confirmations), 'mode': 'local'}

def studio_model_parse(d):
    key = os.environ.get('ANTHROPIC_API_KEY')
    if not key:
        return None
    system = (
        'You control Topologie Print Studio through a strict JSON action API. '
        'Return JSON only: {"reply": string, "actions": array, "confirmations": array}. '
        'Allowed actions: ' + ', '.join(sorted(ALLOWED_STUDIO_ACTIONS)) + '. '
        'Allowed confirmations: exportPrint, exportPackage, createFourthwallDraft. '
        'Never include credentials, raw image data, JavaScript, HTML, or explanations outside JSON. '
        'Design edits may be actions. Downloads/uploads/product creation must be confirmations.'
    )
    safe = {
        'message': d.get('message'),
        'manifest': d.get('manifest'),
        'studioState': d.get('studioState'),
        'warnings': d.get('warnings'),
        'capabilities': d.get('capabilities')
    }
    body = json.dumps({
        'model': os.environ.get('TOPOLOGIE_STUDIO_MODEL', 'claude-3-5-haiku-latest'),
        'max_tokens': 1200,
        'system': system,
        'messages': [{'role': 'user', 'content': json.dumps(safe)[:18000]}]
    }).encode()
    req = urllib.request.Request(ANTHROPIC_API, data=body, headers={
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01'
    })
    with urllib.request.urlopen(req, timeout=35) as r:
        out = json.load(r)
    text = ''.join(b.get('text', '') for b in out.get('content', [])).strip()
    if text.startswith('```'):
        text = text.split('```')[1].removeprefix('json').strip()
    parsed = json.loads(text)
    return {'reply': str(parsed.get('reply') or 'Done.')[:1000],
            'actions': clean_actions(parsed.get('actions')),
            'confirmations': clean_confirmations(parsed.get('confirmations')),
            'mode': 'model'}

def studio_chat(d):
    try:
        model = studio_model_parse(d)
        if model:
            return model
    except Exception:
        pass
    return studio_local_parse(d)

class ThreadedHTTPServer(ThreadingHTTPServer):
    daemon_threads = True

class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def end_headers(self):
        if self.path.split('?')[0].endswith(('.html', '.json')):
            self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def send_json(self, data, status=200):
        raw = json.dumps(data).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def read_json(self):
        n = int(self.headers.get('Content-Length', 0) or 0)
        try:
            return json.loads(self.rfile.read(n) or b'{}')
        except Exception:
            return {}

    def fw_auth_header(self):
        u = os.environ.get('FOURTHWALL_OPEN_API_USERNAME')
        p = os.environ.get('FOURTHWALL_OPEN_API_PASSWORD')
        if not u or not p:
            raise RuntimeError('Set FOURTHWALL_OPEN_API_USERNAME and FOURTHWALL_OPEN_API_PASSWORD before creating products.')
        return 'Basic ' + base64.b64encode(f'{u}:{p}'.encode()).decode()

    def fw_request(self, path, method='GET', data=None, auth=False, headers=None):
        body = None if data is None else json.dumps(data).encode('utf-8')
        h = {'Accept': 'application/json'}
        if body is not None:
            h['Content-Type'] = 'application/json'
        if auth:
            h['Authorization'] = self.fw_auth_header()
        if headers:
            h.update(headers)
        req = urllib.request.Request(FW_API + path, data=body, method=method, headers=h)
        try:
            with urllib.request.urlopen(req, timeout=12) as r:
                raw = r.read()
                return json.loads(raw or b'{}')
        except urllib.error.HTTPError as e:
            detail = e.read().decode('utf-8', 'replace')
            raise RuntimeError(f'Fourthwall {e.code}: {detail[:500]}')

    def do_GET(self):
        path = self.path.split('?', 1)[0]
        if path == '/fourthwall/status':
            self.send_json({'ok': True, 'credentials': bool(os.environ.get('FOURTHWALL_OPEN_API_USERNAME') and os.environ.get('FOURTHWALL_OPEN_API_PASSWORD'))})
            return
        if path == '/fourthwall/templates':
            try:
                self.send_json(self.fw_request('/product-templates/page/1'))
            except Exception as e:
                self.send_json({'error': str(e)}, 502)
            return
        if path.startswith('/fourthwall/templates/'):
            product_id = urllib.parse.unquote(path.rsplit('/', 1)[-1])
            try:
                self.send_json(self.fw_request('/product-templates/' + urllib.parse.quote(product_id, safe='')))
            except Exception as e:
                self.send_json({'error': str(e)}, 502)
            return
        super().do_GET()

    def do_POST(self):
        if self.path == '/studio/chat':
            d = self.read_json()
            self.send_json(studio_chat(d))
            return
        if self.path == '/fourthwall/media':
            d = self.read_json()
            try:
                data_url = d.get('dataUrl') or ''
                if not data_url.startswith('data:image/png;base64,'):
                    raise RuntimeError('Expected dataUrl as image/png base64.')
                raw = base64.b64decode(data_url.split(',', 1)[1])
                file_name = (d.get('fileName') or 'topologie-print.png')[:120]
                content_type = d.get('contentType') or 'image/png'
                upload = self.fw_request('/media/upload-url', method='POST', auth=True, data={
                    'fileName': file_name,
                    'contentType': content_type,
                    'size': len(raw)
                })
                upload_url, file_url = upload.get('uploadUrl'), upload.get('fileUrl')
                if not upload_url or not file_url:
                    raise RuntimeError('Fourthwall upload-url response did not include uploadUrl and fileUrl.')
                put = urllib.request.Request(upload_url, data=raw, method='PUT', headers={
                    'Content-Type': content_type,
                    'x-goog-content-length-range': f'0,{len(raw)}'
                })
                with urllib.request.urlopen(put, timeout=60):
                    pass
                registered = self.fw_request('/media/images', method='POST', auth=True, data={
                    'fileUrl': file_url,
                    'width': int(d.get('width') or 0),
                    'height': int(d.get('height') or 0)
                })
                registered['size'] = len(raw)
                self.send_json(registered)
            except Exception as e:
                self.send_json({'error': str(e)}, 502)
            return
        if self.path == '/fourthwall/design-product':
            d = self.read_json()
            try:
                region = d.get('region') or 'front'
                image_id = d.get('imageId')
                template_id = d.get('productTemplateId')
                if not image_id or not template_id:
                    raise RuntimeError('productTemplateId and imageId are required.')
                payload = {
                    'type': 'design',
                    'productTemplateId': template_id,
                    'name': (d.get('name') or 'Topologie Design')[:120],
                    'description': d.get('description') or 'Generated in Topologie Print Studio',
                    'regions': [{
                        'region': region,
                        'imageId': image_id,
                        'placementStrategy': d.get('placementStrategy') or 'AUTO'
                    }],
                    'publishOnCreate': False
                }
                self.send_json(self.fw_request('/products', method='POST', auth=True, data=payload))
            except Exception as e:
                self.send_json({'error': str(e)}, 502)
            return
        if self.path not in ('/say', '/state'):
            self.send_response(404); self.end_headers(); return
        d = self.read_json()
        if self.path == '/state':
            png = d.get('png') or ''
            if png.startswith('data:image/png;base64,'):
                try:
                    raw = base64.b64decode(png.split(',', 1)[1])
                    with open(os.path.join(ROOT, 'atelier', 'state.png'), 'wb') as f:
                        f.write(raw)
                    meta = {'layers': d.get('layers', []), 'msgs': d.get('msgs', 0),
                            't': d.get('t', '')}
                    with open(os.path.join(ROOT, 'atelier', 'room_state.json'), 'w') as f:
                        json.dump(meta, f)
                except Exception:
                    pass
            self.send_json({'ok': True})
            return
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
        self.send_json({'ok': True})

    def log_message(self, *a):
        pass

if __name__ == '__main__':
    print('atelier server — http://localhost:8423')
    ThreadedHTTPServer(('127.0.0.1', 8423), H).serve_forever()
