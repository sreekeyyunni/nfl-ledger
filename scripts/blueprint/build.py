"""public/data/blueprint.json: how deep playoff teams were built, and how this year's teams compare.

Contracts are OverTheCap's, by way of nflverse. Only team totals and a few deals per team are
written out, never the contract table itself. Needs pandas and pyarrow.
"""
import pathlib
import sys
import urllib.request
from collections import defaultdict
from datetime import datetime, timezone

import numpy as np
import pandas as pd

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'previews'))
import nfldata as nd  # noqa: E402

FIRST = 2013  # Snap counts start in 2012, and cap records are thin before 2013
LAST = nd.SEASON - 1
# The league's base salary cap, in millions
CAP = {2013: 123.0, 2014: 133.0, 2015: 143.28, 2016: 155.27, 2017: 167.0, 2018: 177.2, 2019: 188.2,
       2020: 198.2, 2021: 182.5, 2022: 208.2, 2023: 224.8, 2024: 255.4, 2025: 279.2, 2026: 301.2}
MOVED = {'OAK': 'LV', 'SD': 'LAC', 'STL': 'LA'}
GROUPS = {'QB': 'QB', 'RB': 'RB', 'FB': 'RB', 'WR': 'WR', 'TE': 'TE', 'LT': 'OL', 'LG': 'OL', 'C': 'OL', 'RG': 'OL',
          'RT': 'OL', 'IDL': 'IDL', 'ED': 'ED', 'LB': 'LB', 'CB': 'CB', 'S': 'S', 'K': 'ST', 'P': 'ST', 'LS': 'ST'}
ORDER = ['QB', 'RB', 'WR', 'TE', 'OL', 'IDL', 'ED', 'LB', 'CB', 'S', 'ST']
ROOKIE = {'Drafted', 'UDFA', 'ERFA'}
SIGNS = ['margin', 'scoring', 'defense']
TOP = 10
REGULAR = 8  # Games a player needs before we call his contract a bargain
STATS = ['passing_epa', 'rushing_epa', 'rushing_yards', 'receiving_yards', 'rushing_tds', 'receiving_tds',
         'def_sacks', 'def_qb_hits', 'def_tackles_for_loss']


def cached(name, path, hours):
    """Finished seasons never change, so they are downloaded once."""
    file = nd.CACHE / name
    now = datetime.now(timezone.utc).timestamp()
    if not file.exists() or now - file.stat().st_mtime > hours * 3600:
        nd.CACHE.mkdir(parents=True, exist_ok=True)
        part = file.with_suffix('.part')
        urllib.request.urlretrieve(f'{nd.REL}/{path}', part)
        part.replace(file)
    return file


def nicknames():
    return {t['name']: abbr for abbr, t in nd.teams().items()} | {'Redskins': 'WAS', 'Washington': 'WAS'}


def holder(listed, nick):
    """OverTheCap lists a traded player as 'GB/DAL', with the current team first."""
    first = str(listed).split('/')[0]
    return nick.get(first) or {'LAR': 'LA', 'JAC': 'JAX'}.get(first, first)


def on_rookie_deal(history, season):
    """Whether a player's latest contract by that season was still a first one.

    Counts drafted deals (fifth-year options included), undrafted deals, and the one-year tenders
    given to players who can't yet negotiate elsewhere. Practice-squad deals are ignored.
    """
    signed = [c for c in history if c['contract_type'] != 'Practice' and c['year_signed'] and c['year_signed'] <= season]
    return bool(signed) and max(signed, key=lambda c: c['year_signed'])['contract_type'] in ROOKIE


def load_cap(players, nick):
    rows = [{'otc': p.otc_id, 'pos': GROUPS.get(p.position), 'season': int(y['year']), 'team': nick.get(y['team']), 'cap': y['cap_number']}
            for p in players.itertuples() if p.season_history is not None
            for y in p.season_history if str(y['year']).isdigit()]
    cap = pd.DataFrame(rows).dropna(subset=['team', 'cap', 'pos'])
    cap = cap[cap.season.between(FIRST, nd.SEASON)].copy()
    cap['share'] = cap.cap / cap.season.map(CAP) * 100
    return cap


def load_snaps():
    frames = [pd.read_csv(cached(f'snap_counts_{y}.csv', f'snap_counts/snap_counts_{y}.csv', 1 if y == nd.SEASON else 24 * 365))
              for y in range(FIRST, nd.SEASON + 1)]
    s = pd.concat(frames)
    s = s[s.game_type == 'REG'].copy()
    ids = pd.read_csv(cached('players.csv', 'players/players.csv', 20), low_memory=False)
    ids = ids.dropna(subset=['pfr_id', 'otc_id']).drop_duplicates('pfr_id').set_index('pfr_id').otc_id
    s['otc'] = s.pfr_player_id.map(ids)
    s['snaps'] = s.offense_snaps + s.defense_snaps
    s['team'] = s.team.replace(MOVED)
    return s.dropna(subset=['otc']).astype({'otc': int}).groupby(['season', 'team', 'otc']).snaps.sum().reset_index()


def load_results():
    g = nd.read('games.csv')
    g = g[g.season.between(FIRST, nd.SEASON) & g.home_score.notna()].copy()
    sides = [g[['season', 'game_type', a, f'{a[:4]}_score', f'{b[:4]}_score']].set_axis(['season', 'type', 'team', 'pf', 'pa'], axis=1)
             for a, b in (('home_team', 'away_team'), ('away_team', 'home_team'))]
    long = pd.concat(sides)
    long['team'] = long.team.replace(MOVED)
    avg = long[long.type == 'REG'].groupby(['season', 'team'])[['pf', 'pa']].mean()
    out = pd.DataFrame({
        'margin': (avg.pf - avg.pa).groupby('season').rank(ascending=False, method='min'),
        'scoring': avg.pf.groupby('season').rank(ascending=False, method='min'),
        'defense': avg.pa.groupby('season').rank(method='min'),
    })
    out['diff'] = avg.pf - avg.pa
    kinds = long.groupby(['season', 'team']).type.agg(set)
    out['made'] = [kinds[i] != {'REG'} for i in out.index]
    out['deep'] = [bool(kinds[i] & {'CON', 'SB'}) for i in out.index]
    won = long[(long.type == 'SB') & (long.pf > long.pa)].set_index(['season', 'team']).index
    out['result'] = ['champion' if i in won else 'finalist' if 'SB' in kinds[i] else 'semifinalist' if 'CON' in kinds[i] else None
                     for i in out.index]
    return out


def gap_range(table, col, rng, rounds=2000):
    """90% range for deep teams minus everyone else, resampling whole franchises.

    The same few franchises keep showing up, so their seasons aren't independent of each other.
    """
    rel = table[col] - table[col].groupby('season').transform('mean')
    parts = []
    for _, i in table.groupby('team').indices.items():
        x, d = rel.to_numpy()[i], table.deep.to_numpy()[i]
        parts.append([x[d].sum(), d.sum(), x[~d].sum(), (~d).sum()])
    parts = np.array(parts)
    draws = parts[rng.integers(0, len(parts), (rounds, len(parts)))].sum(axis=1)
    gaps = draws[:, 0] / draws[:, 1] - draws[:, 2] / draws[:, 3]
    return [round(float(v), 2) for v in np.percentile(gaps, [5, 95])]


def production(pos, s):
    if pos == 'QB':
        return s.passing_epa + s.rushing_epa
    if pos in ('RB', 'WR', 'TE'):
        return s.rushing_yards + s.receiving_yards + 20 * (s.rushing_tds + s.receiving_tds)
    return s.def_sacks + s.def_qb_hits + s.def_tackles_for_loss


def match_pay(table):
    """Line production up with pay: the 5th most productive back is set against the 5th highest salary."""
    t = table.copy()
    pay = np.sort(t.apy.to_numpy())[::-1]
    t['rank'] = t['prod'].rank(ascending=False, method='first').astype(int)
    t['payRank'] = t.apy.rank(ascending=False, method='min').astype(int)
    t['worth'] = pay[t['rank'].to_numpy() - 1]
    t['gap'] = t.worth - t.apy
    return t


def contract_values(contracts):
    weeks = nd.player_weeks()
    by = weeks.groupby('player_id')
    stats = by[STATS].sum()
    stats['games'] = by.week.nunique()
    stats['now'] = weeks.sort_values('week').groupby('player_id').team.last()
    deals = contracts[contracts.is_active & (contracts.value > 0)].sort_values(['year_signed', 'value'])
    deals = deals.drop_duplicates('otc_id', keep='last').merge(stats, left_on='gsis_id', right_index=True)
    out = []
    for pos in ('QB', 'RB', 'WR', 'TE', 'ED', 'IDL'):
        d = deals[deals.position == pos].copy()
        d['prod'] = production(pos, d)
        out.append(match_pay(d))
    return pd.concat(out)


def deal(r):
    return {'name': r.player, 'pos': r.position, 'apy': round(float(r.apy), 1), 'worth': round(float(r.worth), 1),
            'rank': int(r.rank), 'payRank': int(r.payRank), 'games': int(r.games)}


def main():
    contracts = pd.read_parquet(cached('historical_contracts.parquet', 'contracts/historical_contracts.parquet', 20))
    players = contracts.drop_duplicates('otc_id')
    history = defaultdict(list, {p.otc_id: list(p.contract_history) for p in players.itertuples() if p.contract_history is not None})
    nick = nicknames()
    cap = load_cap(players, nick)
    snaps = load_snaps()
    for f in (cap, snaps):
        f['rookie'] = [on_rookie_deal(history[o], y) for o, y in zip(f.otc, f.season)]

    t = load_results()
    shares = cap.pivot_table(index=['season', 'team'], columns='pos', values='share', aggfunc='sum').reindex(columns=ORDER).fillna(0)
    t = t.join(shares)
    t['total'] = cap.groupby(['season', 'team']).share.sum()
    t['rookieCap'] = cap[cap.rookie].groupby(['season', 'team']).share.sum()
    key = ['season', 'team']
    t['rookieSnaps'] = snaps[snaps.rookie].groupby(key).snaps.sum() / snaps.groupby(key).snaps.sum() * 100

    past = t[t.index.get_level_values('season') <= LAST]
    if past[ORDER + ['rookieSnaps']].isna().any().any() or past.deep.sum() != 4 * (LAST - FIRST + 1):
        sys.exit('A past season is missing teams; keeping the last good file.')
    rng = np.random.default_rng(0)
    traits = {}
    for col in ORDER + ['total', 'rookieCap', 'rookieSnaps']:
        lo, hi = gap_range(past, col, rng)
        mid = past[past.deep][col].quantile([.25, .75])
        traits[col] = {'deep': round(past[past.deep][col].mean(), 1), 'rest': round(past[~past.deep][col].mean(), 1),
                       'range': [lo, hi], 'middle': [round(v, 1) for v in mid]}

    signs = pd.DataFrame({s: past[s] <= TOP for s in SIGNS})
    early = past.made & ~past.deep
    rates = {s: {'deep': int(signs[s][past.deep].sum()), 'early': int(signs[s][early].sum()), 'missed': int(signs[s][~past.made].sum())} for s in SIGNS}
    count = signs.sum(axis=1)
    record = [{'signs': n, 'teams': int((past.made & (count == n)).sum()), 'deep': int((past.deep & (count == n)).sum())} for n in range(4)]

    deep = past[past.deep]
    spread = past[ORDER].std()
    values = contract_values(contracts)
    values['holder'] = [holder(x, nick) for x in values.team]
    now = t.loc[nd.SEASON]
    gone = nd.knocked_out(nd.games())
    teams = []
    for team, r in now[~now.index.isin(gone)].sort_values('diff', ascending=False).iterrows():
        others = deep[deep.index.get_level_values('team') != team][ORDER]
        near = (((others - r[ORDER].astype(float)) / spread) ** 2).sum(axis=1).idxmin()
        # A player counts only for the team that holds the contract and last played him
        v = values[(values.now == team) & (values.holder == team)].sort_values('gap')
        teams.append({
            'team': team, 'ranks': {s: int(r[s]) for s in SIGNS}, 'signs': [s for s in SIGNS if r[s] <= TOP],
            'cap': {p: round(float(r[p]), 1) for p in ORDER},
            'rookieCap': round(float(r.rookieCap), 1), 'rookieSnaps': round(float(r.rookieSnaps), 1),
            'like': {'season': int(near[0]), 'team': near[1], 'result': deep.at[near, 'result']},
            'best': [deal(x) for x in v[(v.gap >= 1) & (v.games >= REGULAR)].tail(3)[::-1].itertuples()],
            'worst': [deal(x) for x in v[v.gap <= -1].head(3).itertuples()],
        })

    nd.write('blueprint', {
        'updatedAt': nd.now_iso(), 'season': nd.SEASON, 'first': FIRST, 'last': LAST, 'top': TOP,
        'counts': {'deep': int(past.deep.sum()), 'early': int(early.sum()), 'missed': int((~past.made).sum())},
        'traits': traits, 'rates': rates, 'record': record,
        'deep': [{'season': int(y), 'team': tm, 'result': r.result, 'qb': round(float(r.QB), 1)} for (y, tm), r in deep.iterrows()],
        'teams': teams,
    })


if __name__ == '__main__':
    main()
