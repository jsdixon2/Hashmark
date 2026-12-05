# Email sign-in (built, switched off)

Hashmark signs people in with their Sleeper username only. Email sign-in is built so it can be switched on later
(for syncing across devices, push notifications or a paid tier) without starting from scratch.

## What exists
- Server: `edge/auth.js`, routed by the edge Worker (`edge/worker.js`). Every `/auth/*` path answers 404 until switched on.
  Magic-link + 6-digit code by email, codes stored hashed for 15 minutes and single use, 5 wrong tries kill a code,
  rate limits (10 starts per IP per hour, 5 per email per hour), 30-day HMAC-signed session tokens, same answer whether
  or not an account exists. Account = email, Sleeper username, settings (<= 8 KB), created/updated time. DELETE erases it.
- Tests: `node edge/auth.test.mjs` (fake storage and mailbox).
- App: `AUTH190` / `au190` in index.html (`.build/v190.js`), `AUTH190.on=false`: nothing is shown or requested.

## Switching it on (about an hour)
1. Cloudflare: create a KV namespace `hashmark-users`; add to `edge/wrangler.toml`:
   `[[kv_namespaces]] binding = "USERS" id = "<id>"` and `[vars] AUTH_ENABLED = "1"`, `APP_ORIGIN = "https://hashmarkff.com"`,
   `MAIL_FROM = "hashmark <signin@hashmarkff.com>"`.
2. Secrets on the Worker: `AUTH_SECRET` (32+ random bytes) and `MAIL_KEY` (Resend or similar; verify hashmarkff.com there).
3. App: set `AUTH190.on=true`, add a sign-in sheet (email -> code), route `signin-` to KP181, call `au190.save()` when
   the username or settings change, and load them on a new device.
4. Privacy policy (v187): it currently says Hashmark keeps nothing about you on its servers. Before switching on, add:
   email + Sleeper username + settings are stored for people who choose to sign in, why, how long, and that
   "Erase my data" also deletes the account (call `au190.erase()`). Update LG187_DATE.
