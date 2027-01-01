"""Offline cross-check of the generated snapshot. No Gemini calls.

Pass a directory containing the two nflverse play_by_play_YEAR.csv.gz files
to use a local download, or omit it to read the public nflverse assets.
"""
import csv
import gzip
import json
import sys
from pathlib import Path

from build import DATA, FILMS, EXCLUDED, candidates, load_game


def audit(snapshot, schedule, load):
    films = snapshot['films']
    if len(films) != len(FILMS) or {f['video'] for f in films} != set(FILMS):
        raise ValueError('Missing, duplicate or unexpected video')
    refs = {(f['video'], p['playId']) for f in films for p in f['plays']}
    if len(snapshot['focus']) != 3 or len({m['matchup'] for m in snapshot['focus']}) != 3:
        raise ValueError('Expected three unique matchups')
    for m in snapshot['focus']:
        if m['matchup'] not in schedule or (m['video'], m['playId']) not in refs:
            raise ValueError('Invalid matchup or clip')
    for film in films:
        game, title, summary = FILMS[film['video']]
        if (film['game'], film['title'], film['summary']) != (game, title, summary):
            raise ValueError(f'Wrong matchup for {game}')
        plays = film['plays']
        if not 4 <= len(plays) <= 6 or len({p['playId'] for p in plays}) != len(plays):
            raise ValueError(f'Play count or duplicate in {game}')
        log = load(game)
        last = -1
        for p in plays:
            facts = log[p['playId']]
            if p['playId'] in EXCLUDED.get(film['video'], set()) or any(p[k] != v for k, v in facts.items()):
                raise ValueError(f"Play {p['playId']} conflicts with nflverse")
            if not last < p['second'] < 1350 or p['confidence'] not in ('high', 'medium', 'low'):
                raise ValueError('Check clip time and confidence')
            last = p['second']
        print(game, len(plays), 'plays matched nflverse')


if __name__ == '__main__':
    def load(game):
        if len(sys.argv) == 1:
            return load_game(game)
        with gzip.open(Path(sys.argv[1]) / f'play_by_play_{game[:4]}.csv.gz', 'rt') as stream:
            return candidates(game, csv.DictReader(stream))

    season = json.loads(DATA.with_name('season.json').read_text())
    audit(json.loads(DATA.read_text()), {g['id'] for g in season['games']}, load)
