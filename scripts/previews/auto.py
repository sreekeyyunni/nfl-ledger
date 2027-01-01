"""Plain sentences for previews and recaps, written from the data alone.

These fill in whenever notes.json has nothing for a game, and replace its headline and stakes once
newer results have come in. Every sentence states something the data shows; nothing here guesses why.
"""
ROUNDS = {'WC': 'Wild card round', 'DIV': 'Divisional round', 'CON': 'Conference championship', 'SB': 'Super Bowl'}
NEXT = {'WC': 'goes on to the divisional round', 'DIV': 'plays for the conference title',
        'CON': 'goes to the Super Bowl', 'SB': 'is the champion'}
GOALS = ['top', 'division', 'berth']


WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']


def word(n):
    return WORDS[n] if n < 10 else str(n)


def pct(p, article=False):
    text = '<1%' if p < 0.01 else '>99%' if p > 0.99 else f'{round(p * 100)}%'
    an = text[0] == '8' or text in ('11%', '18%')
    return f"{'an' if an else 'a'} {text}" if article else text


def goal_name(goal, team):
    """`team` is {'name', 'conf', 'div'}."""
    return {'top': f"the {team['conf']} No. 1 seed", 'division': f"the {team['conf']} {team['div']}", 'berth': 'a playoff spot'}[goal]


def join(parts):
    return parts[0] if len(parts) == 1 else f"{', '.join(parts[:-1])} and {parts[-1]}"


def _own(sets, abbr, result):
    """Sets of results that include this team getting `result`, shortest first."""
    return sorted((s for s in sets if any(c['team'] == abbr and c['result'] == result for c in s)), key=len)


def _conditions(conds, abbr, teams):
    own = next(c for c in conds if c['team'] == abbr)
    parts = [('a win' if own['result'] == 'wins' else 'a loss') + (' or tie' if own['tie'] else '')]
    for c in conds:
        if c['team'] != abbr:
            parts.append(f"a {teams[c['team']]['name']} {'win' if c['result'] == 'wins' else 'loss'}{' or tie' if c['tie'] else ''}")
    return join(parts)


def team_stake(abbr, o, teams):
    """What this team plays for: {'weight', 'text', 'lock': goal it clinches by winning, 'out': True if a loss ends it}."""
    t = teams[abbr]
    out = {'weight': 0, 'text': None, 'lock': None, 'out': False}
    bits = []
    for goal in GOALS:
        sets = _own(o['clinch'].get(goal, []), abbr, 'wins')
        if sets:
            if len(sets[0]) == 1:
                out['lock'] = goal
            bits.append(f"clinch {goal_name(goal, t)} with {_conditions(sets[0], abbr, teams)}")
            out['weight'] = 1 if out['lock'] else 0.5
            break
    lose = _own(o['eliminated'], abbr, 'loses')
    if lose:
        out['out'] = len(lose[0]) == 1
        out['weight'] = max(out['weight'], 1 if out['out'] else 0.4)
        bits.append(f"are out with {_conditions(lose[0], abbr, teams)}")
    if bits:
        out['text'] = f"The {t['name']} {join(bits)}."
        return out
    swing = o['swing']
    if swing and swing['win'] - swing['loss'] > 0.03:
        out['weight'] = swing['win'] - swing['loss']
        out['text'] = f"By our projection, the {t['name']} make the playoffs {pct(swing['win'])} of the time with a win and {pct(swing['loss'])} with a loss."
    elif 'berth' in o['out']:
        out['text'] = f"The {t['name']} are out of the playoff race."
    else:
        have = next((g for g in GOALS if g in o['clinched']), None)
        if have:
            chase = next((g for g in GOALS[:GOALS.index(have)][::-1] if 0.01 <= o['odds'][g] <= 0.99), None)
            out['text'] = f"The {t['name']} already have {goal_name(have, t)}" + (f", with {pct(o['odds'][chase], article=True)} chance at {goal_name(chase, t)}." if chase else '.')
    return out


def stakes(game_type, away, home, outlook, week, teams):
    """(headline, text). Either can be None."""
    if game_type != 'REG':
        name = f"{teams[home]['conf']} championship" if game_type == 'CON' else ROUNDS[game_type]
        return name, f"{'The last game of the season' if game_type == 'SB' else 'Win or go home'}. The winner {NEXT[game_type]}."
    if not outlook or outlook['week'] != week:
        return None, None
    a, h = (team_stake(t, outlook['teams'][t], teams) for t in (away, home))
    if all('berth' in outlook['teams'][t]['out'] for t in (away, home)):
        return None, 'Neither team can make the playoffs.'
    text = ' '.join(s['text'] for s in (a, h) if s['text']) or None
    ta, th = teams[away], teams[home]
    if a['lock'] == h['lock'] == 'division' and (ta['conf'], ta['div']) == (th['conf'], th['div']):
        return f"Winner takes {goal_name('division', ta)}", text
    main, team = max(((a, ta), (h, th)), key=lambda x: x[0]['weight'])
    if main['lock']:
        return f"{team['name']} can clinch {goal_name(main['lock'], team)}", text
    if main['out']:
        return f"{team['name']} need this one to stay alive", text
    if main['weight'] >= 0.1:
        return f"A game the {team['name']} can't afford to lose", text
    return None, text


def form(results, name):
    """`results` is a list of 'W', 'L' or 'T', oldest first."""
    if len(results) < 5:
        return None
    run = 1
    while run < len(results) and results[-run - 1] == results[-1]:
        run += 1
    if run >= 3 and results[-1] != 'T':
        return f"The {name} have {'won' if results[-1] == 'W' else 'lost'} {word(run)} straight."
    wins = results[-5:].count('W')
    return f'The {name} have won {word(wins)} of their last five.' if wins else f"The {name} haven't won in their last five."


PHRASE = {'pass': ('passing game', 'pass defense', 'passing the ball', 'stopping the pass'),
          'rush': ('run game', 'run defense', 'running the ball', 'stopping the run'),
          'explosive': ('big plays', 'deep coverage', 'making big plays', 'preventing them'),
          'sack': ('pass protection', 'pass rush', 'avoiding sacks', 'getting to the quarterback')}


def nth(n):
    return f'{n}' + ('th' if 11 <= n % 100 <= 13 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th'))


def matchups(ratings, away, home, teams):
    """The two widest gaps between one team's offense and the other's defense."""
    gaps = []
    for off, deff in ((away, home), (home, away)):
        for k in PHRASE:
            o, d = int(ratings.at[off, f'off_{k}_rank']), int(ratings.at[deff, f'def_{k}_rank'])
            gaps.append((abs(o - d), off, deff, k, o, d))
    out = []
    for gap, off, deff, k, o, d in sorted(gaps, key=lambda x: -x[0])[:2]:
        if gap < 8:
            break
        unit, against, doing, stopping = PHRASE[k]
        better = off if o < d else deff
        out.append({'title': f"{teams[off]['name']} {unit} vs. {teams[deff]['name']} {'defense' if k == 'explosive' else against}",
                    'text': f"The {teams[off]['name']} rank {nth(o)} at {doing}, and the {teams[deff]['name']} rank {nth(d)} at {stopping}. Edge to the {teams[better]['name']}."})
    return out


def _clock(play):
    time = play.time.lstrip('0') if not play.time.startswith('00') else play.time[1:]
    return f'with {time} left in ' + ('overtime' if play.qtr > 4 else f"the {['first', 'second', 'third', 'fourth'][int(play.qtr) - 1]} quarter")


def recap_story(row, plays, stars, teams):
    """How the lead was won, then who did it, then turnovers if they were lopsided."""
    if row.home_score == row.away_score:
        return None
    won_home = row.home_score > row.away_score
    win, lose = (row.home_team, row.away_team) if won_home else (row.away_team, row.home_team)
    w, l = teams[win]['name'], teams[lose]['name']
    lead = (plays.total_home_score - plays.total_away_score) * (1 if won_home else -1)
    behind = plays[lead <= 0]
    after = plays[plays.play_id > behind.play_id.iloc[-1]]
    down = int(-lead.min())
    out = []
    if len(after):
        go = after.iloc[0]
        if down >= 7:
            out.append(f'The {w} trailed by {'as many as ' if down != 7 else ''}{down} and took the lead for good {_clock(go)}.')
        elif go.qtr >= 4:
            out.append(f'The {w} took the lead for good {_clock(go)}.')
        elif down <= 0:
            out.append(f'The {w} never trailed and led by as many as {int(lead.max())}.')
        else:
            out.append(f'The {w} went ahead for good {_clock(go)} and led by as many as {int(lead.max())}.')
    if stars:
        out.append(stars)
    # The team that fumbled, not the one with the ball at the snap: on a muffed punt they differ
    lost = {t: int(((plays.posteam == t) & (plays.interception == 1)).sum() + ((plays.fumbled_1_team == t) & (plays.fumble_lost == 1)).sum()) for t in (win, lose)}
    times = lambda n: ['none', 'once', 'twice'][n] if n < 3 else f'{word(n)} times'
    if lost[lose] - lost[win] >= 2:
        out.append(f"The {l} gave the ball away {times(lost[lose])}" + (f", the {w} {times(lost[win])}." if lost[win] else f" and the {w} never did."))
    elif lost[win] - lost[lose] >= 2:
        out.append(f"The {w} won despite giving the ball away {times(lost[win])}.")
    return ' '.join(out) or None


def star_line(w, team):
    """The winner's quarterback and his top target or runner, whoever gained more."""
    t = w[w.team == team]
    qb = t.nlargest(1, 'attempts').iloc[0]
    count = lambda n, noun: '' if not n else f" and {'a' if n == 1 else word(n)} {noun}{'s' if n > 1 else ''}"
    bits = []
    if qb.passing_yards >= 180:
        bits.append(f"{qb.player_display_name} threw for {int(qb.passing_yards)} yards{count(int(qb.passing_tds), 'touchdown')}")
    others = t[t.player_id != qb.player_id]
    run, rec = others.nlargest(1, 'rushing_yards').iloc[0], others.nlargest(1, 'receiving_yards').iloc[0]
    if run.rushing_yards >= 75 and run.rushing_yards >= rec.receiving_yards * 0.8:
        bits.append(f"{run.player_display_name} ran for {int(run.rushing_yards)}{'' if bits else ' yards'}{count(int(run.rushing_tds), 'score')}")
    elif rec.receiving_yards >= 75:
        bits.append(f"{rec.player_display_name} caught {int(rec.receptions)} passes for {int(rec.receiving_yards)}{'' if bits else ' yards'}{count(int(rec.receiving_tds), 'score')}")
    return f"{', and '.join(bits)}." if bits else None


def results(done, team):
    d = done[(done.home_team == team) | (done.away_team == team)].sort_values(['gameday', 'gametime'])
    diff = (d.home_score - d.away_score).where(d.home_team == team, d.away_score - d.home_score)
    return ['W' if x > 0 else 'L' if x < 0 else 'T' for x in diff]
