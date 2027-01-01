"""Projected stat ranges, and the backtest that says how far to trust them.

Projection = the player's average, weighted toward recent games (half-life of 8 games), times a
mild opponent adjustment: (yards the opponent allows / league average) ^ 0.35. A running back also
picks up half the carries of a back on the same team who is out, in proportion to his own share.
These settings were chosen on 2024 and 2025; `backtest` scores them on 2026.

Range = projection x the middle half of actual/projected results, so about half of results should
land inside it.
"""
import numpy as np
import pandas as pd

HALF_LIFE = 8
OPPONENT_WEIGHT = 0.35
BACKFILL = 0.5
MIN_GAMES = 4
# stat -> (volume column, positions, smallest projection worth showing)
STATS = {
    'passing_yards': ('attempts', ['QB'], 100),
    'rushing_yards': ('carries', ['RB'], 25),
    'receiving_yards': ('targets', ['RB', 'FB', 'WR', 'TE'], 25),
    'receptions': ('targets', ['RB', 'FB', 'WR', 'TE'], 2.5),
}


def history(weeks, stat, before):
    past = weeks[weeks.week < before]
    pool = past[past.position.isin(STATS[stat][1])]
    if stat == 'passing_yards':
        pool = pool[pool.attempts >= 10]
    pool = pool.sort_values('week')
    age = pool.groupby('player_id').cumcount(ascending=False)
    return past, pool.assign(w=0.5 ** (age / HALF_LIFE))


def weighted(pool, col):
    return (pool[col] * pool.w).groupby(pool.player_id).sum() / pool.w.groupby(pool.player_id).sum()


def allowed(past, stat):
    """What each defense allows per game in a stat."""
    pos = past[past.position.isin(STATS[stat][1])]
    return pos.groupby(['opponent_team', 'week'])[stat].sum().groupby('opponent_team').mean()


def project(weeks, week, stat, players, out_ids):
    """players: DataFrame indexed by player_id with team and opponent for this week."""
    volume, _, floor = STATS[stat]
    past, pool = history(weeks, stat, week)
    season = pool.groupby('player_id')[stat]
    o = pd.DataFrame({
        'proj': weighted(pool, stat), 'volume': weighted(pool, volume),
        'games': pool.groupby('player_id').size(), 'season_avg': season.mean(),
        'last_team': pool.groupby('player_id').team.last(), 'last_week': pool.groupby('player_id').week.max(),
    })
    gone = o[o.index.isin(out_ids) & (o.last_week >= week - 3)].groupby('last_team').volume.sum()
    o = o.join(players, how='inner')
    o['backfill'] = 0.0
    if stat == 'rushing_yards':
        here = o.groupby('team').volume.sum()
        o['backfill'] = (o.team.map(gone).fillna(0) / o.team.map(here)).clip(upper=1) * BACKFILL
        o['proj'] *= 1 + o.backfill
    allow = allowed(past, stat)
    o['matchup'] = o.opponent.map((allow / allow.mean()) ** OPPONENT_WEIGHT)
    o['allowed_rank'] = o.opponent.map(allow.rank(ascending=False, method='min'))
    o['allowed'] = o.opponent.map(allow)
    o['proj'] *= o.matchup
    return o[(o.games >= MIN_GAMES) & (o.proj >= floor)]


def touchdown_chance(weeks, week, ids, matchup):
    """Chance of a rushing or receiving touchdown: half the player's own rate, half what his yards imply."""
    past = weeks[(weeks.week < week) & (weeks.position != 'QB')].sort_values('week')
    age = past.groupby('player_id').cumcount(ascending=False)
    past = past.assign(w=0.5 ** (age / HALF_LIFE), td=past.rushing_tds + past.receiving_tds,
                       yds=past.rushing_yards + past.receiving_yards)
    rate = past.td.sum() / past.yds.sum()
    exp = 0.5 * weighted(past, 'td') + 0.5 * weighted(past, 'yds') * rate
    return (1 - np.exp(-exp.reindex(ids) * matchup.reindex(ids).fillna(1)))


def backtest(weeks, first, last):
    """Replays each finished week using only what was known before it."""
    results, tds = {}, []
    for stat in STATS:
        rows = []
        for wk in range(first, last + 1):
            now = weeks[weeks.week == wk]
            if stat == 'passing_yards':
                now = now[now.attempts >= 10]
            players = now.drop_duplicates('player_id').set_index('player_id')[['team', 'opponent_team']]
            players = players.rename(columns={'opponent_team': 'opponent'})
            out_ids = set(weeks[weeks.week < wk].player_id) - set(players.index)
            p = project(weeks, wk, stat, players, out_ids)
            p = p.assign(actual=now.drop_duplicates('player_id').set_index('player_id')[stat], week=wk)
            rows.append(p)
            if stat == 'receiving_yards':
                chance = touchdown_chance(weeks, wk, p.index, p.matchup)
                scored = now.drop_duplicates('player_id').set_index('player_id')
                tds.append(pd.DataFrame({'chance': chance, 'hit': (scored.rushing_tds + scored.receiving_tds > 0).reindex(p.index)}))
        results[stat] = pd.concat(rows)
    return results, pd.concat(tds)


def ranges(results):
    """Middle half of actual/projected, per stat, plus how a hold-out check did."""
    out = {}
    for stat, r in results.items():
        ratio = r.actual / r.proj
        mid = sorted(r.week.unique())[len(r.week.unique()) // 2]
        early, late = r[r.week < mid], r[r.week >= mid]
        lo, hi = (early.actual / early.proj).quantile([.25, .75])
        out[stat] = {
            'low': float(ratio.quantile(.25)), 'high': float(ratio.quantile(.75)),
            'holdout': float(late.actual.between(late.proj * lo, late.proj * hi).mean()),
            'miss': float((r.actual - r.proj).abs().mean()), 'missAvg': float((r.actual - r.season_avg).abs().mean()),
            'n': int(len(r)),
        }
    return out
