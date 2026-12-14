#!/usr/bin/env python3
"""
Replace the sample stats in src/data/auction_pool_2027.json with real numbers.

Sources (all are Cricsheet ball-by-ball data, so names and player IDs line up across them):
  1. The Kaggle "international-cricket-data-latest" archive (Cricsheet-derived parquet): men's IPL + men's
     T20 internationals between two ICC Full Members.
  2. Cricsheet's own league downloads, CSV v2 format (https://cricsheet.org/downloads/), e.g.
     bbl_csv2.zip, cpl_csv2.zip, sat_csv2.zip, hnd_csv2.zip, sma_csv2.zip, ilt_csv2.zip, mlc_csv2.zip,
     ntb_csv2.zip, psl_csv2.zip, bpl_csv2.zip, lpl_csv2.zip. Every known zip found in --leagues is used.
     sma = Syed Mushtaq Ali Trophy, which replaces the old SMAT career-totals CSVs (those stopped at 2023-24).

Everything is pooled per player (matched by Cricsheet registry ID, not just name) into one batting and one
bowling line: runs, average, SR, boundary %, powerplay SR, death SR, wickets, economy, bowling SR, dot %,
plus a "recent" window (2025 onwards) and a per-competition ball count shown on the player card.
Players with no ball in any source keep their existing numbers, flagged "estimated".

Usage:
  pip install duckdb pyarrow
  python3 scripts/build_stats.py --cricsheet /path/to/archive_dir --leagues /path/to/folder_with_csv2_zips
  (archive_dir must contain ball_by_ball.parquet, match_info.parquet and match_players.parquet)
"""
import argparse
import csv
import glob
import io
import json
import os
import zipfile

import duckdb

RECENT_FROM = "2025-01-01"
NON_BOWLER_WICKETS = ("run out", "retired hurt", "retired out", "obstructing the field", "timed out", "retired not out")
LEAGUES = {  # Cricsheet download code -> label shown in the app
    "bbl": "BBL", "cpl": "CPL", "sat": "SA20", "hnd": "Hundred", "sma": "SMAT", "ilt": "ILT20",
    "mlc": "MLC", "ntb": "Blast", "psl": "PSL", "bpl": "BPL", "lpl": "LPL",
}

ap = argparse.ArgumentParser()
ap.add_argument("--cricsheet", required=True, help="folder with the Kaggle IPL/T20I parquet files")
ap.add_argument("--leagues", required=True, help="folder with Cricsheet <code>_csv2.zip files")
here = os.path.dirname(os.path.abspath(__file__))
ap.add_argument("--pool", default=os.path.join(here, "..", "src", "data", "auction_pool_2027.json"))
ap.add_argument("--map", default=os.path.join(here, "name_map.json"))
a = ap.parse_args()

pool_doc = json.load(open(a.pool))
name_map = json.load(open(a.map))
con = duckdb.connect()
bb = os.path.join(a.cricsheet, "ball_by_ball.parquet")
mp = os.path.join(a.cricsheet, "match_players.parquet")
mi = os.path.join(a.cricsheet, "match_info.parquet")

# ---------- 1. IPL + Full-Member T20I from the Kaggle parquet ----------
con.sql(f"""
create table base as
select match_id::varchar match_id, start_date::date start_date,
       case when match_type='IPL' then 'IPL' else 'T20I' end comp,
       striker, bowler, player_dismissed, wicket_type, over_no::int over_no, runs_off_bat::int runs_off_bat,
       coalesce(wides,0)::int wd, coalesce(noballs,0)::int nb, non_boundary is not null as nonb
from '{bb}' where gender='male' and (match_type='IPL' or (match_type='T20' and match_id in (
    -- T20Is only between two ICC Full Members, so runs/wickets against associates don't inflate ratings
    select match_id from '{mi}' where team1_icc_type='Full Member' and team2_icc_type='Full Member')))
""")
con.sql(f"""create table people as select distinct match_id::varchar match_id, person_name name, identifier
  from '{mp}' where match_id::varchar in (select match_id from base)""")

# ---------- 2. Cricsheet league CSV v2 zips ----------
ball_rows, people_rows, found = [], [], []
for z in sorted(glob.glob(os.path.join(a.leagues, "*_csv2.zip"))):
    code = os.path.basename(z).split("_")[0]
    if code not in LEAGUES:
        print("skipping unknown league zip", z)
        continue
    found.append(LEAGUES[code])
    with zipfile.ZipFile(z) as zf:
        names = set(zf.namelist())
        for info_name in [n for n in names if n.endswith("_info.csv")]:
            info = list(csv.reader(io.TextIOWrapper(zf.open(info_name), encoding="utf-8")))
            meta = {r[1]: r[2] for r in info if len(r) >= 3 and r[0] == "info"}
            if meta.get("gender") != "male":
                continue
            mid = os.path.basename(info_name)[: -len("_info.csv")]
            for r in info:
                if len(r) >= 5 and r[1] == "registry":
                    people_rows.append((mid, r[3], r[4]))
            ball_file = info_name[: -len("_info.csv")] + ".csv"
            if ball_file not in names:
                continue
            for r in csv.DictReader(io.TextIOWrapper(zf.open(ball_file), encoding="utf-8")):
                ball_rows.append((mid, r["start_date"], LEAGUES[code], r["striker"], r["bowler"],
                                  r["player_dismissed"] or None, r["wicket_type"] or None,
                                  int(r["ball"].split(".")[0]), int(r["runs_off_bat"] or 0),
                                  int(r["wides"] or 0), int(r["noballs"] or 0), bool(r["non_boundary"])))

con.sql("""create table lb (match_id varchar, start_date date, comp varchar, striker varchar, bowler varchar,
  player_dismissed varchar, wicket_type varchar, over_no int, runs_off_bat int, wd int, nb int, nonb boolean)""")
con.sql("create table lp (match_id varchar, name varchar, identifier varchar)")
if ball_rows:
    import pyarrow as pa
    cols = list(zip(*ball_rows))
    lb_arrow = pa.table({k: list(v) for k, v in zip(
        ["match_id", "start_date", "comp", "striker", "bowler", "player_dismissed", "wicket_type", "over_no",
         "runs_off_bat", "wd", "nb", "nonb"], cols)})
    con.sql("insert into lb select match_id, start_date::date, comp, striker, bowler, player_dismissed, wicket_type, over_no, runs_off_bat, wd, nb, nonb from lb_arrow")
    lp_arrow = pa.table({k: list(v) for k, v in zip(["match_id", "name", "identifier"], zip(*people_rows))})
    con.sql("insert into lp select * from lp_arrow")
del ball_rows, people_rows

con.sql("""
create table allp as
  select match_id, name, identifier from people
  union select match_id, name, identifier from lp
""")
con.sql("""
create table b as
select x.*, ps.identifier striker_id, pb.identifier bowler_id, pd.identifier dismissed_id,
       x.wd = 0 as not_wide, (x.wd = 0 and x.nb = 0) as legal,
       -- The Hundred has 5-ball sets: sets 1-5 are the 25-ball powerplay, sets 16-20 the last 25 balls
       x.over_no < case when x.comp='Hundred' then 5 else 6 end as is_pp,
       x.over_no >= 15 as is_death
from (select * from base union all select * from lb) x
left join allp ps on ps.match_id = x.match_id and ps.name = x.striker
left join allp pb on pb.match_id = x.match_id and pb.name = x.bowler
left join allp pd on pd.match_id = x.match_id and pd.name = x.player_dismissed
""")
max_date = con.sql("select max(start_date) from b").fetchall()[0][0]
per_comp_dates = dict(con.sql("select comp, max(start_date)::varchar from b group by 1 order by 1").fetchall())

bat = {r[0]: r[1:] for r in con.sql(f"""
select striker_id,
  count(*) filter (where not_wide) balls,
  sum(runs_off_bat) runs,
  count(*) filter (where not_wide and runs_off_bat in (4,6) and not nonb) bdry,
  sum(runs_off_bat) filter (where is_pp) pp_runs, count(*) filter (where not_wide and is_pp) pp_balls,
  sum(runs_off_bat) filter (where is_death) d_runs, count(*) filter (where not_wide and is_death) d_balls,
  sum(runs_off_bat) filter (where start_date>='{RECENT_FROM}') r_runs,
  count(*) filter (where not_wide and start_date>='{RECENT_FROM}') r_balls
from b where striker_id is not null group by 1""").fetchall()}
outs = dict(con.sql("""select dismissed_id, count(*) from b
  where dismissed_id is not null and wicket_type not in ('retired hurt','retired not out') group by 1""").fetchall())
bowl = {r[0]: r[1:] for r in con.sql(f"""
select bowler_id,
  count(distinct match_id) m,
  count(*) filter (where legal) balls,
  sum(runs_off_bat + wd + nb) runs,
  count(*) filter (where wicket_type is not null and wicket_type not in {NON_BOWLER_WICKETS}) wkts,
  count(*) filter (where legal and runs_off_bat=0) dots,
  count(*) filter (where legal and start_date>='{RECENT_FROM}') r_balls,
  sum(runs_off_bat + wd + nb) filter (where start_date>='{RECENT_FROM}') r_runs,
  count(*) filter (where start_date>='{RECENT_FROM}' and wicket_type is not null and wicket_type not in {NON_BOWLER_WICKETS}) r_wkts,
  count(*) filter (where legal and is_pp) pp_balls,
  count(*) filter (where legal and is_death) d_balls
from b where bowler_id is not null group by 1""").fetchall()}
bat_comps, bowl_comps = {}, {}
for pid, comp, n in con.sql("select striker_id, comp, count(*) filter (where not_wide) from b where striker_id is not null group by 1,2").fetchall():
    bat_comps.setdefault(pid, {})[comp] = n
for pid, comp, n in con.sql("select bowler_id, comp, count(*) filter (where legal) from b where bowler_id is not null group by 1,2").fetchall():
    bowl_comps.setdefault(pid, {})[comp] = n
apps = dict(con.sql("""select identifier, count(distinct match_id) from allp
  where match_id in (select distinct match_id from b) group by 1""").fetchall())
ids_by_name = {}
for n, i in con.sql("select distinct name, identifier from allp").fetchall():
    ids_by_name.setdefault(n, set()).add(i)

r1 = lambda v, d=1: None if v is None else round(v, d)
div = lambda x, y: (x / y) if y else None
order = lambda d: {k: v for k, v in sorted(d.items(), key=lambda kv: -kv[1]) if v}


def batting(pid):
    if pid not in bat:
        return None
    balls, runs, bd, ppr, ppb, dr, db, rr, rb = bat[pid]
    if not balls:
        return None
    o = outs.get(pid, 0)
    return {
        "matches": apps.get(pid), "runs": int(runs), "balls": int(balls),
        "average": r1(div(runs, o)) if o else None, "strikeRate": r1(100 * runs / balls),
        "boundaryPct": r1(100 * bd / balls),
        "powerplaySR": r1(100 * ppr / ppb) if ppb >= 30 else None,
        "deathSR": r1(100 * dr / db) if db >= 20 else None,
        "recent": {"balls": int(rb), "strikeRate": r1(100 * rr / rb)} if rb >= 30 else None,
        "source": "cricsheet", "competitions": order(bat_comps.get(pid, {})),
    }


def bowling(pid):
    if pid not in bowl:
        return None
    m, balls, runs, wk, dots, rb, rr, rw, _pp, _d = bowl[pid]
    if not balls:
        return None
    return {
        "matches": int(m), "wickets": int(wk), "balls": int(balls),
        "economy": r1(6 * runs / balls, 2), "strikeRate": r1(div(balls, wk)) if wk else None,
        "dotBallPct": r1(100 * dots / balls),
        "recent": {"balls": int(rb), "economy": r1(6 * rr / rb, 2), "wickets": int(rw)} if rb >= 60 else None,
        "source": "cricsheet", "competitions": order(bowl_comps.get(pid, {})),
    }


def batting_order(pid):
    # where a player bats, from the share of his balls faced in the powerplay / overs 16-20
    if pid not in bat or (bat[pid][0] or 0) < 60:
        return None
    balls, _, _, _, ppb, _, db, _, _ = bat[pid]
    if ppb / balls >= 0.45:
        return "Top Order"
    if db / balls >= 0.35:
        return "Finisher"
    return "Middle Order"


def pace_phase(pid):
    if pid not in bowl or (bowl[pid][1] or 0) < 120:
        return None
    balls, ppb, db = bowl[pid][1], bowl[pid][8], bowl[pid][9]
    if ppb / balls >= 0.4:
        return "Powerplay"
    if db / balls >= 0.35:
        return "Death"
    return "Middle overs"


NO_BAT = {"matches": 0, "runs": None, "balls": 0, "average": None, "strikeRate": None, "boundaryPct": None,
          "powerplaySR": None, "deathSR": None, "recent": None, "source": "estimated", "noData": True}
NO_BOWL = {"matches": 0, "wickets": None, "balls": 0, "economy": None, "strikeRate": None, "dotBallPct": None,
           "recent": None, "source": "estimated", "noData": True}


def weight(i):
    return (bat.get(i, (0,))[0] or 0) + (bowl.get(i, (0, 0))[1] or 0)


warnings = []
for p in pool_doc["players"]:
    m = name_map.get(p["name"], {})
    cs_name = m.get("cricsheet")
    pid = m.get("id")
    if not pid and cs_name:
        ids = ids_by_name.get(cs_name, set())
        if len(ids) > 1:
            warnings.append(f"{p['name']}: '{cs_name}' matches {len(ids)} Cricsheet IDs; add \"id\" in name_map.json")
        # if several people share the name, take the one with the most balls
        pid = max(ids, key=weight, default=None)
    needs_bat = p["primaryRole"] != "Bowler"
    needs_bowl = p["primaryRole"] in ("Bowler", "All-Rounder")
    new_bat = batting(pid) if (needs_bat and pid) else None
    new_bowl = bowling(pid) if (needs_bowl and pid) else None
    for key, need, new in (("batting", needs_bat, new_bat), ("bowlingStats", needs_bowl, new_bowl)):
        if not need:
            continue
        if new:
            p[key] = new
        else:
            if p.get(key) and p[key].get("source") not in ("estimated", None):
                warnings.append(f"{p['name']}: had real {key} before, now none found")
            # no data anywhere: the engine rates this as a T20 role average (minus the estimate discount)
            p[key] = dict(NO_BAT if key == "batting" else NO_BOWL)
    if p.get("autoTag") and pid:
        bat_order = batting_order(pid)
        if bat_order and p["primaryRole"] != "Bowler":
            p["battingOrder"] = bat_order
        ph = pace_phase(pid)
        if ph and (p.get("bowling") or {}).get("type") == "Pace":
            p["bowling"]["phase"] = ph
    srcs = {s["source"] for s in (p.get("batting") if needs_bat else None, p.get("bowlingStats") if needs_bowl else None) if s}
    p["statsSource"] = srcs.pop() if len(srcs) == 1 else ("mixed" if srcs else "estimated")
    p["cricsheetName"] = cs_name
    p["cricsheetId"] = pid

comps_used = ["IPL", "T20I"] + found
meta = pool_doc["_meta"]
meta["statsDisclaimer"] = (
    f"Batting and bowling stats are Cricsheet ball-by-ball totals across men's IPL, T20 internationals between Full Members "
    f"and the T20 leagues {', '.join(found)} (data to {max_date}), pooled per player. "
    "Players tagged 'no data' have no ball in any of these sources and are rated as a T20 role average."
)
meta["statsSources"] = {
    "cricsheet": f"Cricsheet ball-by-ball: {', '.join(comps_used)}; to {max_date}",
    "competitionsLastMatch": per_comp_dates,
    "recentFrom": RECENT_FROM,
}
meta["statsAsOf"] = str(max_date)
json.dump(pool_doc, open(a.pool, "w"), indent=2, ensure_ascii=False)
counts = {}
for p in pool_doc["players"]:
    counts[p["statsSource"]] = counts.get(p["statsSource"], 0) + 1
print("players by source:", counts, "| data to", max_date)
print("last match per competition:", per_comp_dates)
for w in warnings:
    print("  WARN", w)
for p in pool_doc["players"]:
    if p["statsSource"] in ("estimated", "mixed"):
        print(f"  {p['statsSource']:9s} {p['name']}")
