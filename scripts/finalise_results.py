#!/usr/bin/env python3
"""Build src/data/auction_results_2027.json, the final IPL 2027 auction result baked into the app.

Input is a plain-text results file (data-sources/final_results_2027.txt) with three sections:

    SOLD
    Player Name | TEAM | price in lakh
    UNSOLD
    Player Name
    PURSES
    TEAM | purse left in Cr | squad size | overseas

Names are matched to the auction pool (src/data/auction_pool_2027.json) exactly first, then by
same-words / surname + initial when that picks out one player. Anything unmatched is reported and
the script exits non-zero, so a bad match never reaches the app silently.

    python3 scripts/finalise_results.py [results.txt]
"""
import json
import re
import sys
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
POOL = ROOT / 'src' / 'data' / 'auction_pool_2027.json'
OUT = ROOT / 'src' / 'data' / 'auction_results_2027.json'
NAME_MAP = ROOT / 'scripts' / 'name_map.json'
# Cricinfo spellings that differ from the auction list's. Sangaraju Sooraj Varma (Andhra) is 'S Sooraj Varma' there.
ALIASES = {'Sooraj Sangaraju': 'S Sooraj Varma'}
TEAMS = {'CSK', 'DC', 'GT', 'KKR', 'LSG', 'MI', 'PBKS', 'RR', 'RCB', 'SRH'}


def norm(s):
    return re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', s).lower())


def toks(s):
    return [t for t in re.sub(r'[^a-z ]', ' ', unicodedata.normalize('NFD', s).lower()).split() if len(t) > 1]


def matcher(pool):
    by_full = {norm(p['name']): p for p in pool}
    try:
        for pool_name, alias in json.loads(NAME_MAP.read_text()).items():
            a = alias if isinstance(alias, str) else (alias or {}).get('cricsheet')
            if a and norm(pool_name) in by_full:
                by_full.setdefault(norm(a), by_full[norm(pool_name)])
    except FileNotFoundError:
        pass

    def find(name):
        name = ALIASES.get(name, name)
        if norm(name) in by_full:
            return by_full[norm(name)]
        want = toks(name)
        if len(want) >= 2:
            sub = [p for p in pool if len(toks(p['name'])) >= 2 and (all(t in want for t in toks(p['name'])) or all(t in toks(p['name']) for t in want))]
            if len(sub) == 1:
                return sub[0]
        parts = name.split()
        if len(parts) >= 2:
            sur, ini = norm(parts[-1]), norm(parts[0])[:1]
            sub = [p for p in pool if norm(p['name'].split()[-1]) == sur and norm(p['name'])[:1] == ini]
            if len(sub) == 1:
                return sub[0]
        return None

    return find


def main():
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'data-sources' / 'final_results_2027.txt'
    pool = json.loads(POOL.read_text())['players']
    find = matcher(pool)
    section, sold, unsold, purses, missing = None, [], [], {}, []
    for raw in src.read_text(encoding='utf-8').splitlines():
        line = raw.strip()
        if not line or line.startswith('#'):
            continue
        if line.upper() in ('SOLD', 'UNSOLD', 'PURSES'):
            section = line.upper()
            continue
        cells = [c.strip() for c in line.split('|')]
        if section == 'SOLD':
            name, team, price = cells[0], cells[1].upper(), int(round(float(cells[2])))
            assert team in TEAMS, f'unknown team {team} for {name}'
            p = find(name)
            if not p:
                missing.append(f'SOLD {name}')
                continue
            sold.append({'playerId': p['id'], 'teamId': team, 'priceL': price, 'name': p['name']})
        elif section == 'UNSOLD':
            p = find(cells[0])
            if not p:
                missing.append(f'UNSOLD {cells[0]}')
                continue
            unsold.append({'playerId': p['id'], 'teamId': None, 'priceL': 0, 'name': p['name']})
        elif section == 'PURSES':
            team = cells[0].upper()
            purses[team] = {'purseLeftCr': float(cells[1]), 'squadSize': int(cells[2]) if len(cells) > 2 and cells[2] else None,
                            'overseas': int(cells[3]) if len(cells) > 3 and cells[3] else None}
    if missing:
        print('Not in the auction pool:\n  ' + '\n  '.join(missing))
        sys.exit(1)
    ids = [s['playerId'] for s in sold + unsold]
    dup = {i for i in ids if ids.count(i) > 1}
    if dup:
        # A player unsold in the first round and bought in the accelerated round counts as sold.
        sold_ids = {s['playerId'] for s in sold}
        unsold = [u for u in unsold if u['playerId'] not in sold_ids]
    out = {
        '_meta': {
            'final': True,
            'auctionDate': '2026-12-16',
            'finalisedAt': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
            'source': 'ESPNcricinfo sold / unsold lists, IPL 2027 auction (id 1565567)',
            'sold': len(sold),
            'unsold': len(unsold),
            'spentL': sum(s['priceL'] for s in sold),
            'officialPurses': purses,
        },
        'sales': sold,
        'unsold': unsold,
    }
    OUT.write_text(json.dumps(out, indent=1, ensure_ascii=False) + '\n')
    print(f'{len(sold)} sold, {len(unsold)} unsold, ₹{out["_meta"]["spentL"] / 100:.2f} Cr spent -> {OUT.relative_to(ROOT)}')


if __name__ == '__main__':
    main()
