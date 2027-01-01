"""public/data/players.json: three players to watch on every team still in the race.

Names and reasons are ours (picks.json). Every number comes from nflverse player stats.
Teams drop off by themselves once they're eliminated.
"""
import pathlib
import sys

import pandas as pd

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'previews'))
import nfldata as nd  # noqa: E402

GROUP = {'QB': {'QB'}, 'RB': {'RB'}, 'WR': {'WR'}, 'TE': {'TE'}, 'DL': {'DL', 'LB'}, 'LB': {'LB', 'DL'}, 'DB': {'DB'}}
# stat key -> (label, columns summed)
COLS = {
    'passYds': ('Pass yards', ['passing_yards']), 'passTd': ('Pass TDs', ['passing_tds']),
    'int': ('Interceptions', ['passing_interceptions']), 'rushYds': ('Rush yards', ['rushing_yards']),
    'rec': ('Catches', ['receptions']), 'recYds': ('Receiving yards', ['receiving_yards']),
    'recTd': ('Receiving TDs', ['receiving_tds']),
    'scrim': ('Total yards', ['rushing_yards', 'receiving_yards']), 'td': ('Touchdowns', ['rushing_tds', 'receiving_tds']),
    'sacks': ('Sacks', ['def_sacks']), 'hits': ('QB hits', ['def_qb_hits']),
    'tfl': ('Tackles for loss', ['def_tackles_for_loss']), 'picks': ('Interceptions', ['def_interceptions']),
    'pd': ('Passes defended', ['def_pass_defended']), 'ff': ('Forced fumbles', ['def_fumbles_forced']),
}
SHOW = {'QB': ['passYds', 'passTd', 'int', 'rushYds'], 'RB': ['rushYds', 'scrim', 'td', 'rec'],
        'WR': ['recYds', 'rec', 'recTd'], 'TE': ['recYds', 'rec', 'recTd'],
        'DL': ['sacks', 'hits', 'tfl'], 'LB': ['sacks', 'hits', 'tfl'], 'DB': ['picks', 'pd', 'tfl']}
COVERAGE_LB = ['picks', 'pd', 'ff']


def main():
    weeks, g = nd.player_weeks(), nd.games()
    week = nd.current_week(g)
    status = nd.availability(week)
    roster = nd.read(f'roster_{nd.SEASON}.csv').drop_duplicates('gsis_id')
    by = weeks.groupby('player_id')
    totals = pd.DataFrame({k: by[c].sum().sum(axis=1) for k, (_, c) in COLS.items()})
    ranks = totals.rank(ascending=False, method='min')
    played = by.week.nunique()
    done = nd.regular(g[g.home_score.notna()])
    gone = nd.knocked_out(g)

    teams = []
    for team, picks in nd.curated('players/picks.json').items():
        if team in gone:
            continue
        players = []
        for name, pos, why in picks:
            m = roster[(roster.full_name == name) & (roster.team == team) & roster.position.isin(GROUP[pos])]
            if len(m) != 1:
                print(f'{name} ({team} {pos}): expected one roster match, found {len(m)}. Left out.')
                continue
            pid = m.gsis_id.iloc[0]
            keys = COVERAGE_LB if pos == 'LB' and totals.sacks.get(pid, 0) < 4 else SHOW[pos]
            stats = []
            for k in keys:
                if pid in totals.index:
                    v, rank = float(totals.at[pid, k]), int(ranks.at[pid, k])
                    # Throwing the most interceptions isn't a top-ten finish to show off
                    stats.append({'label': COLS[k][0], 'value': v, 'rank': rank if rank <= 10 and v > 0 and k != 'int' else None})
            players.append({'id': pid, 'name': name, 'pos': pos if pos in ('QB', 'RB', 'WR', 'TE') else m.position.iloc[0],
                            'why': why, 'games': int(played.get(pid, 0)), 'stats': stats, 'status': status.get(pid)})
        h, a = done[done.home_team == team], done[done.away_team == team]
        diff = pd.concat([h.home_score - h.away_score, a.away_score - a.home_score])
        teams.append({'team': team, 'record': [int((diff > 0).sum()), int((diff < 0).sum()), int((diff == 0).sum())], 'players': players})
    teams.sort(key=lambda t: -(t['record'][0] + t['record'][2] / 2) / sum(t['record']))
    nd.write('players', {'updatedAt': nd.now_iso(), 'week': week, 'teams': teams})


if __name__ == '__main__':
    main()
