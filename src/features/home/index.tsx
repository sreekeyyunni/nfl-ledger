import { Link } from 'react-router'
import { DataNotice, UpdatedThrough } from '@/components'
import { DriveChart } from '@/components/playoffs/DriveChart'
import type { StakesFile } from '@/features/final-stakes/stakes'
import { kickoffLabel } from '@/lib/nfl/kickoff'
import type { OutlookData } from '@/lib/nfl/outlook'
import type { Game, SeasonData } from '@/lib/nfl/types'
import { getTeam } from '@/lib/teams'
import { useData } from '@/lib/useData'
import { FavoriteTeam } from './FavoriteTeam'
import { LastNight } from './LastNight'
import { NextMatchups } from './NextMatchups'
import { stake } from './stake'
import css from './home.module.css'

function Stakes({ season, outlook, weights }: { season: SeasonData; outlook: OutlookData; weights: Record<string, number> }) {
  const games = season.games
    .filter((g) => g.week === outlook.week && g.homeScore === null)
    .map((g) => ({ g, stakes: [g.away, g.home].flatMap((t) => stake(t, outlook.teams[t]) ?? []) }))
    .filter((x) => x.stakes.length)
    .sort((a, b) => (weights[b.g.id] ?? 0) - (weights[a.g.id] ?? 0))
    .slice(0, 6)
  if (!games.length) return null
  return (
    <section className={css.section}>
      <h2>Week {outlook.week}: the games that decide it</h2>
      <ul className={css.games}>
        {games.map(({ g, stakes }) => <StakeCard key={g.id} g={g} lines={stakes} />)}
      </ul>
      <p className={css.links}><Link to="/picture">See every clinching scenario</Link></p>
    </section>
  )
}

function StakeCard({ g, lines }: { g: Game; lines: string[] }) {
  return (
    <li>
      <div>
        <h3>{getTeam(g.away).name} <span>at</span> {getTeam(g.home).name}</h3>
        <p>{kickoffLabel(g.kickoff)}</p>
      </div>
      <ul className={css.lines}>{lines.map((l) => <li key={l}>{l}</li>)}</ul>
    </li>
  )
}

const MORE = [
  { to: '/final-stakes', title: 'The Final Stakes', text: 'Week 18, game by game: who’s playing for a spot, a seed or nothing at all.' },
  { to: '/previews', title: 'Previews', text: 'The weekend’s biggest games and the matchups inside them.' },
  { to: '/film-room', title: 'Film Room', text: 'The big plays from the latest game, and why they worked.' },
  { to: '/players', title: 'Players', text: 'Who to watch on each contender, and why.' },
  { to: '/props', title: 'Prop ideas', text: 'Our projected stat ranges. Ideas, not sportsbook lines.' },
  { to: '/blueprint', title: 'Blueprint', text: 'What recent playoff winners have in common, and who fits.' },
  { to: '/style-lab', title: 'Style lab', text: 'How each contender plays, and whose style beats whose.' },
]

export function HomePage() {
  const season = useData<SeasonData>('season')
  const outlook = useData<OutlookData>('outlook')
  const stakes = useData<StakesFile>('final-stakes')
  const leaders = outlook.status === 'ready'
    ? Object.entries(outlook.data.teams)
      .map(([team, o]) => ({ team, value: o.odds.superBowl }))
      .sort((a, b) => b.value - a.value).slice(0, 10)
    : []

  return (
    <div className="page">
      <title>Cover Zero: who wins it all?</title>
      <NextMatchups season={season} />
      {season.status === 'ready' && outlook.status !== 'loading' && <LastNight season={season.data} outlook={outlook.status === 'ready' ? outlook.data : null} />}
      <FavoriteTeam outlook={outlook.status === 'ready' ? outlook.data : null} />
      <section className={css.odds}>
        <div className={css.pitch}>
          <h2>Who wins it all?</h2>
          <p>Pick the games left on the schedule. The seeds move as you go, and the bracket takes you to a champion.</p>
          <div className={css.actions}>
            <Link className={`button ${css.go}`} to="/play">Play it out</Link>
            <Link className="button" to="/picture">See the playoff picture</Link>
          </div>
        </div>
        {outlook.status === 'ready'
          ? <div>
              <DriveChart rows={leaders} label="Chance to reach the Super Bowl" />
              <p className={`updated ${css.source}`}>
                Our projection, from {outlook.data.sims.toLocaleString()} simulated finishes.
              </p>
            </div>
          : <DataNotice status={outlook.status} what="the projections" />}
      </section>
      {season.status === 'ready' && outlook.status === 'ready' && stakes.status === 'ready' && <Stakes season={season.data} outlook={outlook.data} weights={stakes.data.weights ?? {}} />}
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
