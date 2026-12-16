#!/usr/bin/env python3
"""Add the late additions to the IPL 2027 pool (Cricinfo, 15 Dec 2026). Base prices were not published:
Set 1 = 200 L, other capped = 100 L, uncapped = 30 L, all flagged basePriceEstimated. Run build_stats.py afterwards."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
here = os.path.dirname(os.path.abspath(__file__))
POOL = os.path.join(here, "..", "src", "data", "auction_pool_2027.json")
# name, country, role, hand, bowling style ('' = none), capped, set
LATE = [
    ("Mayank Agarwal", "India", "Batter", "Right", "", True, "BA1"),
    ("Devon Conway", "New Zealand", "Batter", "Left", "", True, "BA1"),
    ("Rahmanullah Gurbaz", "Afghanistan", "Wicketkeeper-Batter", "Right", "", True, "WK1"),
    ("Nahid Rana", "Bangladesh", "Bowler", "Right", "RIGHT ARM Fast", True, "ACC"),
    ("Taskin Ahmed", "Bangladesh", "Bowler", "Left", "RIGHT ARM Fast", True, "ACC"),
    ("Hasan Mahmud", "Bangladesh", "Bowler", "Right", "RIGHT ARM Fast Medium", True, "ACC"),
    ("Shamim Hossain", "Bangladesh", "Batter", "Left", "", True, "ACC"),
    ("Pavan Rathnayake", "Sri Lanka", "Batter", "Right", "", True, "ACC"),
    ("George Linde", "South Africa", "All-Rounder", "Left", "LEFT ARM Orthodox", True, "ACC"),
    ("Jordan Hermann", "South Africa", "Batter", "Left", "", True, "ACC"),
    ("Sam Harper", "Australia", "Wicketkeeper-Batter", "Right", "", False, "ACC"),
    ("Joshua Brown", "Australia", "Batter", "Right", "", False, "ACC"),
    ("Navdeep Saini", "India", "Bowler", "Right", "RIGHT ARM Fast", True, "ACC"),
    ("Swastik Chikara", "India", "Batter", "Right", "", False, "ACC"),
    ("Utkarsh Singh", "India", "All-Rounder", "Right", "RIGHT ARM Off Spin", False, "ACC"),
    ("Abhinav Tejrana", "India", "Batter", "Right", "", False, "ACC"),
    ("Ajay Kookana", "India", "All-Rounder", "Right", "RIGHT ARM Medium Fast", False, "ACC"),
    ("Tim Robinson", "New Zealand", "Batter", "Right", "", True, "ACC"),
    ("Towhid Hridoy", "Bangladesh", "Batter", "Right", "", True, "ACC"),
]
from import_shortlist_helpers import bowling_from  # noqa: E402

doc = json.load(open(POOL))
names = {p["name"] for p in doc["players"]}
nid = max(int(p["id"][1:]) for p in doc["players"]) + 1
sr = max(p.get("auctionSr") or 0 for p in doc["players"]) + 1
added = 0
for name, country, role, hand, style, capped, setc in LATE:
    if name in names:
        continue
    base = 200 if setc in ("BA1",) else (100 if capped else 30)
    doc["players"].append({
        "id": f"P{nid:03d}", "name": name, "autoTag": True, "age": None, "country": country,
        "nationality": "Indian" if country == "India" else "Overseas", "capped": capped, "basePriceLakh": base,
        "basePriceEstimated": True, "lateAddition": True, "primaryRole": role, "battingHand": hand,
        "battingOrder": None if role == "Bowler" else "Middle Order",
        "bowling": bowling_from(style) if role in ("Bowler", "All-Rounder") else None,
        "batting": None, "bowlingStats": None, "statsSource": "estimated",
        "auctionSet": setc, "auctionSr": sr, "stateAssociation": None, "dob": None,
        "bowlingStyle": style.title() if style else None, "iplCaps": 0, "ipl2026Team": None,
    })
    nid += 1; sr += 1; added += 1
doc["_meta"]["auction"]["shortlisted"] = len(doc["players"])
doc["_meta"]["lateAdditions"] = ("17 late additions named by ESPNcricinfo (15 Dec 2026). Base prices not published: "
                                 "estimated (Set 1 200 L, capped 100 L, uncapped 30 L) and replaced as they come up.")
json.dump(doc, open(POOL, "w"), indent=2, ensure_ascii=False)
print("added", added, "pool", len(doc["players"]))
