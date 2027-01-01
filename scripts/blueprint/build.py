"""public/data/blueprint.json: what deep playoff teams have in common, and how this year's teams compare.

Scores, starting quarterbacks and weekly rosters, all from nflverse. No contract or snap-count data:
the sites those come from don't allow it to be republished.

`--history` also rebuilds history.json, the roster facts for finished seasons. Run it once after each
season, when nfldata.SEASON moves on. It downloads about 14 MB a season.
"""
import json
import pathlib
import sys
import urllib.request

import numpy as np
import pandas as pd

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'previews'))
import nfldata as nd  # noqa: E402

FIRST = 2013
LAST = nd.SEASON - 1
HISTORY = pathlib.Path(__file__).with_name('history.json')
# Old cities, and the roster files' other spellings
MOVED = {'OAK': 'LV', 'SD': 'LAC', 'STL': 'LA', 'SL': 'LA', 'ARZ': 'ARI', 'BLT': 'BAL', 'CLV': 'CLE', 'HST': 'HOU'}
SIGNS = ['margin', 'scoring', 'defense']
TOP = 10
EARLY = 4  # A player's first four seasons, the usual length of a first deal


def roster_facts(season, games):
    """Share of each team's weekly roster in its first four seasons, and its main quarterback."""
    name = f'roster_weekly_{season}.csv'
    nd.URLS[name] = f'{nd.REL}/weekly_rosters/{name}'
    w = pd.read_csv(nd.fetch(name, 60 if season == nd.SEASON else 60 * 24 * 365), low_memory=False,
                    usecols=['season', 'team', 'game_type', 'status', 'rookie_year', 'gsis_id'])
    w['team'] = w.team.replace(MOVED)
    joined = w.dropna(subset=['gsis_id', 'rookie_year']).drop_duplicates('gsis_id').set_index('gsis_id').rookie_year
    # The 53-man roster, game-day inactives included. Practice squad and injured reserve are left out.
    w = w[(w.game_type == 'REG') & w.status.isin(['ACT', 'INA']) & w.rookie_year.notna()]
    young = young_share(w)
    g = games[(games.season == season) & (games.game_type == 'REG') & games.home_score.notna()]
    starts = pd.concat([g[[f'{s}_team', f'{s}_qb_id', f'{s}_qb_name']].set_axis(['team', 'id', 'name'], axis=1) for s in ('home', 'away')])
    starts['team'] = starts.team.replace(MOVED)
    main = starts.groupby('team').id.agg(lambda x: x.value_counts().index[0])
    names = starts.drop_duplicates('id').set_index('id').name
    return [{'season': season, 'team': t, 'young': round(float(young[t]), 1), 'qb': names[q], 'qbSeason': int(season - joined[q] + 1)}
            for t, q in main.items()]


def young_share(weeks):
    early = weeks.season - weeks.rookie_year < EARLY
    return early.groupby(weeks.team).mean() * 100


def load_results(games):
    g = games[games.season.between(FIRST, nd.SEASON) & games.home_score.notna()]
    long = pd.concat([g[['season', 'game_type', f'{a}_team', f'{a}_score', f'{b}_score']].set_axis(['season', 'type', 'team', 'pf', 'pa'], axis=1)
                      for a, b in (('home', 'away'), ('away', 'home'))])
    long['team'] = long.team.replace(MOVED)
    avg = long[long.type == 'REG'].groupby(['season', 'team'])[['pf', 'pa']].mean()
    league = avg.pf.groupby('season').transform('mean')
    out = pd.DataFrame({'scoring': avg.pf - league, 'defense': league - avg.pa})  # Points a game better than average
    out['margin'] = avg.pf - avg.pa
    for s in SIGNS:
        out[f'{s}Rank'] = out[s].round(6).groupby('season').rank(ascending=False, method='min').astype(int)
    kinds = long.groupby(['season', 'team']).type.agg(set)
    won = set(long[(long.type == 'SB') & (long.pf > long.pa)].set_index(['season', 'team']).index)
    out['made'] = [kinds[i] != {'REG'} for i in out.index]
    out['deep'] = [bool(kinds[i] & {'CON', 'SB'}) for i in out.index]
    out['result'] = ['champion' if i in won else 'finalist' if 'SB' in kinds[i] else 'semifinalist' if 'CON' in kinds[i]
                     else 'early' if kinds[i] != {'REG'} else None for i in out.index]
    return out


def gap_range(table, col, rng, rounds=2000):
    """90% range for deep teams minus everyone else, resampling whole franchises.

    The same few franchises keep showing up, so their seasons aren't independent of each other.
    """
    rel = (table[col] - table[col].groupby('season').transform('mean')).to_numpy()
    deep = table.deep.to_numpy()
    parts = np.array([[rel[i][deep[i]].sum(), deep[i].sum(), rel[i][~deep[i]].sum(), (~deep[i]).sum()]
                      for i in table.groupby('team').indices.values()])
    draws = parts[rng.integers(0, len(parts), (rounds, len(parts)))].sum(axis=1)
    gaps = draws[:, 0] / draws[:, 1] - draws[:, 2] / draws[:, 3]
    return [round(float(v), 1) for v in np.percentile(gaps, [5, 95])]


def main():
    nd.fetch('games.csv')
    games = nd.read('games.csv')
    if '--history' in sys.argv:
        rows = [r for y in range(FIRST, LAST + 1) for r in roster_facts(y, games)]
        HISTORY.write_text('[\n' + ',\n'.join(json.dumps(r) for r in rows) + '\n]\n')
    facts = pd.DataFrame(json.loads(HISTORY.read_text()) + roster_facts(nd.SEASON, games)).set_index(['season', 'team'])
    t = load_results(games).join(facts)

    past = t[t.index.get_level_values('season') <= LAST]
    if t.young.isna().any() or past.deep.sum() != 4 * (LAST - FIRST + 1):
        sys.exit('A team is missing from the results or rosters; keeping the last good file.')
    deep, early, missed = past[past.deep], past[past.made & ~past.deep], past[~past.made]
    signs = pd.DataFrame({s: past[f'{s}Rank'] <= TOP for s in SIGNS})
    count = signs.sum(axis=1)

    reached = past[past.made]
    teams = []
    gone = nd.knocked_out(nd.games())
    now = t.loc[nd.SEASON]
    for team, r in now[~now.index.isin(gone)].sort_values('margin', ascending=False).iterrows():
        others = reached[reached.index.get_level_values('team') != team]
        # Scoring and defense decide the match; point margin is just the two added together
        near = ((others.scoring - r.scoring) ** 2 + (others.defense - r.defense) ** 2).idxmin()
        teams.append({
            'team': team, 'ranks': {s: int(r[f'{s}Rank']) for s in SIGNS}, 'points': {s: round(float(r[s]), 1) for s in SIGNS},
            'signs': [s for s in SIGNS if r[f'{s}Rank'] <= TOP], 'young': float(r.young), 'qb': r.qb, 'qbSeason': int(r.qbSeason),
            'like': {'season': int(near[0]), 'team': near[1], 'result': reached.at[near, 'result']},
        })

    nd.write('blueprint', {
        'updatedAt': nd.now_iso(), 'season': nd.SEASON, 'first': FIRST, 'last': LAST, 'top': TOP,
        'counts': {'deep': len(deep), 'early': len(early), 'missed': len(missed)},
        'rates': {s: {k: int(signs[s][g.index].sum()) for k, g in (('deep', deep), ('early', early), ('missed', missed))} for s in SIGNS},
        'record': [{'signs': n, 'teams': int((count[reached.index] == n).sum()), 'deep': int((count[deep.index] == n).sum())} for n in range(4)],
        'middle': {s: [round(float(v), 1) for v in deep[s].quantile([.25, .75])] for s in SIGNS},
        'young': {**{k: round(float(g.young.mean()), 1) for k, g in (('deep', deep), ('early', early), ('missed', missed))},
                  'range': gap_range(past, 'young', np.random.default_rng(0))},
        'deep': [{'season': int(y), 'team': tm, 'result': r.result, 'qb': r.qb, 'qbSeason': int(r.qbSeason)} for (y, tm), r in deep.iterrows()],
        'teams': teams,
    })


if __name__ == '__main__':
    main()
