"""Shared nflverse loading for the previews, players and props scripts."""
import json
import pathlib
import re
import urllib.request
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

import pandas as pd

SEASON = 2026
ROOT = pathlib.Path(__file__).resolve().parents[2]
CACHE = ROOT / '.cache' / 'nflverse'
REL = 'https://github.com/nflverse/nflverse-data/releases/download'
URLS = {
    'games.csv': 'https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv',
    f'stats_player_week_{SEASON}.csv': f'{REL}/stats_player/stats_player_week_{SEASON}.csv',
    f'injuries_{SEASON}.csv': f'{REL}/injuries/injuries_{SEASON}.csv',
    f'roster_{SEASON}.csv': f'{REL}/rosters/roster_{SEASON}.csv',
    f'play_by_play_{SEASON}.csv.gz': f'{REL}/pbp/play_by_play_{SEASON}.csv.gz',
}
SKILL = ['QB', 'RB', 'FB', 'WR', 'TE']


def fetch(name, max_age_minutes=30):
    """Download a file once per half hour, so the three scripts share one copy."""
    path = CACHE / name
    now = datetime.now(timezone.utc).timestamp()
    if not path.exists() or now - path.stat().st_mtime > max_age_minutes * 60:
        CACHE.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix('.part')
        urllib.request.urlretrieve(URLS[name], tmp)
        tmp.replace(path)
    return path


def read(name):
    return pd.read_csv(fetch(name), low_memory=False)


def games():
    """Every game on the schedule, playoffs included. `kickoff` is a bare date until the league sets a time."""
    g = read('games.csv')
    g = g[g.season == SEASON].copy()
    g['kickoff'] = [kickoff_iso(r) for r in g.itertuples()]
    # Before Week 18 is scheduled, every game in it carries the same stand-in time
    last = g.week == 18
    if g[last].kickoff.nunique() == 1:
        g.loc[last, 'kickoff'] = g[last].gameday
    return g


def player_weeks(playoffs=False):
    p = read(f'stats_player_week_{SEASON}.csv')
    return p.copy() if playoffs else p[p.season_type == 'REG'].copy()


def regular(g):
    return g[g.game_type == 'REG']


def knocked_out(g):
    """Teams whose season is over: out of the race, or beaten in the playoffs."""
    path = ROOT / 'public' / 'data' / 'outlook.json'
    out = {t for t, o in json.loads(path.read_text())['teams'].items() if 'berth' in o['out']}
    post = g[(g.game_type != 'REG') & g.home_score.notna()]
    return out | {r.away_team if r.home_score > r.away_score else r.home_team for r in post.itertuples()}


def teams():
    """Abbreviation -> name, conf and div, read from the site's own list."""
    rows = re.findall(r"row\('(\w+)', '[^']+', '([^']+)', '(\w+)', '(\w+)'", (ROOT / 'src/lib/teams.ts').read_text())
    return {abbr: {'name': name, 'conf': conf, 'div': div} for abbr, name, conf, div in rows}


def current_week(g):
    """The first week with a game still to play."""
    left = g[g.home_score.isna()]
    return int(left.week.min()) if len(left) else int(g.week.max())


def kickoff_iso(row):
    if not isinstance(row.gametime, str):
        return row.gameday
    local = datetime.fromisoformat(f'{row.gameday}T{row.gametime}').replace(tzinfo=ZoneInfo('America/New_York'))
    return local.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def now_iso():
    return datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')


def curated(name):
    return json.loads((ROOT / 'scripts' / name).read_text())


def write(name, data):
    path = ROOT / 'public' / 'data' / f'{name}.json'
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1, allow_nan=False) + '\n')
    print(f'{path.relative_to(ROOT)}: {path.stat().st_size // 1024} KB')


def availability(week):
    """Player id -> {status, note}. Status is out, unlikely or questionable.

    Order of trust: not on the active roster, then the team's official game status, then our
    sourced notes in scripts/previews/status.json. Notes stop counting once the team has
    published game statuses, so an old note can't contradict the official report.
    """
    out = {}
    notes = curated('previews/status.json')
    inj = read(f'injuries_{SEASON}.csv')
    inj = inj[inj.week == week]
    official = set(inj[inj.report_status.notna()].team)
    for n in notes['players']:
        if notes['week'] == week and n['team'] not in official:
            out[n['id']] = {'status': n['status'], 'note': n['note'], 'source': n['source']}
    for r in inj[inj.report_status.notna()].itertuples():
        status = {'Out': 'out', 'Doubtful': 'unlikely', 'Questionable': 'questionable'}.get(r.report_status)
        if not status:
            continue
        injury = r.report_primary_injury if isinstance(r.report_primary_injury, str) else 'not disclosed'
        out[r.gsis_id] = {'status': status, 'note': injury.capitalize()}
    roster = read(f'roster_{SEASON}.csv').drop_duplicates('gsis_id')
    for r in roster[~roster.status.isin(['ACT', 'INA'])].itertuples():
        out[r.gsis_id] = {'status': 'out', 'note': 'Injured reserve' if r.status == 'RES' else 'Not on the active roster'}
    return out


def practice_watch(week):
    """Players who missed the latest practice and whose team has no official game status yet."""
    inj = read(f'injuries_{SEASON}.csv')
    inj = inj[inj.week == week]
    official = set(inj[inj.report_status.notna()].team)
    notes = curated('previews/status.json')
    if notes['week'] == week:
        official |= set(notes.get('final', []))  # teams whose final report we entered by hand
    dnp = inj[inj.practice_status.fillna('').str.startswith('Did Not') & ~inj.team.isin(official)]
    return dnp[~dnp.practice_primary_injury.fillna('').str.contains('Not injury related')]


def team_ratings(pbp):
    """Offense and defense per-play efficiency with league ranks (1 is best on both sides)."""
    p = pbp[(pbp.season_type == 'REG') & ((pbp['pass'] == 1) | (pbp.rush == 1)) & pbp.epa.notna()]
    cols = {}
    for side, team in (('off', 'posteam'), ('def', 'defteam')):
        cols[f'{side}_epa'] = p.groupby(team).epa.mean()
        cols[f'{side}_pass'] = p[p['pass'] == 1].groupby(team).epa.mean()
        cols[f'{side}_rush'] = p[p.rush == 1].groupby(team).epa.mean()
        # Explosive: a pass of 20+ yards or a run of 10+
        big = ((p['pass'] == 1) & (p.yards_gained >= 20)) | ((p.rush == 1) & (p.yards_gained >= 10))
        cols[f'{side}_explosive'] = big.groupby(p[team]).mean() * 100
        drop = p[p.qb_dropback == 1]
        cols[f'{side}_sack'] = drop.groupby(team).sack.mean() * 100
    t = pd.DataFrame(cols)
    for c in cols:
        low_is_good = (c.startswith('def') and c != 'def_sack') or c == 'off_sack'
        t[c + '_rank'] = t[c].rank(ascending=low_is_good, method='min').astype(int)
    return t
