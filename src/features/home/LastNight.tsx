import { Link } from 'react-router'
import { TeamBadge } from '@/components'
import { formatRecord, groupBy, recapHeadline, roundName, type Record3 } from '@/features/previews/format'
import { percent, status, type OutlookData } from '@/lib/nfl/outlook'
import type { Game, SeasonData } from '@/lib/nfl/types'
import { getTeam } from '@/lib/teams'
import { useFavoriteTeam } from '@/lib/theme'
import { useData } from '@/lib/useData'
import css from './home.module.css'
import { lastNight } from './nextDay'
import { useNow } from './NextMatchups'

/** The parts of a recap in previews.json shown here */
interface Recap {
  id: string; overtime: boolean; comeback: number; story: string | null
  turning: { team: string; when: string; text: string; swing: number }[]
  leaders: Record<'away' | 'home', { role: string; name: string; line: string }[]> | null
}

/** Nights with more games than this get one short entry each */
const FEW = 3
const SIDES = ['away', 'home'] as const
const nick = (team: string) => getTeam(team).name

/** What happened the day before. Gone on days after nobody played. */
export function LastNight({ season, outlook }: { season: SeasonData; outlook: OutlookData | null }) {
  const now = useNow()
  const favorite = useFavoriteTeam()
  const previews = useData<{ recaps: Recap[] }>('previews')
  const films = useData<{ films: { game: string }[] }>('film-room')
  const night = lastNight(season.games, now)
  // Without recaps we still have the scores
  if (!night || previews.status === 'loading') return null
  const recaps = new Map(previews.status === 'ready' ? previews.data.recaps.map((r) => [r.id, r]) : [])
  const plays = (g: Game) => g.away === favorite || g.home === favorite
  const games = [...night.games].sort((a, b) => Number(plays(b)) - Number(plays(a)))
  const few = games.length <= FEW
  const filmed = films.status === 'ready' && games.some((g) => films.data.films.some((f) => f.game === g.id))
  return (
    <section className={css.section}>
      <h2>{night.title}</h2>
      <ul className={few ? css.night : css.nights}>
        {games.map((g) => few
          ? <Told key={g.id} g={g} recap={recaps.get(g.id)} season={season} outlook={outlook} />
          : <Brief key={g.id} g={g} recap={recaps.get(g.id)} />)}
      </ul>
      <p className={css.links}><Link to="/previews?view=results">{games.length > 1 ? 'Read the full recaps' : 'Read the full recap'}</Link>{filmed && <Link to="/film-room">Watch the film breakdown</Link>}<Link to="/picture">See the playoff picture now</Link></p>
    </section>
  )
}

const headline = (g: Game, recap?: Recap) => recapHeadline({
  away: g.away, home: g.home, awayScore: g.awayScore!, homeScore: g.homeScore!,
  overtime: recap?.overtime ?? false, comeback: recap?.comeback ?? 0,
})

function Score({ g }: { g: Game }) {
  return SIDES.map((side) => (
    <p key={side} className={css.team} data-lost={side === 'away' ? g.awayScore! < g.homeScore! : g.homeScore! < g.awayScore!}>
      <TeamBadge team={g[side]} size="lg" /> <span>{nick(g[side])}</span> <b>{side === 'away' ? g.awayScore : g.homeScore}</b>
    </p>
  ))
}

function Told({ g, recap, season, outlook }: { g: Game; recap?: Recap; season: SeasonData; outlook: OutlookData | null }) {
  const key = recap?.turning.length ? recap.turning.reduce((a, b) => (b.swing > a.swing ? b : a)) : null
  const after = g.type === 'REG' ? SIDES.flatMap((side) => standing(g[side], season, outlook) ?? []) : playoff(g)
  const stars = recap?.leaders
    ? groupBy(SIDES.flatMap((side) => recap.leaders![side].filter((l) => l.role === 'Passing' || l.role === 'Receiving').map((l) => ({ ...l, team: g[side] }))), (l) => l.team)
    : []
  return (
    <li>
      <div className={css.score}>
        <p className={css.when}>Final{recap?.overtime && ', overtime'}</p>
        <Score g={g} />
        {after.map((line) => <p key={line} className={css.quiet}>{line}</p>)}
      </div>
      <div className={css.story}>
        <h3>{headline(g, recap)}</h3>
        {recap?.story && <p>{recap.story}</p>}
        {!recap?.leaders && <p className={css.quiet}>The full recap follows when the play-by-play is in, usually the next morning.</p>}
        {recap?.leaders && <dl>
          {key && <div><dt>The biggest play</dt><dd>{key.text}, {key.when}. The {nick(key.team)}’ win chance went up {key.swing} points.</dd></div>}
          {stars.length > 0 && <div><dt>Top performers</dt>{stars.map(([team, lines]) => lines.map((l) => <dd key={team + l.role}><b>{l.name}</b>, {nick(team)}: {l.line}</dd>))}</div>}
        </dl>}
      </div>
    </li>
  )
}

function Brief({ g, recap }: { g: Game; recap?: Recap }) {
  return (
    <li>
      <h3>{headline(g, recap)}</h3>
      {recap?.story && <p>{recap.story}</p>}
    </li>
  )
}

/** "Bengals (11-5): won the AFC North" */
function standing(team: string, season: SeasonData, outlook: OutlookData | null): string | null {
  const o = outlook?.teams[team]
  if (!o) return null
  const record: Record3 = [0, 0, 0]
  for (const g of season.games) {
    if (g.type !== 'REG' || g.homeScore === null || g.awayScore === null || (g.home !== team && g.away !== team)) continue
    const diff = (g.homeScore - g.awayScore) * (g.home === team ? 1 : -1)
    record[diff > 0 ? 0 : diff < 0 ? 1 : 2]++
  }
  const s = status(team, o)
  const text = s === 'Out' ? 'out of the playoff race'
    : s ? s[0].toLowerCase() + s.slice(1).replace(/^on /, 'on the ')
      : `make the playoffs in ${percent(o.odds.berth)} of our simulations`
  return `${nick(team)} (${formatRecord(record)}): ${text}`
}

function playoff(g: Game): string[] {
  const [winner, loser] = g.homeScore! > g.awayScore! ? [g.home, g.away] : [g.away, g.home]
  if (g.type === 'SB') return [`The ${nick(winner)} are champions.`]
  const next = { WC: 'DIV', DIV: 'CON', CON: 'SB' }[g.type as 'WC' | 'DIV' | 'CON']
  const round = roundName(next, g.week + 1)
  return [`The ${nick(winner)} go on to the ${round === 'Super Bowl' ? round : round.toLowerCase()}. The ${nick(loser)} are out.`]
}
