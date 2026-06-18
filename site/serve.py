#!/usr/bin/env python3
"""
Topologie dev server: no-cache static files + a Fourthwall storefront proxy.

The Fourthwall storefront token stays here (server-side); the browser only ever
talks to our local /api/* endpoints, never to Fourthwall directly. This file and
any dotfiles are blocked from static serving so the token can't leak.

Run:  python3 serve.py   →  http://127.0.0.1:8211/
"""
import functools, http.server, json, os, urllib.request, urllib.error

PORT = 8211
DIR = os.path.dirname(os.path.abspath(__file__))
FW = "https://storefront-api.fourthwall.com/v1"


def _load_env():
    """Load KEY=VALUE lines from a local, gitignored .env so the token never lives in source."""
    p = os.path.join(DIR, ".env")
    if not os.path.exists(p):
        return
    with open(p) as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


_load_env()
# Fourthwall storefront token (read-only product/cart data). Sourced ONLY from the environment
# or a gitignored site/.env — never committed. The static site works without it; only the shop needs it.
TOKEN = os.environ.get("FOURTHWALL_STOREFRONT_TOKEN", "")
CHECKOUT_DOMAIN = "topologie-shop.fourthwall.com"
BLOCK = ("serve.py", ".env")


UA = "Mozilla/5.0 (Macintosh; Topologie dev proxy)"


def fw_get(path):
    sep = "&" if "?" in path else "?"
    url = f"{FW}{path}{sep}storefront_token={TOKEN}"
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=12) as r:
        return json.loads(r.read().decode())


def fw_post(path, body):
    sep = "&" if "?" in path else "?"
    url = f"{FW}{path}{sep}storefront_token={TOKEN}"
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST",
                                 headers={"Content-Type": "application/json", "User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=12) as r:
        return json.loads(r.read().decode())


def all_products():
    """Fetch every product in the 'all' collection across pages."""
    out, page = [], 0
    while True:
        d = fw_get(f"/collections/all/products?page={page}&size=50")
        out.extend(d.get("results", []))
        pg = d.get("paging", {})
        if not pg.get("hasNextPage") or page > 20:
            break
        page += 1
    return out


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _json(self, obj, code=200):
        payload = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()   # adds Cache-Control: no-store
        self.wfile.write(payload)

    def do_GET(self):
        if self.path.startswith("/api/shop/products"):
            try:
                self._json({"products": all_products(), "checkoutDomain": CHECKOUT_DOMAIN})
            except Exception as e:
                self._json({"error": str(e)}, 502)
            return
        # block sensitive files from static serving
        base = os.path.basename(self.path.split("?")[0])
        if base in BLOCK or base.startswith(".") or base.endswith(".py"):
            self.send_error(404); return
        super().do_GET()

    def do_POST(self):
        if self.path.startswith("/api/shop/cart"):
            try:
                n = int(self.headers.get("Content-Length", 0))
                body = json.loads(self.rfile.read(n) or b"{}")
                cart = fw_post("/carts", body)
                self._json({"id": cart.get("id"), "checkoutUrl":
                            f"https://{CHECKOUT_DOMAIN}/checkout/?cartId={cart.get('id')}&cartCurrency=USD"})
            except Exception as e:
                self._json({"error": str(e)}, 502)
            return
        self.send_error(404)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, max-age=0")
        super().end_headers()

    def log_message(self, *a):
        pass


http.server.ThreadingHTTPServer.allow_reuse_address = True
with http.server.ThreadingHTTPServer(("127.0.0.1", PORT), functools.partial(Handler, directory=DIR)) as httpd:
    print(f"Topologie -> http://127.0.0.1:{PORT}/  (no-cache, threaded, +Fourthwall proxy)", flush=True)
    if not TOKEN:
        print("  ! FOURTHWALL_STOREFRONT_TOKEN not set (site/.env or env) — shop API disabled; static site works.", flush=True)
    httpd.serve_forever()
