# Refreshing previews, players and prop ideas

The "Refresh season data" workflow runs all three scripts three times a day and again whenever a new final score comes in, and commits the results to `main`. Previews follow the schedule through the Super Bowl. To run them yourself:

Needs Python 3.11+ and pandas. Run from the repo root, after `npm run data:season`:

```sh
python3 scripts/previews/build.py
python3 scripts/players/build.py
python3 scripts/props/build.py
```

Downloads are cached in `.cache/` for 30 minutes. Nothing has to be written by hand: `auto.py` writes each headline, stakes line, story and recap from the data. A new final shows its score at once; its full recap follows when nflverse posts the play-by-play, usually the next morning. Three optional files add to that:

- `scripts/previews/notes.json`: headlines, stakes, storylines and key matchups for one week. Ignored once its `week` has passed. Its headlines and stakes also stop showing once a game on or after its `written` date is final, because they may no longer be true.
- `scripts/previews/status.json`: injury news and starting quarterbacks the official report doesn't show yet, each with a source. A team's official game statuses replace these. List a team under `final` once its whole final report is entered, so its missed practices stop showing.
- `scripts/players/picks.json`: who to watch and why. Eliminated teams drop off by themselves.

## The home cover

`scripts/cover/build.py` picks who the cover shows: the starting quarterback, unless a healthy teammate finished higher in the 2026 Top 100 vote (`scripts/cover/top100.json`). `scripts/cover/overrides.json` names a player for one game. The refresh workflow runs it with the others.

Pictures come from `public/photos/<player id>.webp` first. Only use freely licensed photos, check the license on the photo's own page, crop or resize only, and record the credit in `src/features/home/photos.ts`. With no photo, the page uses the drawn portrait, then the team's city print.
