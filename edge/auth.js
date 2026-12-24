// Email sign-in (magic link) for Hashmark: BUILT BUT OFF. Hashmark signs people in with their Sleeper username only.
// Nothing here runs unless the Worker has AUTH_ENABLED="1" plus the bindings below; until then every /auth/* path is 404.
//
// Turning it on later (see docs/email-signin.md):
//   - KV namespace bound as USERS (accounts, one-time codes, rate limits)
//   - secret AUTH_SECRET (signs session tokens; 32+ random bytes)
//   - secret MAIL_KEY + var MAIL_FROM (an email API such as Resend; free tier covers launch volume)
//   - var APP_ORIGIN = "https://hashmarkff.com"
//
// Flow: POST /auth/start {email} -> a 6-digit code and a one-tap link are emailed (15 min, single use, stored hashed)
//       POST /auth/verify {email, code} or {link} -> session token (30 days, HMAC-signed, no server session table)
//       GET  /auth/me (Bearer) -> {email, sleeper, settings}
//       PUT  /auth/me (Bearer) {sleeper?, settings?} -> saves what the app syncs (username + small settings only)
//       DELETE /auth/me (Bearer) -> deletes the account (the privacy policy's "erase" for server data)
//       POST /auth/signout-all (Bearer) -> every token issued so far stops working (session version bump)
// Hardening (audit 2026-12-24): tokens carry the account's session version (revocable); malformed tokens are a plain
// 401; /auth/verify is limited per IP; with TURNSTILE_SECRET set, /auth/start needs a Cloudflare Turnstile token
// ({turnstile}) so the endpoint can't be used to email-bomb people. Keep the app's token in memory or the iOS
// Keychain, not localStorage.
// Stored per account: email (lower-case), Sleeper username, settings JSON (<= 8 KB), created/updated times. Nothing else.

const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
async function sha256(s) { return b64u(await crypto.subtle.digest("SHA-256", enc.encode(s))); }
async function hmacKey(secret) { return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]); }
async function sign(payload, secret) {
  const body = b64u(enc.encode(JSON.stringify(payload)));
  const sig = b64u(await crypto.subtle.sign("HMAC", await hmacKey(secret), enc.encode(body)));
  return body + "." + sig;
}
async function verifyToken(tok, secret) {
  try {
    const [body, sig, extra] = String(tok || "").split(".");
    if (!body || !sig || extra !== undefined) return null;
    const ok = await crypto.subtle.verify("HMAC", await hmacKey(secret), fromB64u(sig), enc.encode(body));
    if (!ok) return null;
    const p = JSON.parse(new TextDecoder().decode(fromB64u(body)));
    return p && typeof p.uk === "string" && p.exp > Date.now() ? p : null;
  } catch (e) { return null; }  // malformed base64 / JSON: signed out, never a 500
}
async function turnstileOk(env, token, ip) {
  if (!env.TURNSTILE_SECRET) return true;  // not configured: off
  if (!token) return false;
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST",
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(token).slice(0, 2048), remoteip: ip }) });
    return !!(await r.json()).success;
  } catch (e) { return false; }
}
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;
const SLEEPER = /^[\w.-]{1,40}$/;
const json = (o, status = 200, h = {}) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", ...h } });

async function limited(env, key, max, windowSec) {  // simple fixed-window rate limit in KV
  const k = `rl:${key}:${Math.floor(Date.now() / 1000 / windowSec)}`;
  const n = +(await env.USERS.get(k)) || 0;
  if (n >= max) return true;
  await env.USERS.put(k, String(n + 1), { expirationTtl: windowSec + 60 });
  return false;
}

async function sendMail(env, to, code, link) {
  if (env.MAIL_TEST) { env.MAIL_TEST.push({ to, code, link }); return true; }  // tests
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { authorization: `Bearer ${env.MAIL_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM, to, subject: `Your hashmark sign-in code: ${code}`,
      text: `Your hashmark code is ${code}. It works for 15 minutes.\n\nOr tap to sign in: ${link}\n\nIf you didn't ask for this, ignore this email.` }) });
  return r.ok;
}

export async function handleAuth(req, env, cors) {
  const u = new URL(req.url);
  if (!u.pathname.startsWith("/auth/")) return null;
  if (env.AUTH_ENABLED !== "1" || !env.USERS || !env.AUTH_SECRET) return new Response("not found", { status: 404, headers: cors });
  const ip = req.headers.get("cf-connecting-ip") || "0";
  const H = { ...cors, "cache-control": "no-store" };
  let body = {};
  if (req.method === "POST" || req.method === "PUT") { try { body = JSON.parse((await req.text()).slice(0, 10000) || "{}"); } catch (e) { return json({ error: "bad json" }, 400, H); } }

  if (u.pathname === "/auth/start" && req.method === "POST") {
    const email = String(body.email || "").trim().toLowerCase();
    if (!EMAIL.test(email)) return json({ error: "Enter a valid email address." }, 400, H);
    if (!(await turnstileOk(env, body.turnstile, ip))) return json({ error: "Please confirm you're not a robot." }, 403, H);
    if (await limited(env, "ip:" + ip, 10, 3600) || await limited(env, "em:" + await sha256(email), 5, 3600)) return json({ error: "Too many tries. Wait a bit and try again." }, 429, H);
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, "0");
    const nonce = [...crypto.getRandomValues(new Uint8Array(24))].map(x => x.toString(16).padStart(2, "0")).join("");  // hex: the link is #signin-<email>-<nonce>, so no "-" inside
    await env.USERS.put("otp:" + await sha256(email), JSON.stringify({ code: await sha256(code + email), nonce: await sha256(nonce), tries: 0 }), { expirationTtl: 900 });
    const link = `${env.APP_ORIGIN || "https://hashmarkff.com"}/#signin-${encodeURIComponent(email)}-${nonce}`;
    if (!(await sendMail(env, email, code, link))) return json({ error: "Couldn't send the email. Try again." }, 502, H);
    return json({ ok: true }, 200, H);  // same answer whether or not an account exists
  }

  if (u.pathname === "/auth/verify" && req.method === "POST") {
    if (await limited(env, "vip:" + ip, 30, 3600)) return json({ error: "Too many tries. Wait a bit and try again." }, 429, H);
    const email = String(body.email || "").trim().toLowerCase();
    const k = "otp:" + await sha256(email), raw = await env.USERS.get(k);
    if (!raw) return json({ error: "That code expired. Ask for a new one." }, 400, H);
    const o = JSON.parse(raw);
    const good = (body.code && (await sha256(String(body.code) + email)) === o.code) || (body.link && (await sha256(String(body.link))) === o.nonce);
    if (!good) {
      o.tries++; if (o.tries >= 5) await env.USERS.delete(k); else await env.USERS.put(k, JSON.stringify(o), { expirationTtl: 900 });
      return json({ error: "That code didn't match." }, 400, H);
    }
    await env.USERS.delete(k);
    const uk = "user:" + await sha256(email);
    const acct = JSON.parse((await env.USERS.get(uk)) || "null") || { email, sleeper: "", settings: {}, created: Date.now() };
    acct.seen = Date.now(); await env.USERS.put(uk, JSON.stringify(acct));
    return json({ token: await sign({ uk, sv: acct.sv || 0, exp: Date.now() + 30 * 864e5 }, env.AUTH_SECRET), email }, 200, H);
  }

  if (u.pathname === "/auth/me" || u.pathname === "/auth/signout-all") {
    const p = await verifyToken((req.headers.get("authorization") || "").replace(/^Bearer /, ""), env.AUTH_SECRET);
    if (!p) return json({ error: "Signed out." }, 401, H);
    const acct = JSON.parse((await env.USERS.get(p.uk)) || "null");
    if (!acct) return json({ error: "No account." }, 404, H);
    if ((p.sv || 0) !== (acct.sv || 0)) return json({ error: "Signed out." }, 401, H);  // revoked by signout-all
    if (u.pathname === "/auth/signout-all") {
      if (req.method !== "POST") return json({ error: "not found" }, 404, H);
      acct.sv = (acct.sv || 0) + 1; acct.updated = Date.now(); await env.USERS.put(p.uk, JSON.stringify(acct));
      return json({ ok: true }, 200, H);
    }
    if (req.method === "GET") return json({ email: acct.email, sleeper: acct.sleeper, settings: acct.settings }, 200, H);
    if (req.method === "PUT") {
      if (body.sleeper !== undefined) { const s = String(body.sleeper).trim(); if (s && !SLEEPER.test(s)) return json({ error: "bad username" }, 400, H); acct.sleeper = s; }
      if (body.settings !== undefined) { const t = JSON.stringify(body.settings || {}); if (t.length > 8192) return json({ error: "settings too large" }, 413, H); acct.settings = body.settings || {}; }
      acct.updated = Date.now(); await env.USERS.put(p.uk, JSON.stringify(acct));
      return json({ ok: true }, 200, H);
    }
    if (req.method === "DELETE") { await env.USERS.delete(p.uk); return json({ ok: true, deleted: true }, 200, H); }
  }
  return json({ error: "not found" }, 404, H);
}
