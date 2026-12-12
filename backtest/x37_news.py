"""x37 (owner 2026-12-11 "find tested solutions"): does the headline multiplier (applyNews: questionable x.97 per story,
out x.92, back/full practice x1.03, named starter x1.07, demoted/benched x.88) make rest-of-season and 4-week rates more
accurate? Headlines aren't archived before 2026-12-01, so the same events are rebuilt from official injury reports and
depth charts (scripts/rpt_ros.py rows, known before each checkpoint week's games). The app applies m to the rosPPG part
(1-A of the v114 blend) and to wvRate. Graded: points per team game rest of season and next 4 weeks (missed games 0)."""
import importlib.util, json, gzip, re, sys, statistics as st, collections
sys.path.insert(0, "scripts"); import rpt_ros as R
spec = importlib.util.spec_from_file_location("pp", "scripts/proj_panel.py"); PP = importlib.util.module_from_spec(spec); spec.loader.exec_module(PP)
ST = json.load(gzip.open("bt/sleeper_stats.json.gz", "rt"))["w"]; SP = json.load(gzip.open("bt/sleeper_proj.json.gz", "rt"))["w"]
A, M = R.load_ros114()
def prior(rows):
    by = {(r["pid"], r["w"]): r for r in rows}; return by
out = collections.defaultdict(lambda: collections.defaultdict(list))
for season in (2022, 2023, 2024, 2025, 2026):
    chk = (4, 5, 8, 9, 11, 12)  # pairs so the week before each checkpoint is known (promotions, returns)
    try: rows = R.build_rows(season, ST, SP, PP, checks=chk)
    except Exception as e: print(season, "skip", e); continue
    by = prior(rows)
    for r in rows:
        if r["w"] not in (5, 9, 12): continue
        p = by.get((r["pid"], r["w"] - 1)); inj = r["inj"] or ""; pinj = (p or {}).get("inj") or ""
        m = 1.0; ev = []
        if re.search("quest", inj, re.I): m *= .97; ev.append("q")
        if re.search(r"^out", inj, re.I): m = min(m, .92); ev.append("out")
        if p and re.search("quest|out|doubt", pinj, re.I) and not inj: m *= 1.03; ev.append("back")
        if p and r["dc"] == 1 and (p.get("dc") or 1) > 1: m *= 1.07; ev.append("up")
        if p and (r["dc"] or 1) > 1 and p.get("dc") == 1: m *= .88; ev.append("down")
        m = max(.1, min(1.15, m))
        old = R.app_old(r); c = M.get(r["pos"]); fit = R.fit(r, c) if c else old
        base = (1 - A) * old + A * fit
        v = {"none": base, "app (m on rosPPG part)": (1 - A) * old * m + A * fit, "m on all": base * m}
        for hz, yk, gk in (("rest of season", "yR", "gR"), ("next 4 weeks", "y4", "g4")):
            if r[gk] < 1: continue
            y = r[yk] / r[gk]
            for k, x in v.items():
                out[(season, hz, "all")][k].append(abs(x - y))
                if ev: out[(season, hz, "adjusted")][k].append(abs(x - y))
                for e in ev: out[(season, hz, e)][k].append(abs(x - y))
tot = collections.defaultdict(lambda: collections.defaultdict(list))
for (s, hz, g), d in sorted(out.items()):
    for k, xs in d.items(): tot[(hz, g)][k] += xs
    if g in ("all", "adjusted"): print(s, hz.ljust(15), g.ljust(9), " | ".join(f"{k}: {st.mean(x):.3f} (n {len(x)})" for k, x in d.items()))
print("--- pooled 2022-26")
for (hz, g), d in sorted(tot.items()): print(hz.ljust(15), g.ljust(9), " | ".join(f"{k}: {st.mean(x):.3f} (n {len(x)})" for k, x in d.items()))
