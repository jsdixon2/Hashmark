"""QA gate: compare crawl_live / dup_scan output of a preview against the live site. Fails (exit 1) on any problem the
preview has that the live site doesn't (new script errors, NaN/undefined text, overflow, empty cards, page not found,
new duplicate pieces). Usage: python3 scripts/qa/gate_diff.py base_crawl.txt prev_crawl.txt base_dup.txt prev_dup.txt"""
import re, sys
def crawl(fn):
    out, cur = set(), None
    for l in open(fn, encoding="utf-8", errors="replace"):
        l = re.sub(r"^\S+Z ", "", l.rstrip("\n"))
        if l.startswith("#"): cur = l[1:].strip(); continue
        if cur and l.startswith("   "):
            kind = l.strip().split(":")[0][:40]
            if kind.startswith("big number"): continue           # known false positive (team totals on #wire)
            # keep the kind + a digit-free hint so changing numbers don't count as new problems
            hint = re.sub(r"\d+(\.\d+)?", "#", l.strip())[:90]
            out.add(f"{cur} | {kind} | {hint}")
    return out
def dup(fn):
    out = set()
    for l in open(fn, encoding="utf-8", errors="replace"):
        l = re.sub(r"^\S+Z ", "", l.rstrip("\n"))
        m = re.match(r" - \[([^\]]+)\] ([^:]+): (.*?)(   <<|$)", l)
        if m:
            where = re.sub(r"player \d+", "player", m.group(1)); out.add(f"{where} | {m.group(2)} | {re.sub(r'[0-9.]+', '#', m.group(3))[:80]}")
    return out
b1, p1, b2, p2 = sys.argv[1:5]
# A scan that crashed prints no summary line; reading its (empty) output as "no problems" let the gate pass vacuously
# (found 2026-12-24: the preview crawl died on a CSP/eval error and the gate still passed). Fail instead.
def finished(fn, marker):
    try: return any(marker in l for l in open(fn, encoding="utf-8", errors="replace"))
    except FileNotFoundError: return False
broken = [f"{fn} (no '{mk}' line: the scan crashed)" for fn, mk in ((b1, "pages checked"), (p1, "pages checked"), (b2, "FINDINGS"), (p2, "FINDINGS")) if not finished(fn, mk)]
if broken:
    print("GATE FAILED: a scan did not finish, so nothing can be compared:\n  " + "\n  ".join(broken))
    for fn in (p1, p2):
        try: print("--- tail of", fn); print("".join(open(fn, encoding="utf-8", errors="replace").readlines()[-12:]))
        except FileNotFoundError: pass
    sys.exit(1)
newc = sorted(crawl(p1) - crawl(b1)); newd = sorted(dup(p2) - dup(b2))
errs = [l for l in open(p1, encoding="utf-8", errors="replace") if "pageerror" in l or "console:" in l]
print(f"GATE crawl: live {len(crawl(b1))} / preview {len(crawl(p1))} issues, new {len(newc)}; duplicates: live {len(dup(b2))} / preview {len(dup(p2))}, new {len(newd)}")
for x in newc: print("NEW crawl:", x)
for x in newd: print("NEW dup:", x)
sys.exit(1 if newc or newd else 0)
