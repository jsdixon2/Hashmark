// node edge/auth.test.mjs : exercises the dormant email sign-in with a fake KV and a fake mailbox.
import { handleAuth } from "./auth.js";
import assert from "node:assert";
const kv = new Map();
const USERS = { get: async (k) => kv.has(k) ? kv.get(k) : null, put: async (k, v) => { kv.set(k, v); }, delete: async (k) => { kv.delete(k); } };
const mail = [];
const on = { AUTH_ENABLED: "1", USERS, AUTH_SECRET: "test-secret-0123456789abcdef0123456789", MAIL_TEST: mail, APP_ORIGIN: "https://hashmarkff.com" };
const call = (env, method, path, body, tok) => handleAuth(new Request("https://data.hashmarkff.com" + path, { method, headers: { "content-type": "application/json", ...(tok ? { authorization: "Bearer " + tok } : {}) }, body: body ? JSON.stringify(body) : undefined }), env, {});
// off by default
assert.equal((await call({}, "POST", "/auth/start", { email: "a@b.co" })).status, 404);
assert.equal(await handleAuth(new Request("https://data.hashmarkff.com/sleeper/state/nfl"), on, {}), null);
// start -> email with a code
assert.equal((await call(on, "POST", "/auth/start", { email: "nope" })).status, 400);
let r = await call(on, "POST", "/auth/start", { email: "GM@Example.com" }); assert.equal(r.status, 200);
assert.equal(mail.length, 1); assert.match(mail[0].code, /^\d{6}$/); assert.equal(mail[0].to, "gm@example.com");
assert.ok(![...kv.values()].some(v => v.includes(mail[0].code)), "code stored in plain text");
// wrong code, then right code
assert.equal((await call(on, "POST", "/auth/verify", { email: "gm@example.com", code: "000000" === mail[0].code ? "111111" : "000000" })).status, 400);
r = await call(on, "POST", "/auth/verify", { email: "gm@example.com", code: mail[0].code }); assert.equal(r.status, 200);
const { token } = await r.json(); assert.ok(token);
assert.equal((await call(on, "POST", "/auth/verify", { email: "gm@example.com", code: mail[0].code })).status, 400, "code reused");
// link sign-in
await call(on, "POST", "/auth/start", { email: "gm@example.com" }); const nonce = mail[1].link.split("-").pop();
assert.equal((await call(on, "POST", "/auth/verify", { email: "gm@example.com", link: nonce })).status, 200);
// profile
assert.equal((await call(on, "PUT", "/auth/me", { sleeper: "jackdixon", settings: { theme: "dark" } }, token)).status, 200);
const me = await (await call(on, "GET", "/auth/me", null, token)).json(); assert.equal(me.sleeper, "jackdixon"); assert.equal(me.settings.theme, "dark");
assert.equal((await call(on, "GET", "/auth/me", null, token + "x")).status, 401, "tampered token");
assert.equal((await call(on, "PUT", "/auth/me", { settings: { big: "x".repeat(9000) } }, token)).status, 413);
// rate limit
for (let i = 0; i < 4; i++) await call(on, "POST", "/auth/start", { email: "gm@example.com" });
assert.equal((await call(on, "POST", "/auth/start", { email: "gm@example.com" })).status, 429);
// erase
assert.equal((await call(on, "DELETE", "/auth/me", null, token)).status, 200);
assert.equal((await call(on, "GET", "/auth/me", null, token)).status, 404);
console.log("auth tests passed");
