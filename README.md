# Cover Zero

NFL playoff scenarios, a bracket game, player and game previews, and a style lab.

```sh
npm install
npm run dev      # local site
npm test
npm run build    # static files in dist/
```

The site is a single-page app, so the host must serve `index.html` for unknown paths.
Read [AGENTS.md](AGENTS.md) before changing anything.

## Keeping the season current

`npm run data:season` downloads the schedule and scores from nflverse, then rebuilds
`public/data/season.json` and `public/data/outlook.json` (odds and clinching scenarios). The
`npm run data:stakes` then rebuilds `final-stakes.json` from that schedule. The
"Refresh season data" workflow runs both on game days and commits any change to `main`. You can
also start it by hand from the repository's Actions tab. Its morning and manual runs also rebuild
`style-lab.json` with `scripts/style-lab/build.py`.

The same runs rebuild `blueprint.json` with `scripts/blueprint/build.py`, which compares this season's
teams with every conference finalist since 2013. After each season, run it once with `--history` to
add the finished season's rosters. It uses no contract or snap-count data, because the sites those
come from don't allow it to be republished.

`npm run data:draft` rebuilds `draft.json`, the race for a top 5 draft pick, from the same schedule. The
workflow runs it with the others. Who owns each traded pick is in `src/features/draft/race.ts`. The
prospects and team needs in `scripts/draft/board.json` are kept by hand: when one changes, edit the file,
move its `asOf` date and run the command again.

## Hosting

The site is live at https://nfl-ledger.sreekar-e.workers.dev.

`wrangler.jsonc` sets the site up for Cloudflare Workers static assets. When the repository is
connected there, the build command is `npm run build` and the deploy command is
`npx wrangler deploy`. Each push to `main`, data refreshes included, then goes live. If a commit
on `main` has no Cloudflare check on GitHub, make sure the Cloudflare app can access this
repository. The address also appears in `index.html`, for the image shown with shared links.
