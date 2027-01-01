# Refreshing previews, players and prop ideas

Needs Python 3.11+ and pandas. Run from the repo root, after games finish or injury reports come out:

```sh
python3 scripts/previews/build.py
python3 scripts/players/build.py
python3 scripts/props/build.py
```

Downloads are cached in `.cache/` for 30 minutes. Scores, stats, recaps, injuries and projections update by themselves. Three files are written by hand:

- `scripts/previews/notes.json`: headlines, stakes, storylines and key matchups for one week. Ignored once its `week` has passed.
- `scripts/previews/status.json`: injury news and starting quarterbacks the official report doesn't show yet, each with a source. A team's official game statuses replace these.
- `scripts/players/picks.json`: who to watch and why. Remove a team when it's eliminated.
