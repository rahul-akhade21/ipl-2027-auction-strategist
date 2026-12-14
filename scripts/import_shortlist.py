#!/usr/bin/env python3
"""
Build / refresh the auction pool from the official shortlist.

Inputs (in data-sources/):
  shortlist_crictracker.txt     sr|set|name|country|category|base price (lakh)   (282 rows)
  auction_list_pdf_details.txt  sr|state|dob|specialism|hand|bowling style|IPL caps|2026 team|C/U/A|reserve  (from the
                                official TATA IPL 2027 Auction List PDF, 3 Dec 2026)

Existing players keep their stats and hand-set phase/batting order; age, batting hand, bowling arm/style, base price
and capped status are refreshed from the PDF. New players are added with "autoTag": true, so build_stats.py fills
their batting order and bowling phase from Cricsheet phase splits. Run build_stats.py afterwards.

Usage: python3 scripts/import_shortlist.py
"""
import datetime as dt
import json
import os

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.join(here, "..")
POOL = os.path.join(root, "src", "data", "auction_pool_2027.json")
SRC = os.path.join(root, "data-sources")
AUCTION_DAY = dt.date(2026, 12, 16)

rows = [l.split("|") for l in open(os.path.join(SRC, "shortlist_crictracker.txt")).read().strip().split("\n")]
det = {}
for l in open(os.path.join(SRC, "auction_list_pdf_details.txt")):
    if l.strip() and not l.startswith("#"):
        f = l.rstrip("\n").split("|")
        det[f[0]] = f
assert len(rows) == 282 and len(det) == 282, (len(rows), len(det))

doc = json.load(open(POOL))
by_name = {p["name"]: p for p in doc["players"]}
next_id = max(int(p["id"][1:]) for p in doc["players"]) + 1
ROLE = {"Batter": "Batter", "All-rounder": "All-Rounder", "Bowler": "Bowler", "Wicketkeeper": "Wicketkeeper-Batter"}


def bowling_from(style, old=None):
    s = style.upper()
    if not s:
        return None
    arm = "Left-arm" if s.startswith("LEFT") else "Right-arm"
    if "SPIN" in s or "ORTHODOX" in s or "UNORTHODOX" in s:
        if "LEG" in s:
            st, var = "Wrist-spin", "Leg-break"
        elif "UNORTHODOX" in s:
            st, var = "Wrist-spin", "Left-arm wrist-spin"
        elif "ORTHODOX" in s:
            st, var = "Finger-spin", "Left-arm orthodox"
        else:
            st, var = "Finger-spin", "Off-break"
        return {"type": "Spin", "arm": arm, "phase": "Middle overs", "spinType": st, "variety": var}
    phase = (old or {}).get("phase") if (old or {}).get("type") == "Pace" else None
    return {"type": "Pace", "arm": arm, "phase": phase or "Middle overs", "spinType": None, "variety": None}


changes, added = [], []
for sr, setc, name, country, cat, price in rows:
    d = det[sr]
    _, state, dob, spec, hand, style, ipl_caps, team26, cua, reserve = d
    assert reserve == price, (name, reserve, price)
    born = dt.datetime.strptime(dob, "%d/%m/%Y").date()
    age = AUCTION_DAY.year - born.year - ((AUCTION_DAY.month, AUCTION_DAY.day) < (born.month, born.day))
    role = ROLE[cat]
    p = by_name.get(name)
    if p is None:
        p = {"id": f"P{next_id:03d}", "name": name, "autoTag": True, "battingOrder": None if role == "Bowler" else "Middle Order"}
        next_id += 1
        doc["players"].append(p)
        by_name[name] = p
        added.append(name)
    old = {k: p.get(k) for k in ("age", "basePriceLakh", "capped", "battingHand", "bowling", "primaryRole")}
    p.update({
        "age": age, "country": country, "nationality": "Indian" if country == "India" else "Overseas",
        "capped": cua != "Uncapped", "basePriceLakh": int(price), "primaryRole": role,
        "battingHand": "Left" if hand == "LHB" else "Right",
        "auctionSet": setc, "auctionSr": int(sr), "stateAssociation": state or None, "dob": born.isoformat(),
        "bowlingStyle": style.title() if style else None, "iplCaps": int(ipl_caps) if ipl_caps else 0,
        "ipl2026Team": team26 or None,
    })
    if p["primaryRole"] in ("Bowler", "All-Rounder"):
        p["bowling"] = bowling_from(style, old["bowling"]) or old["bowling"] or bowling_from("RIGHT ARM Medium Fast")
    elif "bowling" not in p:
        p["bowling"] = None
    for k in ("age", "basePriceLakh", "capped", "battingHand", "primaryRole"):
        if old[k] is not None and old[k] != p[k] and name not in added:
            changes.append(f"{name}: {k} {old[k]} -> {p[k]}")
    ob, nb = old["bowling"], p["bowling"]
    if ob and nb and name not in added and (ob.get("arm"), ob.get("type"), ob.get("variety")) != (nb.get("arm"), nb.get("type"), nb.get("variety")):
        changes.append(f"{name}: bowling {ob.get('arm')} {ob.get('type')} {ob.get('variety') or ''} -> {nb['arm']} {nb['type']} {nb.get('variety') or ''}")

doc["players"].sort(key=lambda p: p["auctionSr"])
doc["_meta"]["source"] = ("Player names, sets, countries, base prices, DOB, batting hand and bowling style: official TATA IPL 2027 "
                          "Auction List (iplt20.com, 3 Dec 2026), all 282 shortlisted players.")
json.dump(doc, open(POOL, "w"), indent=2, ensure_ascii=False)
print(f"pool now {len(doc['players'])} players, added {len(added)}")
for c in changes:
    print("  changed", c)
