import { Showdown } from './Showdown'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { DataNotice, TeamBadge } from '@/components'
import type { StakesFile } from '@/features/final-stakes/stakes'
import { formatRecord, roundName, type Record3 } from '@/features/previews/format'
import type { Game, SeasonData } from '@/lib/nfl/types'
import { kickoffLabel } from '@/lib/nfl/kickoff'
import { getTeam } from '@/lib/teams'
import { useFavoriteTeam } from '@/lib/theme'
import { useData, type DataState } from '@/lib/useData'
import css from './home.module.css'
import { easternTime, nextDay } from './nextDay'

/** The parts of previews.json shown here */
interface Preview {
  id: string; tv: string | null; headline: string | null; stakes: string | null
  records: { away: Record3; home: Record3 }
}

/** The time, kept current so an open tab moves on to the next day by itself. */
export function useNow(): Date {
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
  const favorite = useFavoriteTeam()
  const stakes = useData<StakesFile>('final-stakes')
  const previews = useData<{ previews: Preview[] }>('previews')
  // Loaded here too, so the cover doesn't change pictures in front of the reader
  const cover = useData('cover')
  // Wait for all four so cards don't reorder in front of the reader; a missing one only costs detail
  if (season.status !== 'ready' || stakes.status === 'loading' || previews.status === 'loading' || cover.status === 'loading') {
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
  const { type, week } = day.featured[0]
  const round = roundName(type, week)
  const ranked = day.rest.length > 0 && day.featured.some((g) => weights[g.id])
  // A favorite team's game leads when it's one of the big ones; otherwise it gets its own line below
  const plays = (g: Game) => g.away === favorite || g.home === favorite
  const featured = [...day.featured].sort((a, b) => Number(plays(b)) - Number(plays(a)))
  const mine = favorite && !featured.some(plays)
    ? season.data.games.filter((g) => plays(g) && g.homeScore === null).sort((a, b) => a.week - b.week || a.kickoff.localeCompare(b.kickoff))[0]
    : undefined
  const rest = day.rest.filter((g) => g !== mine)
  // With three games the first one leads; with one or two, each gets its pictures
  const pictured = (i: number) => i === 0 || featured.length < 3
  return (
    <section className={css.next}>
      <header>
        <h1>{day.when ?? round} {day.featured.length + day.rest.length === 1 ? 'matchup' : 'matchups'}</h1>
        <p>{day.date ? `${day.date} · ${round}` : 'The league hasn’t set the days and times yet.'}</p>
      </header>
      {ranked && <h2 className="visually-hidden">Highest stakes</h2>}
      <ul className={css.big} data-count={featured.length}>
        {featured.map((g, i) => <Big key={g.id} g={g} note={notes.get(g.id)} now={now} pictured={pictured(i)} />)}
      </ul>
      {mine && (
        <>
          <h2>Your team’s next game</h2>
          <ul className={css.rest}><Small g={mine} note={notes.get(mine.id)} now={now} dated={!day.rest.includes(mine)} /></ul>
        </>
      )}
      {rest.length > 0 && (
        <>
          <h2>{day.date ? `Also on ${day.date.split(',')[0]}` : 'The other games'}</h2>
          <ul className={css.rest}>
            {rest.map((g) => <Small key={g.id} g={g} note={notes.get(g.id)} now={now} />)}
          </ul>
        </>
      )}
      <p className={css.foot}>
        <Link to="/previews">Read the full previews</Link>
        {ranked && <span>The top {featured.length} are ranked by how often each result changes the playoff spots and seeds in our simulations.</span>}
      </p>
    </section>
  )
}

function when(g: Game, note: Preview | undefined, now: Date): string {
  if (g.homeScore !== null) return 'Final'
  const started = g.kickoff.includes('T') && new Date(g.kickoff) <= now
  return [easternTime(g.kickoff) ?? 'Time not set', note?.tv, started && 'Kicked off'].filter(Boolean).join(' · ')
}

function Big({ g, note, now, pictured }: { g: Game; note?: Preview; now: Date; pictured: boolean }) {
  return (
    <li>
      {pictured && <Showdown game={g} />}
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

function Small({ g, note, now, dated }: { g: Game; note?: Preview; now: Date; dated?: boolean }) {
  const final = g.homeScore !== null
  return (
    <li>
      <p className={css.pair}>
        <TeamBadge team={g.away} /> {nick(g.away)}{final && ` ${g.awayScore}`} <span>at</span>{' '}
        <TeamBadge team={g.home} /> {nick(g.home)}{final && ` ${g.homeScore}`}
      </p>
      <p className={css.when}>{dated ? kickoffLabel(g.kickoff) : when(g, note, now)}</p>
      {!final && note?.headline && <p className={css.line}>{note.headline}</p>}
    </li>
  )
}
