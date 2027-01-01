import { Link } from 'react-router'
import { DataNotice, TeamBadge, UpdatedThrough } from '@/components'
import { DriveChart } from '@/components/playoffs/DriveChart'
import { kickoffLabel } from '@/lib/nfl/kickoff'
import type { OutlookData } from '@/lib/nfl/outlook'
import type { Game, SeasonData } from '@/lib/nfl/types'
import { getTeam } from '@/lib/teams'
import { useData } from '@/lib/useData'
import { Showdown } from './Showdown'
import { FavoriteTeam } from './FavoriteTeam'
import { stake } from './stake'
import css from './home.module.css'

function rankedGames(season: SeasonData, outlook: OutlookData) {
  return season.games
    .filter((g) => g.week === outlook.week && g.homeScore === null)
    .map((g) => ({ g, stakes: [g.away, g.home].flatMap((t) => stake(t, outlook.teams[t]) ?? []) }))
    .filter((x) => x.stakes.length)
    .map((x) => ({ ...x, weight: x.stakes.reduce((a, s) => a + s.weight, 0) }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 6)
}

function Stakes({ games, week }: { games: ReturnType<typeof rankedGames>; week: OutlookData['week'] }) {
  if (!games.length) return null
  return (
    <section className={css.section}>
      <h2>Week {week}: the games that decide it</h2>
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
  const games = ready ? rankedGames(season.data, outlook.data) : []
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
            <Link className={`button ${css.go}`} to="/play">Play it out</Link>
            <Link className={`button ${css.ghost}`} to="/picture">See the playoff picture</Link>
          </div>
        </div>
        {season.status === 'ready' && <Showdown games={season.data.games} featured={games[0]?.g} />}
      </div>
      <div className={css.dashboard}>
        <div>
          <FavoriteTeam outlook={outlook.status === 'ready' ? outlook.data : null} />
          <Link className={css.feature} to="/final-stakes">
            <strong>The Final Stakes</strong>
            <span>Week 18, game by game: who's playing for a spot, a seed or nothing at all.</span>
          </Link>
        </div>
        {outlook.status === 'ready'
          ? <div className={`card ${css.chart}`}>
              <DriveChart rows={leaders} label="Chance to reach the Super Bowl" />
              <p className={`updated ${css.source}`}>
                Our projection, from {outlook.data.sims.toLocaleString()} simulated finishes.
              </p>
            </div>
          : <div className={css.chart}><DataNotice status={outlook.status} what="the projections" /></div>}
      </div>
      {ready && <Stakes games={games} week={outlook.data.week} />}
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
