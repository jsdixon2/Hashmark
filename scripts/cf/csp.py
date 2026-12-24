#!/usr/bin/env python3
"""Security headers for the Cloudflare Pages site (audit 2026-12-24), run by cf-deploy.yml after dist/ is built.
Adds to the "/*" block of dist/_headers: a Content-Security-Policy whose script-src allows ONLY the inline scripts in
dist/index.html, by SHA-256 hash (the app has two inline scripts and no inline event handlers, so an injected
<script> or onerror= never runs even if an escaping bug slips through), frame protection and HSTS.
If the app ever fetches a new host, add it to CONNECT; a new inline script is picked up automatically.
Usage: python3 scripts/cf/csp.py dist   (prints the policy)"""
import base64, hashlib, re, sys
D = sys.argv[1] if len(sys.argv) > 1 else "dist"
CONNECT = ["'self'", "https://api.sleeper.app", "https://data.hashmarkff.com", "https://cdn.hashmarkff.com", "https://site.api.espn.com",
           "https://cloudflareinsights.com"]
# Cloudflare Web Analytics (injected by Cloudflare at the edge for browsers; found in the audit). Allowed so the policy
# changes nothing about what the site does today. If it is switched off in the Cloudflare dashboard, remove both entries.
CF_BEACON = "https://static.cloudflareinsights.com"
html = open(f"{D}/index.html", encoding="utf-8").read()
bodies = re.findall(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", html, re.S)
assert bodies, "no inline scripts found"
hashes = ["'sha256-" + base64.b64encode(hashlib.sha256(b.encode("utf-8")).digest()).decode() + "'" for b in bodies]
csp = "; ".join([
    "default-src 'self'",
    "script-src 'self' " + " ".join(hashes) + " " + CF_BEACON,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src " + " ".join(CONNECT),
    "worker-src 'self'", "manifest-src 'self'", "media-src 'self' blob:",
    "object-src 'none'", "frame-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'",
    "upgrade-insecure-requests"])
extra = (f"  Content-Security-Policy: {csp}\n  X-Frame-Options: DENY\n"
         "  Strict-Transport-Security: max-age=31536000; includeSubDomains\n  Cross-Origin-Opener-Policy: same-origin\n")
p = f"{D}/_headers"; h = open(p).read()
assert h.startswith("/*\n"), "_headers must start with the /* block"
open(p, "w").write("/*\n" + extra + h[3:])
print(f"{len(bodies)} inline scripts hashed\n{csp}")
