import { Showdown } from './Showdown'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { DataNotice, TeamBadge } from '@/components'
import type { StakesFile } from '@/features/final-stakes/stakes'
import { formatRecord, roundName, type Record3 } from '@/features/previews/format'
import type { PlayerData } from '@/features/players'
import type { Game, SeasonData } from '@/lib/nfl/types'
import { getTeam } from '@/lib/teams'
import { useData, type DataState } from '@/lib/useData'
import css from './home.module.css'
import { easternTime, nextDay } from './nextDay'

/** The parts of previews.json shown here */
interface Preview {
  id: string; tv: string | null; headline: string | null; stakes: string | null
  records: { away: Record3; home: Record3 }
  injuries: { away: { name: string }[]; home: { name: string }[] }
}

/** The time, kept current so an open tab moves on to the next day by itself. */
function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

const nick = (team: string) => getTeam(team).name

/** The first thing on the home page: the next day with games, biggest stakes first. */
export function NextMatchups({ season }: { season: DataState<SeasonData> }) {
  const now = useNow()
  const stakes = useData<StakesFile>('final-stakes')
  const previews = useData<{ previews: Preview[] }>('previews')
  const players = useData<PlayerData>('players')
  // Wait for all four so cards don't reorder in front of the reader; a missing one only costs detail
  if (season.status !== 'ready' || stakes.status === 'loading' || previews.status === 'loading' || players.status === 'loading') {
    return (
      <section className={css.next}>
        <h1>Next matchups</h1>
        <DataNotice status={season.status === 'error' ? 'error' : 'loading'} what="the next games" />
      </section>
    )
  }
  const weights = stakes.status === 'ready' ? stakes.data.weights ?? {} : {}
  const day = nextDay(season.data.games, weights, now)
  if (!day) {
    return (
      <section className={css.next}>
        <h1>Next matchups</h1>
        <p>No games are on the schedule right now. <Link to="/picture">See the playoff picture</Link></p>
      </section>
    )
  }
  const notes = new Map(previews.status === 'ready' ? previews.data.previews.map((p) => [p.id, p]) : [])
  const injured = (id: string) => {
    const report = notes.get(id)?.injuries
    return report ? [...report.away, ...report.home].map((p) => p.name) : []
  }
  const { type, week } = day.featured[0]
  const round = roundName(type, week)
  const ranked = day.rest.length > 0 && day.featured.some((g) => weights[g.id])
  return (
    <section className={css.next}>
      <header>
        <div>
          <h1>{day.when ?? round} {day.featured.length + day.rest.length === 1 ? 'matchup' : 'matchups'}</h1>
          <p>{day.date ? `${day.date} · ${round}` : 'The league hasn’t set the days and times yet.'}</p>
        </div>
        <Showdown games={season.data.games} featured={day.featured[0]}
          players={players.status === 'ready' ? players.data : null} injured={injured} />
      </header>
      {ranked && <h2>Highest stakes</h2>}
      <ul className={css.big}>
        {day.featured.map((g) => <Big key={g.id} g={g} note={notes.get(g.id)} now={now} />)}
      </ul>
      {day.rest.length > 0 && (
        <>
          <h2>{day.date ? `Also on ${day.date.split(',')[0]}` : 'The other games'}</h2>
          <ul className={css.rest}>
            {day.rest.map((g) => <Small key={g.id} g={g} note={notes.get(g.id)} now={now} />)}
          </ul>
        </>
      )}
      <p className={css.foot}>
        <Link to="/previews">Read the full previews</Link>
        {ranked && <span>Ranked by how often each result changes the playoff spots and seeds in our simulations.</span>}
      </p>
    </section>
  )
}

function when(g: Game, note: Preview | undefined, now: Date): string {
  if (g.homeScore !== null) return 'Final'
  const started = g.kickoff.includes('T') && new Date(g.kickoff) <= now
  return [easternTime(g.kickoff) ?? 'Time not set', note?.tv, started && 'Kicked off'].filter(Boolean).join(' · ')
}

function Big({ g, note, now }: { g: Game; note?: Preview; now: Date }) {
  return (
    <li className="card">
      <p className={css.when}>{when(g, note, now)}</p>
      {(['away', 'home'] as const).map((side) => (
        <p key={side} className={css.team}>
          <TeamBadge team={g[side]} size="lg" />
          <span>{side === 'home' && <span className="visually-hidden">at </span>}{nick(g[side])}</span>
          {note && <small>{formatRecord(note.records[side])}</small>}
        </p>
      ))}
      {note?.headline && <h3>{note.headline}</h3>}
      {note?.stakes && <p className={css.stakes}>{note.stakes}</p>}
    </li>
  )
}

function Small({ g, note, now }: { g: Game; note?: Preview; now: Date }) {
  const final = g.homeScore !== null
  return (
    <li>
      <p className={css.pair}>
        <TeamBadge team={g.away} /> {nick(g.away)}{final && ` ${g.awayScore}`} <span>at</span>{' '}
        <TeamBadge team={g.home} /> {nick(g.home)}{final && ` ${g.homeScore}`}
      </p>
      <p className={css.when}>{when(g, note, now)}</p>
      {!final && note?.headline && <p className={css.line}>{note.headline}</p>}
    </li>
  )
}
