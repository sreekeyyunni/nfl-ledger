# Working in this repo

The site is called **Cover Zero**. The repository and the Cloudflare project stay `nfl-ledger`.

React, TypeScript and Vite, built to static files, with React Router. No backend.

## Where things go

| What | Where |
| --- | --- |
| A feature's page and its own components, CSS and logic | `src/features/<name>/` |
| Its data | `public/data/<name>.json` |
| The script that makes the data | `scripts/<name>/` |
| Shared components | `src/components/` |
| Team names, colors, divisions | `src/lib/teams.ts` |
| Design tokens | `src/styles/tokens.css` |

Each feature exports one page component from `src/features/<name>/index.tsx`. The routes and
menu already import it, so replace the placeholder and don't edit `src/app/`.

| Feature | Export | Route |
| --- | --- | --- |
| `home`, `picture`, `play` | `HomePage`, `PicturePage`, `PlayPage` | `/`, `/picture`, `/play` |
| `players`, `previews`, `props` | `PlayersPage`, `PreviewsPage`, `PropsPage` | `/players`, `/previews`, `/props` |
| `final-stakes` | `FinalStakesPage` | `/final-stakes` |
| `style-lab` | `StyleLabPage` | `/style-lab` |

Stay inside your feature's folders. If you need a shared component or token changed, say so in
your pull request instead of copying or overriding it.

## Code

- Load data with `useData<T>('<name>')` and show `<DataNotice>` while loading or on error.
- Wrap pages in `<Page title intro>`. Use `<Card>`, `<TeamBadge>`, `<UpdatedThrough>` and the
  `.button` classes before writing new ones.
- Use nflverse team abbreviations (the Rams are `LA`, Washington is `WAS`).
- Put feature CSS in a CSS module (`<name>.module.css`) so names can't collide.
- `npm test` and `npm run build` must pass.

## Design

- Use the tokens for color, type and space. Never hard-code a color, except team colors from
  `teams.ts`. Both light and dark themes come from the tokens; check both.
- `--turf` is for actions. `--flag` (yellow) marks the one thing on a page to notice.
- Headings use the condensed display face. Body text is never smaller than `--text-xs` (13px).
- Team badges, not logos: we don't have rights to the logos.
- Design for a 390px phone first. Wide tables scroll inside their own container; the page never
  scrolls sideways. Touch targets are at least 44px.
- Color is never the only signal. Pair it with a word or a mark.
- Write in plain sentence case, as you would to a friend who watches football.

## Data

- Never invent a number. If a stat isn't available, leave it out and say so in the pull request.
- Every data file carries `updatedAt` (an ISO timestamp), and the page shows it.
- Label our own projections as projections, and never present them as sportsbook lines.

## Pull requests

Work on a branch and open a pull request into `main`. Say where the data came from, how each
number is calculated, and what you tested.
