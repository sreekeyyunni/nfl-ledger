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
| Favorite team and its colors | `src/lib/theme.ts` |

Each feature exports one page component from `src/features/<name>/index.tsx`. The routes and
menu already import it, so replace the placeholder and don't edit `src/app/`.

| Feature | Export | Route |
| --- | --- | --- |
| `home`, `picture`, `play` | `HomePage`, `PicturePage`, `PlayPage` | `/`, `/picture`, `/play` |
| `players`, `previews`, `props` | `PlayersPage`, `PreviewsPage`, `PropsPage` | `/players`, `/previews`, `/props` |
| `final-stakes` | `FinalStakesPage` | `/final-stakes` |
| `draft` | `DraftPage` | `/draft` |
| `blueprint` | `BlueprintPage` | `/blueprint` |
| `film-room` | `FilmRoomPage` | `/film-room` |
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
- The default colors are black and white with a little field green. Picking a favorite team on the
  home page swaps the brand tokens for that team's colors (`src/lib/theme.ts`), so anything
  brand-colored must use them.
- `--accent` is for links, selected states and bars. `--pop` (green) marks the one thing on a page to
  notice, so use it sparingly. On a `--band` background, use `--on-band` for text and `--band-pop`
  instead of `--pop`. `--field` is the playing field behind the title-odds chart; use `--on-field` on it.
- One font everywhere, Archivo (`--font`). Headings and big numbers are the same font, heavy (800) and
  a little wide (`font-stretch: 112%`). Don't add a second font, italics or all-caps headings.
- Body text is 16 to 18px. Nothing that reads as a sentence goes below 16px. `--text-xs` (14px) is only
  for labels, table heads, badges and photo credits.
- Space sits on an 8-point grid: every margin, padding and gap is a multiple of 8px, from `--s1` to
  `--s7`. Smaller nudges are only for lining up marks inside a chart or a badge.
- Separate things with rules and space, not boxes. `.card` is a rule on top of a block. Keep outlines
  for things people press.
- `<TeamBadge>` is a swatch of the team's two colors, next to its name. Pass `named` where the name
  isn't shown. No logos: we don't have rights to them.
- Design for a 390px phone first. Wide tables scroll inside their own container; the page never
  scrolls sideways. Touch targets are at least 48px.
- Color is never the only signal. Pair it with a word or a mark.
- Write in plain sentence case, as you would to a friend who watches football.

## Film Room

`scripts/film-room/films.json` names the two videos. Choose the games with `rank.ts`, which uses The Final
Stakes' math on the last finished week, and use videos from official NFL or team channels. Then start the
Film Room workflow by hand. The free Gemini limit is 20 requests a day, and two videos use up to 18. Check
the notes against nflverse before merging them.

## Data

- Never invent a number. If a stat isn't available, leave it out and say so in the pull request.
- Every data file carries `updatedAt` (an ISO timestamp), and the page shows it.
- Label our own projections as projections, and never present them as sportsbook lines.

## Pull requests

Work on a branch and open a pull request into `main`. Say where the data came from, how each
number is calculated, and what you tested.
