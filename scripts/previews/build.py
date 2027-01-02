"""public/data/previews.json: this week's previews and recaps of finished games.

Ranks, records, injuries, box scores and turning points come from nflverse. The headline, stakes,
story and key matchups come from notes.json when someone has written them for the week; auto.py writes
them from the data otherwise. Hand-written headlines and stakes stop showing once newer results are in.
"""
import json
import pathlib
import sys

import pandas as pd

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import auto  # noqa: E402
import nfldata as nd  # noqa: E402

UNITS = [('pass', 'Passing'), ('rush', 'Running'), ('explosive', 'Big plays'), ('sack', 'Protection vs. pass rush')]


def record(done, team):
    h, a = done[done.home_team == team], done[done.away_team == team]
    d = pd.concat([h.home_score - h.away_score, a.away_score - a.home_score])
    return [int((d > 0).sum()), int((d < 0).sum()), int((d == 0).sum())]


def unit_ranks(ratings, off, deff):
    return [{'label': label, 'off': int(ratings.at[off, f'off_{k}_rank']), 'def': int(ratings.at[deff, f'def_{k}_rank'])}
            for k, label in UNITS]


def injuries(status, missed, team, roster, weeks, week):
    """Players ruled out or in doubt, then (until the team names game statuses) the ones who missed the
    latest practice. Long-term injured reserve is left off."""
    use = weeks[weeks.week >= week - 4].groupby('player_id')[['attempts', 'carries', 'targets']].sum().sum(axis=1)
    rows = []
    for r in roster[roster.team == team].itertuples():
        s = status.get(r.gsis_id)
        if not s or r.status not in ('ACT', 'INA'):
            continue
        skill = r.position in nd.SKILL
        rows.append({'name': r.full_name, 'pos': r.position, 'status': s['status'], 'note': s['note'],
                     **({'source': s['source']} if 'source' in s else {}), '_k': (not skill, -use.get(r.gsis_id, 0))})
    for r in missed[(missed.team == team) & ~missed.gsis_id.isin(status)].itertuples():
        usage = use.get(r.gsis_id, 0)
        if r.position in nd.SKILL and usage < 8:
            continue
        injury = r.practice_primary_injury if isinstance(r.practice_primary_injury, str) else 'not disclosed'
        rows.append({'name': r.full_name, 'pos': r.position, 'status': 'missed practice', 'note': injury.capitalize(), '_k': (r.position not in nd.SKILL, -usage)})
    rows.sort(key=lambda x: (['out', 'unlikely', 'questionable', 'missed practice'].index(x['status']), x['_k']))
    for r in rows:
        del r['_k']
    return rows


def leaders(w, team):
    t = w[w.team == team]
    out = []
    qb = t.nlargest(1, 'attempts').iloc[0]
    line = f'{int(qb.completions)}/{int(qb.attempts)}, {int(qb.passing_yards)} yards, {int(qb.passing_tds)} TD, {int(qb.passing_interceptions)} INT'
    out.append({'role': 'Passing', 'name': qb.player_display_name, 'line': line})
    for role, yds, n, td, word in (('Rushing', 'rushing_yards', 'carries', 'rushing_tds', 'carries'),
                                   ('Receiving', 'receiving_yards', 'receptions', 'receiving_tds', 'catches')):
        p = t.nlargest(1, yds).iloc[0]
        tds = f', {int(p[td])} TD' if p[td] else ''
        out.append({'role': role, 'name': p.player_display_name, 'line': f'{int(p[n])} {word}, {int(p[yds])} yards{tds}'})
    d = t.assign(s=t.def_sacks * 2 + t.def_interceptions * 3 + t.def_fumbles_forced * 2 + t.def_tds * 4 + t.def_pass_defended).nlargest(1, 's').iloc[0]
    bits = [f'{d[c]:g} {one if d[c] == 1 else many}' for c, one, many in (
        ('def_sacks', 'sack', 'sacks'), ('def_interceptions', 'interception', 'interceptions'),
        ('def_fumbles_forced', 'forced fumble', 'forced fumbles'), ('def_pass_defended', 'pass defended', 'passes defended'))
            if d[c] and not (c == 'def_pass_defended' and d.def_interceptions)]
    if bits:
        out.append({'role': 'Defense', 'name': d.player_display_name, 'line': ', '.join(bits)})
    return out


def key_player(w, teams):
    """The biggest box score on the winning team (either team after a tie), with the stats behind it.

    Offense is ranked by PPR fantasy points. Defense uses 5 a sack, 6 an interception or touchdown,
    3 a forced fumble and 1 a tackle for loss or pass defended, so a takeover game can beat a good one on offense.
    """
    t = w[w.team.isin(teams)]
    d = (t.def_sacks * 5 + (t.def_interceptions + t.def_tds) * 6 + t.def_fumbles_forced * 3
         + t.def_tackles_for_loss + t.def_pass_defended).fillna(0)
    off = t.fantasy_points_ppr.fillna(0)
    best = (off.clip(lower=0) + d).idxmax()
    p = t.loc[best]
    n = lambda col: 0 if pd.isna(p[col]) else float(p[col])
    stat = lambda col, one, many: {'value': f'{n(col):g}', 'label': one if n(col) == 1 else many}
    if d[best] > off[best]:
        stats = [stat(*c) for c in (('def_sacks', 'sack', 'sacks'), ('def_interceptions', 'interception', 'interceptions'),
                                    ('def_tds', 'touchdown', 'touchdowns'), ('def_fumbles_forced', 'forced fumble', 'forced fumbles'),
                                    ('def_tackles_for_loss', 'tackle for loss', 'tackles for loss'), ('def_pass_defended', 'pass defended', 'passes defended'))
                 if n(c[0])][:3]
    elif n('attempts') >= 10:
        stats = [{'value': f"{n('completions'):g}/{n('attempts'):g}", 'label': 'passing'}, stat('passing_yards', 'passing yard', 'passing yards'),
                 stat('passing_tds', 'passing touchdown', 'passing touchdowns')]
        if n('rushing_tds'):
            stats.append(stat('rushing_tds', 'rushing touchdown', 'rushing touchdowns'))
        elif n('rushing_yards') >= 40:
            stats.append(stat('rushing_yards', 'rushing yard', 'rushing yards'))
    else:
        rush, rec = n('rushing_yards'), n('receiving_yards')
        tds = {'value': f"{n('rushing_tds') + n('receiving_tds'):g}", 'label': 'touchdown' if n('rushing_tds') + n('receiving_tds') == 1 else 'touchdowns'}
        if rush > rec:
            stats = [stat('carries', 'carry', 'carries'), stat('rushing_yards', 'rushing yard', 'rushing yards')]
            other = stat('receiving_yards', 'receiving yard', 'receiving yards') if rec >= 20 else None
        else:
            stats = [stat('receptions', 'catch', 'catches'), stat('receiving_yards', 'receiving yard', 'receiving yards')]
            other = stat('rushing_yards', 'rushing yard', 'rushing yards') if rush >= 20 else None
        stats += [tds] * (tds['value'] != '0') + [other] * bool(other)
    return {'id': p.player_id, 'name': p.player_display_name, 'team': p.team, 'pos': p.position, 'stats': stats}


def describe(p, names, nicknames):
    """A plain sentence for a play, or None for plays we can't describe cleanly."""
    who = lambda col, alt: names.get(p[col]) or p[alt]
    yds = f'{int(p.yards_gained)} yards' if p.yards_gained != 1 else '1 yard' if pd.notna(p.yards_gained) else ''
    fourth = ' on fourth down' if p.down == 4 else ''
    if p.play_type == 'field_goal':
        verb = {'made': 'makes', 'missed': 'misses', 'blocked': 'has blocked'}[p.field_goal_result]
        return f"{who('kicker_player_id', 'kicker_player_name')} {verb} a {int(p.kick_distance)}-yard field goal"
    if p.interception == 1:
        return f"{who('interception_player_id', 'interception_player_name')} intercepts {who('passer_player_id', 'passer_player_name')}" + (' and returns it for a touchdown' if p.return_touchdown == 1 else '')
    if p.fumble_lost == 1:
        return f"{who('fumbled_1_player_id', 'fumbled_1_player_name')} loses a fumble" + (', returned for a touchdown' if p.return_touchdown == 1 else '')
    if p.sack == 1:
        by = names.get(p.sack_player_id)
        return f"{by} sacks {who('passer_player_id', 'passer_player_name')}{fourth}" if by else f"{who('passer_player_id', 'passer_player_name')} is sacked{fourth}"
    if p.fourth_down_failed == 1:
        return f'{nicknames[p.posteam]} stopped on fourth down'
    if p.wpa < 0:
        return None
    score = ' for a touchdown' if p.touchdown == 1 and p.td_team == p.posteam else ''
    if p.complete_pass == 1:
        return f"{who('passer_player_id', 'passer_player_name')} hits {who('receiver_player_id', 'receiver_player_name')} for {yds}{fourth}" + (' and a touchdown' if score else '')
    if p.play_type == 'run' and pd.notna(p.rusher_player_id) and p.yards_gained > 0:
        return f"{who('rusher_player_id', 'rusher_player_name')} runs for {yds}{fourth}" + (' and a touchdown' if score else '')
    return None


def turning_points(pbp, names, nicknames):
    p = pbp[pbp.wpa.notna() & (pbp.qb_spike != 1) & (pbp.qb_kneel != 1) & (pbp.two_point_attempt != 1)]
    out = []
    for _, r in p.reindex(p.wpa.abs().sort_values(ascending=False).index).iterrows():
        text = abs(r.wpa) >= 0.08 and describe(r, names, nicknames)
        if text:
            team = r.posteam if r.wpa > 0 else r.defteam
            out.append({'i': int(r.play_id), 'team': team, 'when': ('OT' if r.qtr > 4 else f'Q{int(r.qtr)}') + f' {r.time.lstrip("0") if not r.time.startswith("00") else r.time[1:]}',
                        'text': text, 'swing': round(abs(float(r.wpa)) * 100)})
        if len(out) == 3 or abs(r.wpa) < 0.08:
            break
    return sorted(({k: v for k, v in o.items() if k != 'i'} | {'_i': o['i']} for o in out), key=lambda o: o['_i'])


def recap(row, pbp, weeks, names, teams, stories):
    nicknames = {t: x['name'] for t, x in teams.items()}
    p = pbp[pbp.game_id == row.game_id].sort_values('play_id') if len(pbp) else pbp
    w = weeks[weeks.game_id == row.game_id]
    base = {'id': row.game_id, 'type': row.game_type, 'week': int(row.week), 'away': row.away_team, 'home': row.home_team, 'kickoff': row.kickoff,
            'awayScore': int(row.away_score), 'homeScore': int(row.home_score), 'overtime': bool(row.overtime == 1),
            'story': stories.get(row.game_id), 'comeback': 0, 'quarters': [], 'turning': [], 'leaders': None, 'star': None}
    if not len(p) or set(w.team) != {row.away_team, row.home_team}:
        return base  # the score is in, but the play-by-play and box score come overnight
    line, a0, h0 = [], 0, 0
    for q, x in p[p.qtr.notna()].groupby('qtr'):
        a, h = int(x.total_away_score.max()), int(x.total_home_score.max())
        line.append({'q': 'OT' if q > 4 else str(int(q)), 'away': a - a0, 'home': h - h0})
        a0, h0 = a, h
    if (a0, h0) != (int(row.away_score), int(row.home_score)):
        print(f'{row.game_id}: quarter scores add to {a0}-{h0}, final is {row.away_score}-{row.home_score}. Showing the score alone.')
        return base
    points = turning_points(p, names, nicknames)
    for t in points:
        del t['_i']
    lead = (p.total_home_score - p.total_away_score) * (1 if row.home_score > row.away_score else -1)
    winner = row.home_team if row.home_score > row.away_score else row.away_team
    return {**base, 'story': base['story'] or auto.recap_story(row, p, auto.star_line(w, winner), teams),
            'comeback': int(max(0, -lead.min())), 'quarters': line, 'turning': points,
            'leaders': {'away': leaders(w, row.away_team), 'home': leaders(w, row.home_team)},
            'star': key_player(w, [row.away_team, row.home_team] if row.home_score == row.away_score else [winner])}


def main():
    g, weeks = nd.games(), nd.player_weeks(playoffs=True)
    pbp = nd.read(f'play_by_play_{nd.SEASON}.csv.gz')
    week = nd.current_week(g)
    done = g[g.home_score.notna()]
    season = nd.regular(done)  # records don't count playoff games
    status, missed = nd.availability(week), nd.practice_watch(week)
    roster = nd.read(f'roster_{nd.SEASON}.csv').drop_duplicates('gsis_id')
    names = dict(zip(roster.gsis_id, roster.full_name))
    teams = nd.teams()
    outlook = json.loads((nd.ROOT / 'public/data/outlook.json').read_text())
    ratings = nd.team_ratings(pbp)
    notes = nd.curated('previews/notes.json')
    by_game = {(n['away'], n['home']): n for n in notes['games']} if notes['week'] == week else {}
    stale = bool((done.gameday >= notes['written']).any())

    previews = []
    for r in g[(g.week == week) & g.home_score.isna()].sort_values(['gameday', 'gametime']).itertuples():
        n = by_game.get((r.away_team, r.home_team), {})
        headline, stakes = auto.stakes(r.game_type, r.away_team, r.home_team, outlook, week, teams)
        if not stale:
            headline, stakes = n.get('headline') or headline, n.get('stakes') or stakes
        form = [auto.form(auto.results(done, t), teams[t]['name']) for t in (r.away_team, r.home_team)]
        past = done[((done.home_team == r.home_team) & (done.away_team == r.away_team)) | ((done.home_team == r.away_team) & (done.away_team == r.home_team))]
        previews.append({
            'id': r.game_id, 'away': r.away_team, 'home': r.home_team, 'kickoff': r.kickoff, 'type': r.game_type,
            'records': {'away': record(season, r.away_team), 'home': record(season, r.home_team)},
            'tv': n.get('tv'), 'headline': headline, 'stakes': stakes,
            'story': n.get('story') or ' '.join(f for f in form if f) or None,
            'matchups': n.get('matchups') or auto.matchups(ratings, r.away_team, r.home_team, teams),
            'units': {'away': unit_ranks(ratings, r.away_team, r.home_team), 'home': unit_ranks(ratings, r.home_team, r.away_team)},
            'overall': {t: {'off': int(ratings.at[t, 'off_epa_rank']), 'def': int(ratings.at[t, 'def_epa_rank'])} for t in (r.away_team, r.home_team)},
            'injuries': {'away': injuries(status, missed, r.away_team, roster, weeks, week), 'home': injuries(status, missed, r.home_team, roster, weeks, week)},
            'lastMeeting': [{'week': int(m.week), 'away': m.away_team, 'home': m.home_team, 'awayScore': int(m.away_score), 'homeScore': int(m.home_score)} for m in past.itertuples()],
        })
    unused = set(by_game) - {(p['away'], p['home']) for p in previews} - {(r.away_team, r.home_team) for r in done[done.week == week].itertuples()}
    if unused:
        sys.exit(f'notes.json names games that are not on the schedule: {unused}')

    recaps = [recap(r, pbp, weeks, names, teams, notes.get('recaps', {})) for r in done[done.week >= week - 1].sort_values(['gameday', 'gametime'], ascending=False).itertuples()]
    nd.write('previews', {'updatedAt': nd.now_iso(), 'week': week, 'sources': notes['sources'] if by_game else [],
                          'previews': previews, 'recaps': recaps})
    pending = [r['id'] for r in recaps if not r['quarters']]
    if pending:
        print('score in, play-by-play pending:', pending)


if __name__ == '__main__':
    main()
