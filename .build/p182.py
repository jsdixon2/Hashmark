# p182 (owner: The Wire said "Drake and Jeanty sends WR Kyle Williams to Rochester Redskins for nothing" and "wins the
# deal by 100%" when the trade was Williams for $11 FAAB). Trades carry FAAB in t.fb ([{from,to,amt}], history) and
# t.waiver_budget (live Sleeper), but the Wire trade story and League > Transactions never read it (Transactions also
# left out draft picks). Now: FAAB appears in the lead, the "gets" rows and details; with FAAB (like picks) the
# market-value verdict is skipped. Transactions rows list picks and FAAB per receiving team.
p = "index.html"; s = open(p).read()
def rep(a, b):
    global s
    assert s.count(a) == 1, a[:80]; s = s.replace(a, b)
# 1. Wire trade story: FAAB per receiving side
rep('''pk=r=>(t.dp||[]).filter(p=>+p.to===r).map(p=>`${p.season} round ${p.round} pick`);''',
    '''pk=r=>(t.dp||[]).filter(p=>+p.to===r).map(p=>`${p.season} round ${p.round} pick`).concat((t.fb||[]).filter(b=>+b.to===r&&+b.amt>0).map(b=>`$${b.amt} FAAB`));''')
rep('''const allP=[...ga,...gb],hasPicks=(t.dp||[]).length>0,''',
    '''const allP=[...ga,...gb],hasFaab=(t.fb||[]).some(b=>+b.amt>0),hasPicks=(t.dp||[]).length>0||hasFaab,''')
rep('''if(dyn&&hasPicks)det.push("Draft picks are part of this deal, so the value balance isn't scored here; open the Trade Lab calculator for the full grade.");''',
    '''if(hasFaab)(t.fb||[]).filter(b=>+b.amt>0).forEach(b=>det.push(`${tn(+b.to)} ${tn(+b.to)==="You"?"get":"gets"} $${b.amt} of FAAB from ${tn(+b.from)}.`));
    if(dyn&&hasPicks)det.push(`${(t.dp||[]).length?"Draft picks":"FAAB"} ${(t.dp||[]).length&&hasFaab?"and FAAB are":"is"} part of this deal, so the value balance isn't scored here; open the Trade Lab calculator for the full grade.`);''')
# 2. League > Transactions: picks and FAAB on trade rows
rep('''${t.settings&&t.settings.waiver_bid!=null?` · $${t.settings.waiver_bid}`:""}</div></div><span class="meta">${d}</span></div>`;};''',
    '''${t.settings&&t.settings.waiver_bid!=null?` · $${t.settings.waiver_bid}`:""}${t.type==="trade"?(t.draft_picks||[]).map(x=>` · <span class="good">${esc(String(x.season))} round ${x.round} pick</span> to ${esc(tnm(x.owner_id))}`).join("")+(t.waiver_budget||[]).filter(b=>+b.amount>0).map(b=>` · <span class="good">$${+b.amount} FAAB</span> to ${esc(tnm(b.receiver))}`).join(""):""}</div></div><span class="meta">${d}</span></div>`;};''')
open(p, "w").write(s); print("p182 ok")
