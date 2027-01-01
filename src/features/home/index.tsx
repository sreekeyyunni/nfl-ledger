import { Link } from 'react-router'
import { DataNotice, TeamBadge, UpdatedThrough } from '@/components'
import { DriveChart } from '@/components/playoffs/DriveChart'
import { kickoffLabel } from '@/lib/nfl/kickoff'
import { goalName, percent, type OutlookData } from '@/lib/nfl/outlook'
import type { Game, SeasonData } from '@/lib/nfl/types'
import { getTeam } from '@/lib/teams'
import { useData } from '@/lib/useData'
import css from './home.module.css'

/** What a team plays for this week: what a win locks up, or how far its chances move. */
function stake(team: string, o: OutlookData['teams'][string]): { weight: number; text: string } | null {
  const name = getTeam(team).name
  const lock = (['top', 'division', 'berth'] as const).find((g) =>
    o.clinch[g]?.some((set) => set.length === 1 && set[0].team === team && set[0].result === 'wins'))
  const swing = o.swing ? o.swing.win - o.swing.loss : 0
  if (lock) return { weight: swing + 0.5, text: `${name} clinch ${lock === 'berth' ? 'a playoff spot' : `the ${goalName(lock, team)}`} with a win` }
  if (swing > 0.03) return { weight: swing, text: `${name} make it ${percent(o.swing!.win)} of the time with a win, ${percent(o.swing!.loss)} with a loss` }
  return null
}

function Stakes({ season, outlook }: { season: SeasonData; outlook: OutlookData }) {
  const games = season.games
    .filter((g) => g.week === outlook.week && g.homeScore === null)
    .map((g) => ({ g, stakes: [g.away, g.home].flatMap((t) => stake(t, outlook.teams[t]) ?? []) }))
    .filter((x) => x.stakes.length)
    .map((x) => ({ ...x, weight: x.stakes.reduce((a, s) => a + s.weight, 0) }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 6)
  if (!games.length) return null
  return (
    <section className={css.section}>
      <h2>Week {outlook.week}: the games that decide it</h2>
      <ul className={css.games}>
        {games.map(({ g, stakes }) => <StakeCard key={g.id} g={g} lines={stakes.map((s) => s.text)} />)}
      </ul>
      <p><Link to="/picture">See every clinching scenario</Link></p>
    </section>
  )
}

function StakeCard({ g, lines }: { g: Game; lines: string[] }) {
  return (
    <li className="card">
      <h3 className={css.match}>
        <TeamBadge team={g.away} /> {getTeam(g.away).name} <span>at</span> <TeamBadge team={g.home} /> {getTeam(g.home).name}
      </h3>
      <p className="updated">{kickoffLabel(g.kickoff)}</p>
      <ul className={css.lines}>{lines.map((l) => <li key={l}>{l}</li>)}</ul>
    </li>
  )
}

const MORE = [
  { to: '/previews', title: 'Previews', text: 'The weekend’s biggest games and the matchups inside them.' },
  { to: '/players', title: 'Players', text: 'Who to watch on each contender, and why.' },
  { to: '/props', title: 'Prop ideas', text: 'Our projected stat ranges. Ideas, not sportsbook lines.' },
  { to: '/style-lab', title: 'Style lab', text: 'How each contender plays, and whose style beats whose.' },
]

export function HomePage() {
  const season = useData<SeasonData>('season')
  const outlook = useData<OutlookData>('outlook')
  const ready = season.status === 'ready' && outlook.status === 'ready'
  const leaders = outlook.status === 'ready'
    ? Object.entries(outlook.data.teams)
      .map(([team, o]) => ({ team, value: o.odds.superBowl }))
      .sort((a, b) => b.value - a.value).slice(0, 10)
    : []

  return (
    <div className="page">
      <title>Cover Zero: who wins it all?</title>
      <div className={css.hero}>
        <div className={css.pitch}>
          <h1>Who wins it all?</h1>
          <p>Pick the games left on the schedule. The seeds move as you go, and the bracket takes you to a champion.</p>
          <div className={css.actions}>
            <Link className="button button--flag" to="/play">Play it out</Link>
            <Link className="button" to="/picture">See the playoff picture</Link>
          </div>
        </div>
        {outlook.status === 'ready'
          ? <div className="card">
              <DriveChart rows={leaders} label="Chance to reach the Super Bowl" />
              <p className={`updated ${css.source}`}>
                Our projection, from {outlook.data.sims.toLocaleString()} simulated finishes.
              </p>
            </div>
          : <DataNotice status={outlook.status} what="the projections" />}
      </div>
      <Link className={css.feature} to="/final-stakes">
        <strong>The Final Stakes</strong>
        <span>Week 18, game by game: who's playing for a spot, a seed or nothing at all.</span>
      </Link>
      {ready && <Stakes season={season.data} outlook={outlook.data} />}
      <section className={css.section}>
        <h2>Go deeper</h2>
        <ul className={css.more}>
          {MORE.map((m) => <li key={m.to}><Link to={m.to}><strong>{m.title}</strong><span>{m.text}</span></Link></li>)}
        </ul>
      </section>
      {outlook.status === 'ready' && <UpdatedThrough at={outlook.data.updatedAt} source="nflverse" />}
    </div>
  )
}
