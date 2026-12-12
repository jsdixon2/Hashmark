// v224 injury push alerts (owner 2026-12-12, improvement #5). Opt-in from the app's Notifications settings.
// Stored per device (private bucket ERR, push/s/<hash>.json): the browser's push endpoint + the Sleeper player ids on the
// user's rosters. No username, league or team. Removed when the user turns alerts off or the push service says the
// endpoint is gone (404/410).
// Every cron minute: if the shared injury feed (DATA sleeper/injuries.json, written by injury-feed.yml) changed since the
// last check, find status changes to Out / Doubtful / IR / PUP / Suspended newer than the last processed feed time, and
// send an EMPTY push (no payload, so no encryption) to each device that rosters one of those players. The app's service
// worker then reads the feed itself and shows "Player: Out". VAPID key pair: generated here on first use, private half
// kept in ERR push/vapid.json (never served), public half at GET /push/key.
const BAD = /^(Out|Doubtful|IR|PUP|Sus|NFI)/i;
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|web\.push\.apple\.com|notify\.windows\.com|push\.apple\.com)$/i;
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const enc = s => new TextEncoder().encode(s);
async function sha(s) { return b64u(await crypto.subtle.digest("SHA-256", enc(s))).slice(0, 24); }
async function vapid(env) {
  const o = await env.ERR.get("push/vapid.json");
  if (o) return o.json();
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const priv = await crypto.subtle.exportKey("jwk", kp.privateKey), pub = b64u(await crypto.subtle.exportKey("raw", kp.publicKey));
  const v = { priv, pub, t: new Date().toISOString() };
  await env.ERR.put("push/vapid.json", JSON.stringify(v));
  return v;
}
async function jwt(v, aud) {
  const key = await crypto.subtle.importKey("jwk", v.priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const h = b64u(enc(JSON.stringify({ typ: "JWT", alg: "ES256" }))), c = b64u(enc(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "mailto:legal@hashmarkff.com" })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc(h + "." + c));
  return h + "." + c + "." + b64u(sig);
}
async function sendPush(v, endpoint, urgent) {
  const u = new URL(endpoint);
  const r = await fetch(endpoint, { method: "POST", headers: { TTL: "3600", Urgency: urgent ? "high" : "normal", "Content-Length": "0",
    Authorization: `vapid t=${await jwt(v, u.origin)}, k=${v.pub}` } });
  return r.status;
}
export async function handlePush(req, env, CORS) {
  const u = new URL(req.url);
  if (!u.pathname.startsWith("/push/")) return null;
  const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "content-type": "application/json", "cache-control": "no-store" } });
  if (req.method === "GET" && u.pathname === "/push/key") { const v = await vapid(env); return J({ k: v.pub }); }
  if (u.pathname !== "/push/sub") return J({ error: "not found" }, 404);
  let d; try { d = JSON.parse((await req.text()).slice(0, 20000)); } catch (e) { return J({ error: "bad json" }, 400); }
  const ep = String(d && d.endpoint || "");
  let host = ""; try { const x = new URL(ep); host = x.protocol === "https:" ? x.hostname : ""; } catch (e) {}
  if (!host || !PUSH_HOSTS.test(host)) return J({ error: "unsupported push service" }, 400);
  const k = "push/s/" + await sha(ep) + ".json";
  if (req.method === "DELETE") { await env.ERR.delete(k); return J({ ok: true }); }
  if (req.method !== "POST") return J({ error: "method" }, 405);
  const ids = [...new Set((Array.isArray(d.ids) ? d.ids : []).map(String).filter(x => /^[0-9A-Z]{1,8}$/.test(x)))].slice(0, 400);
  await env.ERR.put(k, JSON.stringify({ e: ep, ids, t: new Date().toISOString() }));
  return J({ ok: true, n: ids.length });
}
export async function pushRun(env) {
  const head = await env.DATA.head("sleeper/injuries.json");
  if (!head) return { push: "no feed" };
  const stO = await env.ERR.get("push/state.json"), st = stO ? await stO.json() : { up: "", last: 0, pend: [] };
  const up = head.uploaded.toISOString();
  let fresh = [];
  const changed = up !== st.up;
  if (changed) {
    const f = await (await env.DATA.get("sleeper/injuries.json")).json();
    const chg = (f.chg || []).filter(c => c && c[7] === "s" && +c[0] > +st.last && BAD.test(String(c[6] || "")));
    if (!st.up) { st.up = up; st.last = f.built || 0; await env.ERR.put("push/state.json", JSON.stringify(st)); return { push: "first run" }; }  // start from now
    st.up = up; st.last = Math.max(+st.last || 0, +f.built || 0);
    if (chg.length) {
      const ids = new Set(chg.map(c => String(c[1])));
      const L = await env.ERR.list({ prefix: "push/s/", limit: 1000 });
      for (const o of L.objects) { const s = await (await env.ERR.get(o.key)).json(); if ((s.ids || []).some(x => ids.has(String(x)))) fresh.push(o.key); }
    }
  }
  const queue = [...new Set([...(st.pend || []), ...fresh])], now = queue.slice(0, 25);
  st.pend = queue.slice(25);
  let sent = 0, gone = 0, fail = 0;
  if (now.length) {
    const v = await vapid(env);
    for (const k of now) {
      const o = await env.ERR.get(k); if (!o) continue; const s = await o.json();
      try { const code = await sendPush(v, s.e, true); if (code === 404 || code === 410) { await env.ERR.delete(k); gone++; } else if (code >= 200 && code < 300) sent++; else fail++; } catch (e) { fail++; }
    }
  }
  if (changed || now.length) await env.ERR.put("push/state.json", JSON.stringify(st));
  return { push: { sent, gone, fail, queued: st.pend.length } };
}
