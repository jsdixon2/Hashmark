#!/usr/bin/env python3
"""Demo league snapshot: the owner's real dynasty league, anonymised, as Sleeper API answers keyed by path.

The app's demo runs the normal live code path; its fetch hook answers user / league / draft calls from this file
(shared stats, projections and players still come from Sleeper or Hashmark's copy). Anonymised: every user id, league id,
draft id and transaction id is replaced, team and manager names are invented, avatars, notes and metadata are dropped.
Player ids stay (public NFL data). The league is found by a fingerprint of its name, so the name is not in this repo.

Output: JSON to stdout or the path in argv[1]. Env: DEMO_USER (Sleeper username), DEMO_SEASON (default: Sleeper's).
"""
import hashlib, json, os, re, sys, time, urllib.request

API = "https://api.sleeper.app/v1"
NEEDLE = "0cc4647ed9729fb1e9712430fb3655d7c3f92554bc65785b1743e316e1a144e9"  # sha256 of an 18-letter part of the name
NLEN = 18
TEAMS = ["Fourth & Forever", "Waiver Wire Wolves", "Bye Week Blues", "Snap Count Syndicate", "The Hail Marys",
         "Red Zone Regulars", "Two-Minute Drill", "Garbage Time Heroes", "Taxi Squad Express", "Goal Line Stand",
         "The Audibles", "Play Action Pack", "Pick Six Society", "Cover Two Crew", "Onside Kicks", "The Fair Catches"]
calls = 0


def get(path, default=None):
    global calls
    for i in range(4):
        try:
            calls += 1
            req = urllib.request.Request(API + path, headers={"User-Agent": "hashmark-demo"})
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read() or b"null")
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return default
            time.sleep(1.5 * (i + 1))
        except Exception:
            time.sleep(1.5 * (i + 1))
    return default


def fingerprint_match(name):
    n = re.sub(r"[^a-z0-9]", "", (name or "").lower())
    return any(hashlib.sha256(n[i:i + NLEN].encode()).hexdigest() == NEEDLE for i in range(max(0, len(n) - NLEN + 1)))


def main():
    user = get(f"/user/{os.environ.get('DEMO_USER', 'jackdixon')}")
    st = get("/state/nfl") or {}
    season = os.environ.get("DEMO_SEASON") or str(st.get("league_season") or st.get("season"))
    leagues = get(f"/user/{user['user_id']}/leagues/nfl/{season}", []) or []
    hit = [l for l in leagues if fingerprint_match(l.get("name"))]
    if len(hit) != 1:
        sys.exit(f"league not found: {len(hit)} matches among {len(leagues)} leagues")
    me = user["user_id"]
    # the league's seasons, newest first
    chain, lid = [], hit[0]["league_id"]
    while lid and lid != "0" and len(chain) < 8:
        lg = get(f"/league/{lid}")
        if not lg:
            break
        chain.append(lg)
        lid = lg.get("previous_league_id")
    LID = {l["league_id"]: f"hmd{l['season']}" for l in chain}
    # users: you first, then everyone else by their roster in the newest season, then anyone from older seasons
    cur_r = get(f"/league/{chain[0]['league_id']}/rosters", []) or []
    # whose seat the demo shows: DEMO_SEAT=mine (the owner's team) or best (default: the best record, then points for)
    if os.environ.get("DEMO_SEAT", "best") == "best" and cur_r:
        s_ = lambda r: ((r.get("settings") or {}).get("wins", 0), (r.get("settings") or {}).get("fpts", 0))
        me = max((r for r in cur_r if r.get("owner_id")), key=s_)["owner_id"]
    uid = {me: "demo-you"}
    names = {}
    order = [r.get("owner_id") for r in sorted(cur_r, key=lambda r: r["roster_id"])] + [c for r in cur_r for c in (r.get("co_owners") or [])]

    def U(x):
        if not x:
            return x
        if x not in uid:
            uid[x] = f"du{len(uid):02d}"
        return uid[x]

    for o in order:
        U(o)
    DID, TX = {}, [0]

    def D(x):
        if x and x not in DID:
            DID[x] = f"hmdd{len(DID) + 1}"
        return DID.get(x, x)

    api = {}
    for lg in chain:
        real, L = lg["league_id"], LID[lg["league_id"]]
        users = get(f"/league/{real}/users", []) or []
        rosters = get(f"/league/{real}/rosters", []) or []
        for u in users:
            U(u["user_id"])
        for r in rosters:
            U(r.get("owner_id"))
            for c in r.get("co_owners") or []:
                U(c)

        def team_name(u):
            k = uid[u]
            if k == "demo-you":
                return "Your team"
            if k not in names:
                names[k] = TEAMS[(int(k[2:]) - 1) % len(TEAMS)]
            return names[k]

        api[f"/league/{L}/users"] = [{"user_id": uid[u["user_id"]], "display_name": "you" if uid[u["user_id"]] == "demo-you" else re.sub(r"[^a-z0-9]", "", team_name(u["user_id"]).lower()),
                                      "avatar": None, "is_owner": u.get("is_owner"), "metadata": {"team_name": team_name(u["user_id"])}} for u in users]
        api[f"/league/{L}/rosters"] = [{**{k: r.get(k) for k in ("roster_id", "players", "starters", "reserve", "taxi", "keepers", "settings", "player_map")},
                                        "owner_id": U(r.get("owner_id")), "co_owners": [U(c) for c in (r.get("co_owners") or [])] or None,
                                        "league_id": L, "metadata": {}} for r in rosters]
        for w in range(1, 19):
            mu = get(f"/league/{real}/matchups/{w}", []) or []
            if mu:
                api[f"/league/{L}/matchups/{w}"] = mu
            tx = get(f"/league/{real}/transactions/{w}", []) or []
            out = []
            for t in tx:
                TX[0] += 1
                out.append({**{k: t.get(k) for k in ("type", "status", "leg", "roster_ids", "adds", "drops", "draft_picks", "waiver_budget", "settings", "created", "status_updated", "consenter_ids")},
                            "transaction_id": f"hmdt{TX[0]}", "creator": U(t.get("creator")), "metadata": None})
            if out:
                api[f"/league/{L}/transactions/{w}"] = out
        api[f"/league/{L}/traded_picks"] = [{**p, "league_id": None} for p in (get(f"/league/{real}/traded_picks", []) or [])]
        for b in ("winners_bracket", "losers_bracket"):
            api[f"/league/{L}/{b}"] = get(f"/league/{real}/{b}", []) or []
        drafts = get(f"/league/{real}/drafts", []) or []
        dl = []
        for d in drafts:
            nd = D(d["draft_id"])
            dl.append({**{k: d.get(k) for k in ("type", "status", "season", "season_type", "settings", "start_time", "last_picked", "created", "slot_to_roster_id")},
                       "draft_id": nd, "league_id": L, "draft_order": {U(k): v for k, v in (d.get("draft_order") or {}).items()}, "metadata": {"scoring_type": (d.get("metadata") or {}).get("scoring_type")}})
            picks = get(f"/draft/{d['draft_id']}/picks", []) or []
            api[f"/draft/{nd}/picks"] = [{**{k: p.get(k) for k in ("player_id", "roster_id", "round", "pick_no", "draft_slot", "is_keeper")},
                                          "picked_by": U(p.get("picked_by")), "draft_id": nd,
                                          "metadata": {k: (p.get("metadata") or {}).get(k) for k in ("first_name", "last_name", "position", "team")}} for p in picks]
        api[f"/league/{L}/drafts"] = dl
        nl = {k: lg.get(k) for k in ("total_rosters", "status", "sport", "settings", "season_type", "season", "scoring_settings", "roster_positions")}
        nl.update({"league_id": L, "name": "Hashmark Demo Dynasty", "avatar": None, "metadata": {}, "draft_id": D(lg.get("draft_id")),
                   "previous_league_id": LID.get(lg.get("previous_league_id"))})
        api[f"/league/{L}"] = nl
        api[f"/user/demo-you/leagues/nfl/{lg['season']}"] = [nl]
    api["/user/demo"] = {"user_id": "demo-you", "username": "demo", "display_name": "GM", "avatar": None}
    out = {"v": 1, "built": time.strftime("%Y-%m-%dT%H:%MZ", time.gmtime()), "season": season, "seasons": [l["season"] for l in chain], "api": api}
    s = json.dumps(out, separators=(",", ":"))
    # nothing real may leak: no real user / league / draft ids anywhere in the output
    for real in list(uid) + list(LID) + list(DID):
        assert real not in s, "id leak"
    (open(sys.argv[1], "w") if len(sys.argv) > 1 else sys.stdout).write(s)
    print(f"demo: {len(chain)} seasons, {len(api)} paths, {len(s) // 1024} KB, {calls} Sleeper calls", file=sys.stderr)


if __name__ == "__main__":
    main()
