"""public/data/cover.json: who the home cover shows for each team in its next games.

The starting quarterback, unless a teammate finished higher in the 2026 NFL Top 100 player vote.
An unranked quarterback counts as lower than anyone on the list. Players who are out or unlikely
to play are skipped. Each team lists its pick first, then its quarterback, so the page can fall
back when it has no picture of the first. overrides.json names a player by hand for a single game.
"""
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1] / 'previews'))
import nfldata as nd  # noqa: E402


def choose(starter, teammates, ranks, unavailable):
    """Player id for one team, or None. `teammates` is every id on its roster."""
    able = [i for i in teammates if i in ranks and i not in unavailable]
    best = min(able, key=ranks.get, default=None)
    if starter and starter not in unavailable:
        return best if best and ranks[best] < ranks.get(starter, 101) else starter
    return best


def starters(g, week):
    """Team -> quarterback id, from its latest listed game. Our sourced changes win in their week."""
    qbs = {}
    for r in g[g.week <= week].sort_values('week').itertuples():
        for team, qb in ((r.home_team, r.home_qb_id), (r.away_team, r.away_qb_id)):
            if isinstance(qb, str):
                qbs[team] = qb
    notes = nd.curated('previews/status.json')
    if notes['week'] == week:
        qbs.update({team: s['id'] for team, s in notes['starters'].items()})
    return qbs


def main():
    g = nd.games()
    first = nd.current_week(g)
    ranks = {p['id']: p['rank'] for p in nd.curated('cover/top100.json')['players']}
    overrides = nd.curated('cover/overrides.json')
    roster = nd.read(f'roster_{nd.SEASON}.csv').dropna(subset=['gsis_id']).drop_duplicates('gsis_id').set_index('gsis_id')
    out = {}
    for week in (first, first + 1):
        unavailable = {i for i, s in nd.availability(week).items() if s['status'] in ('out', 'unlikely')}
        qbs = starters(g, week)
        for r in g[(g.week == week) & g.home_score.isna()].itertuples():
            stars = {}
            for team in (r.away_team, r.home_team):
                pid = overrides.get(r.game_id, {}).get(team, {}).get('id')
                if not pid or pid in unavailable:
                    pid = choose(qbs.get(team), roster.index[roster.team == team], ranks, unavailable)
                qb = None if qbs.get(team) in unavailable else qbs.get(team)
                stars[team] = [{'id': i, 'name': roster.full_name[i], 'pos': roster.position[i]}
                               for i in dict.fromkeys([pid, qb]) if i in roster.index]
            out[r.game_id] = stars
    nd.write('cover', {'updatedAt': nd.now_iso(), 'week': first, 'games': out})


if __name__ == '__main__':
    main()
