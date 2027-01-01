"""public/data/props.json: projected stat ranges for this week's games. See model.py for the method."""
import pathlib
import sys

import pandas as pd

HERE = pathlib.Path(__file__).resolve()
sys.path[:0] = [str(HERE.parents[1] / 'previews'), str(HERE.parent)]
import model  # noqa: E402
import nfldata as nd  # noqa: E402

LABEL = {'passing_yards': 'Pass yards', 'rushing_yards': 'Rush yards', 'receiving_yards': 'Receiving yards', 'receptions': 'Catches'}
ALLOWS = {'passing_yards': 'passing yards', 'rushing_yards': 'rushing yards to running backs',
          'receiving_yards': 'receiving yards', 'receptions': 'catches'}
PER_TEAM = {'passing_yards': 1, 'rushing_yards': 2, 'receiving_yards': 3, 'receptions': 3}


def main():
    weeks, g = nd.player_weeks(playoffs=True), nd.games()
    week = nd.current_week(g)
    status = nd.availability(week)
    gone = {p for p, s in status.items() if s['status'] in ('out', 'unlikely')}
    for r in nd.practice_watch(week).itertuples():
        status.setdefault(r.gsis_id, {'status': 'missed practice', 'note': str(r.practice_primary_injury).capitalize()})
    todo = g[(g.week == week) & g.home_score.isna()].sort_values(['gameday', 'gametime'])
    opp = {**dict(zip(todo.home_team, todo.away_team)), **dict(zip(todo.away_team, todo.home_team))}

    roster = nd.read(f'roster_{nd.SEASON}.csv').drop_duplicates('gsis_id').set_index('gsis_id')
    players = roster[roster.team.isin(opp) & ~roster.index.isin(gone)][['team', 'full_name', 'position']].copy()
    players['opponent'] = players.team.map(opp)

    # Quarterbacks: a sourced starter if we have one, otherwise whoever threw most in the team's last game.
    # Week 18 backups don't count in the playoffs, since many teams rest their starters.
    notes = nd.curated('previews/status.json')
    named = {t: s['id'] for t, s in notes['starters'].items()} if notes['week'] == week else {}
    qbs = weeks[(weeks.position == 'QB') & ((week <= 18) | (weeks.week != 18))].sort_values(['week', 'attempts'])
    starters, missing = {}, []
    for team in opp:
        mine = qbs[(qbs.team == team) & qbs.player_id.isin(players.index)]
        starters[team] = named.get(team) or (mine.player_id.iloc[-1] if len(mine) else None)

    results, tds = model.backtest(weeks[weeks.week <= 18], 8, min(week - 1, 18))
    spread = model.ranges(results)

    out, lines = {}, []
    for stat in model.STATS:
        pool = players[players.index.isin(starters.values())] if stat == 'passing_yards' else players[players.position != 'QB']
        p = model.project(weeks, week, stat, pool, gone)
        if stat == 'passing_yards':
            missing = [(t, pid) for t, pid in starters.items() if pid not in p.index]
        elif stat != 'rushing_yards':
            p = p[p.last_week >= week - 3 - (week > 18)]
        p = p[p.last_team == p.team]
        p = p.sort_values('proj', ascending=False).groupby('team').head(PER_TEAM[stat])
        p['stat'] = stat
        lines.append(p)
    lines = pd.concat(lines)

    chance = {}
    for stat in ('rushing_yards', 'receiving_yards'):
        sub = lines[lines.stat == stat]
        for pid, c in model.touchdown_chance(weeks, week, sub.index, sub.matchup * (1 + sub.backfill)).items():
            chance.setdefault(pid, float(c))

    for pid, r in lines.iterrows():
        digits = 1 if r.stat == 'receptions' else 0
        last = weeks[(weeks.player_id == pid) & (weeks.week < week)].sort_values('week')
        if r.stat == 'passing_yards':
            last = last[last.attempts >= 10]
        recent = [int(v) for v in last[r.stat].tail(5)]
        s = spread[r.stat]
        entry = out.setdefault(pid, {'id': pid, 'name': r.full_name, 'team': r.team, 'opp': r.opponent, 'pos': r.position,
                                     'status': status.get(pid), 'tdChance': chance.get(pid), 'lines': []})
        entry['lines'].append({
            'stat': r.stat, 'label': LABEL[r.stat], 'proj': round(float(r.proj), digits),
            'low': round(r.proj * s['low']), 'high': round(r.proj * s['high']),
            'avg': round(float(r.season_avg), 1), 'last5': recent,
            'oppRank': int(r.allowed_rank), 'oppAllows': round(float(r.allowed), 1), 'extraWork': bool(r.backfill >= 0.1),
            'matchup': round(float(r.matchup), 3),
        })

    # Ideas: the strongest matchup pushes, one per player and two per game at most
    ideas, per_game = [], {}
    ranked = sorted(((abs(l['matchup'] - 1), p, l) for p in out.values() if not p['status'] for l in p['lines'] if l['stat'] != 'receptions'
                     and (l['oppRank'] <= 6 or l['oppRank'] >= 27)), key=lambda x: -x[0])
    for lean, limit in (('more', 5), ('less', 3)):
        n = 0
        for _, p, l in ranked:
            game = tuple(sorted((p['team'], p['opp'])))
            if n == limit or (l['matchup'] > 1) != (lean == 'more') or per_game.get(game, 0) >= 2 or p['id'] in {i['id'] for i in ideas}:
                continue
            floor = {'passing_yards': 200, 'rushing_yards': 55, 'receiving_yards': 50}[l['stat']]
            # The matchup and his recent form have to point the same way
            if l['avg'] < floor or (l['proj'] > l['avg']) != (lean == 'more'):
                continue
            place = l['oppRank'] if lean == 'more' else 33 - l['oppRank']
            nth = '' if place == 1 else {2: 'second-', 3: 'third-', 4: 'fourth-', 5: 'fifth-', 6: 'sixth-'}[place]
            ideas.append({'id': p['id'], 'stat': l['stat'], 'lean': lean, 'place': place,
                          'reason': f"allows the {nth}{'most' if lean == 'more' else 'fewest'} {ALLOWS[l['stat']]} per game"})
            per_game[game] = per_game.get(game, 0) + 1
            n += 1

    order = {t: i for i, r in enumerate(todo.itertuples()) for t in (r.away_team, r.home_team)}
    data = {
        'updatedAt': nd.now_iso(), 'week': week,
        'games': [{'away': r.away_team, 'home': r.home_team, 'kickoff': r.kickoff} for r in todo.itertuples()],
        'players': sorted(out.values(), key=lambda p: (order[p['team']], ['QB', 'RB', 'FB', 'WR', 'TE'].index(p['pos']), -p['lines'][0]['proj'])),
        'ideas': ideas,
        'noQb': [{'team': t, 'name': roster.full_name.get(pid, '')} for t, pid in missing],
        'check': {'weeks': [8, min(week - 1, 18)], 'stats': [{'label': LABEL[k], **{a: round(b, 3) for a, b in v.items()}} for k, v in spread.items()],
                  'td': {'predicted': round(float(tds.chance.mean()), 3), 'actual': round(float(tds.hit.mean()), 3), 'n': int(len(tds))}},
    }
    nd.write('props', data)
    for i in ideas:
        p = out[i['id']]; l = next(x for x in p['lines'] if x['stat'] == i['stat'])
        print(i['lean'], p['name'], p['team'], 'v', p['opp'], l['label'], l['low'], l['proj'], l['high'], 'avg', l['avg'], i['reason'])
    print('no QB projection:', data['noQb'])


if __name__ == '__main__':
    main()
