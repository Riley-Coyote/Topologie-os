#!/usr/bin/env python3
"""
Build a single self-contained Topologie HTML page.

The standalone file is generated from the modular site sources and the generated
public data spine in site/api/. It does not read /tmp and it does not embed any
Fourthwall token. Checkout requests resolve to Fourthwall product URLs.
"""
from __future__ import annotations

import json
import os
from pathlib import Path
import re


HERE = Path(__file__).resolve().parent
OUT = HERE / "topologie-standalone.html"
API_FILES = [
    "museum.json",
    "artists.json",
    "dispatches.json",
    "products.json",
    "experiences.json",
    "galleries.json",
    "community.json",
    "collections.json",
    "site-manifest.json",
    "museum-missing-sources.json",
    "catalog.json",
]


def read(rel: str) -> str:
    return (HERE / rel).read_text(encoding="utf-8")


def safe_script(value: str) -> str:
    return value.replace("</", "<\\/").replace("<!--", "<\\!--")


def load_api() -> dict:
    api = {}
    for name in API_FILES:
        path = HERE / "api" / name
        if not path.exists():
            raise SystemExit(f"Missing generated API file: {path}. Run python3 site/generate_site_data.py first.")
        api[name] = json.loads(path.read_text(encoding="utf-8"))
    return api


def load_art(api: dict) -> dict:
    art = {}
    for piece in api["museum.json"].get("pieces", []):
        art_path = piece.get("art_path")
        if not art_path:
            continue
        path = HERE / art_path
        if path.exists():
            art[art_path] = path.read_text(encoding="utf-8")
    return art


def variant_checkout_map(products: dict) -> dict:
    out = {}
    checkout_domain = products.get("checkoutDomain", "topologie-shop.fourthwall.com")
    for product in products.get("products", []):
        checkout = product.get("checkoutUrl")
        if not checkout and product.get("slug"):
            checkout = f"https://{checkout_domain}/products/{product['slug']}"
        for variant in product.get("variants") or []:
            if variant.get("id") and checkout:
                out[variant["id"]] = checkout
    return out


html = read("index.html")
css = read("css/style.css")
braille = read("js/braille.js")
main = read("js/main.js")
api = load_api()
art = load_art(api)
variant_map = variant_checkout_map(api["products.json"])

embed = {
    "api": api,
    "art": art,
    "variantCheckout": variant_map,
}

shim = (
    "<script>\n"
    "/* Topologie standalone: serve generated API snapshots and source-backed Museum art from the document itself. */\n"
    "window.__TOPOLOGIE_EMBED = " + safe_script(json.dumps(embed, ensure_ascii=False)) + ";\n"
    "(function(){\n"
    "  var E = window.__TOPOLOGIE_EMBED, orig = window.fetch ? window.fetch.bind(window) : null;\n"
    "  try { document.documentElement.setAttribute('data-standalone-embed', 'true'); } catch(e) {}\n"
    "  function J(o){ return Promise.resolve(new Response(JSON.stringify(o), {status:200, headers:{'Content-Type':'application/json'}})); }\n"
    "  function T(s){ return Promise.resolve(new Response(s, {status:200, headers:{'Content-Type':'text/plain; charset=utf-8'}})); }\n"
    "  window.fetch = function(url, opts){\n"
    "    try {\n"
    "      var u = String((url && url.url) || url || '');\n"
    "      var clean = u.replace(/^https?:\\/\\/[^/]+\\//, '/').replace(/^\\.\\//, '');\n"
    "      var apiMatch = clean.match(/\\/?api\\/([^?#]+\\.json)/);\n"
    "      if (apiMatch && E.api[apiMatch[1]]) return J(E.api[apiMatch[1]]);\n"
    "      if (clean.indexOf('/api/shop/products') !== -1) return J(E.api['products.json']);\n"
    "      var artKey = clean.replace(/^\\//, '');\n"
    "      if (E.art[artKey] != null) return T(E.art[artKey]);\n"
    "      if (clean.indexOf('/api/shop/cart') !== -1) {\n"
    "        var checkout = 'https://' + (E.api['products.json'].checkoutDomain || 'topologie-shop.fourthwall.com');\n"
    "        try {\n"
    "          var body = JSON.parse((opts && opts.body) || '{}');\n"
    "          var vid = body.items && body.items[0] && body.items[0].variantId;\n"
    "          checkout = E.variantCheckout[vid] || checkout;\n"
    "        } catch(e) {}\n"
    "        return J({ id: null, checkoutUrl: checkout });\n"
    "      }\n"
    "    } catch(e) {}\n"
    "    return orig ? orig(url, opts) : Promise.reject(new Error('offline'));\n"
    "  };\n"
    "})();\n"
    "</script>"
)

css_repl = "<style>\n" + css + "\n</style>"
html, n_css = re.subn(r'<link[^>]*href="css/style\.css[^"]*"[^>]*>', lambda _: css_repl, html)
if n_css != 1:
    raise SystemExit(f"CSS link replace count = {n_css}")

braille_repl = shim + "\n<script>\n" + braille + "\n</script>"
html, n_braille = re.subn(r'<script[^>]*src="js/braille\.js[^"]*"></script>', lambda _: braille_repl, html)
if n_braille != 1:
    raise SystemExit(f"braille script replace count = {n_braille}")

main_repl = "<script>\n" + main + "\n</script>"
html, n_main = re.subn(r'<script[^>]*src="js/main\.js[^"]*"></script>', lambda _: main_repl, html)
if n_main != 1:
    raise SystemExit(f"main script replace count = {n_main}")

OUT.write_text(html, encoding="utf-8")

print("wrote", OUT)
print("  size:", f"{OUT.stat().st_size:,}", "bytes")
print("  api files:", len(api))
print("  museum records:", len(api["museum.json"].get("pieces", [])))
print("  source-backed art embedded:", len(art))
print("  shop products:", len(api["products.json"].get("products", [])))
print("  variant checkout links:", len(variant_map))
