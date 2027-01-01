import { useSearchParams } from 'react-router'
import { Card, DataNotice, Page, TeamBadge, UpdatedThrough } from '@/components'
import { dayLabel, ordinal, timeLabel } from '@/features/previews/format'
import { StatusTag, type Status } from '@/features/previews/StatusTag'
import { getTeam } from '@/lib/teams'
import { useData } from '@/lib/useData'
import { percent, scaleMax } from './scale'
import styles from './props.module.css'

interface Line {
  stat: string; label: string; proj: number; low: number; high: number; avg: number
  last5: number[]; oppRank: number; oppAllows: number; extraWork: boolean
}
interface PropPlayer { id: string; name: string; team: string; opp: string; pos: string; status: Status | null; tdChance: number | null; lines: Line[] }
interface Idea { id: string; stat: string; lean: 'more' | 'less'; reason: string }
interface Check { label: string; holdout: number; miss: number; missAvg: number; n: number }
interface PropData {
  updatedAt: string; week: number
  games: { away: string; home: string; kickoff: string }[]
  players: PropPlayer[]; ideas: Idea[]; noQb: { team: string; name: string }[]
  check: { weeks: [number, number]; stats: Check[]; td: { predicted: number; actual: number; n: number } }
}

const nick = (t: string) => getTeam(t).name
const TITLE = 'Prop ideas'
const INTRO = 'Our own projected stat ranges for this week, to spark ideas. These are not sportsbook lines, and nothing here is betting advice.'

export function PropsPage() {
  const state = useData<PropData>('props')
  const [params, setParams] = useSearchParams()
  if (state.status !== 'ready') return <Page title={TITLE} intro={INTRO}><DataNotice status={state.status} what="projections" /></Page>
  const { data } = state
  if (!data.games.length) return <Page title={TITLE} intro={INTRO}><p className="notice">No games left to project this week. New ranges arrive with the next schedule.</p></Page>

  const key = (g: { away: string; home: string }) => `${g.away}-${g.home}`
  const game = data.games.find((g) => key(g) === params.get('game')) ?? data.games[0]!
  const playerById = new Map(data.players.map((p) => [p.id, p]))
  const noQb = data.noQb.filter((q) => q.team === game.away || q.team === game.home)
  const pct = (n: number) => `${Math.round(n * 100)}%`

  return (
    <Page title={TITLE} intro={INTRO}>
      <UpdatedThrough at={data.updatedAt} source="nflverse" />
      {data.ideas.length > 0 && (
        <section className={styles.section}>
          <h2>Matchups worth a look</h2>
          <div className={styles.ideas}>
            {data.ideas.map((i) => {
              const p = playerById.get(i.id)!
              const l = p.lines.find((x) => x.stat === i.stat)!
              return (
                <Card key={i.id} className={styles.idea}>
                  <p className={styles.lean}>{i.lean === 'more' ? '▲ Leaning higher' : '▼ Leaning lower'}</p>
                  <h3>{p.name}</h3>
                  <p className={styles.who}><TeamBadge team={p.team} named /> vs. {nick(p.opp)}</p>
                  <p className={styles.big}>{l.low} to {l.high} <span>{l.label.toLowerCase()}</span></p>
                  <p className={styles.quiet}>{getTeam(p.opp).city} {i.reason}. Season average: {l.avg}.</p>
                </Card>
              )
            })}
          </div>
        </section>
      )}

      <section className={styles.section}>
        <h2>Every range, game by game</h2>
        <label className={styles.pick}>
          <span>Game</span>
          <select value={key(game)} onChange={(e) => setParams({ game: e.target.value }, { replace: true, preventScrollReset: true })}>
            {data.games.map((g) => <option key={key(g)} value={key(g)}>{nick(g.away)} at {nick(g.home)}</option>)}
          </select>
        </label>
        <p className={styles.quiet}>{game.kickoff.includes('T') ? `${dayLabel(game.kickoff)}, ${timeLabel(game.kickoff)}` : 'Day and time not set yet'}</p>
        <p className={styles.legend}>
          <span><i className={styles.keyBand} /> Likely range</span>
          <span><i className={styles.keyTick} /> Projection</span>
          <span><i className={styles.keyDot} /> Last 5 games</span>
        </p>
        <div className={styles.sides}>
          {[game.away, game.home].map((t) => (
            <div key={t} className={styles.side}>
              <h3><TeamBadge team={t} /> {nick(t)}</h3>
              {noQb.filter((q) => q.team === t).map((q) => <p key={q.name} className={styles.quiet}>No range for {q.name}: too few games as a passer this season.</p>)}
              {data.players.filter((p) => p.team === t).map((p) => <PlayerRanges key={p.id} player={p} />)}
            </div>
          ))}
        </div>
      </section>

      <details className={styles.method}>
        <summary>How these work, and how far to trust them</summary>
        <div>
          <p>Each projection starts with the player's season average, leans toward his recent games, and gets a small push for how much the opponent allows. A running back gets a share of a missing teammate's carries. The range is where about half of results have landed.</p>
          <p>We replayed Weeks {data.check.weeks[0]} to {data.check.weeks[1]} using only what was known at the time. Our projections missed by about as much as a plain season average would, so treat the range as the useful part and the matchup push as a small nudge.</p>
          <div className={styles.scroll}>
            <table>
              <thead><tr><th scope="col">Stat</th><th scope="col">Landed in range</th><th scope="col">Our typical miss</th><th scope="col">Season average's miss</th></tr></thead>
              <tbody>{data.check.stats.map((s) => (
                <tr key={s.label}><th scope="row">{s.label}</th><td>{pct(s.holdout)}</td><td>{s.miss.toFixed(1)}</td><td>{s.missAvg.toFixed(1)}</td></tr>
              ))}</tbody>
            </table>
          </div>
          <p>Touchdown chances: across {data.check.td.n} player games we predicted {pct(data.check.td.predicted)} on average, and players scored in {pct(data.check.td.actual)}.</p>
        </div>
      </details>
    </Page>
  )
}

function PlayerRanges({ player: p }: { player: PropPlayer }) {
  return (
    <Card className={styles.player}>
      <div className={styles.head}>
        <h4>{p.name} <span className={styles.quiet}>{p.pos}</span></h4>
        {p.tdChance !== null && <span className={styles.td}>{Math.round(p.tdChance * 100)}% to score</span>}
      </div>
      {p.status && <StatusTag status={p.status} note />}
      {p.lines.map((l) => <RangeLine key={l.stat} line={l} opp={p.opp} />)}
    </Card>
  )
}

function RangeLine({ line: l, opp }: { line: Line; opp: string }) {
  const max = scaleMax([l.high, ...l.last5])
  const at = (v: number) => `${percent(v, max)}%`
  return (
    <div className={styles.line}>
      <p className={styles.lineHead}><span>{l.label}</span> <b>{l.low} to {l.high}</b></p>
      <div className={styles.strip} aria-hidden>
        <i className={styles.band} style={{ left: at(l.low), width: `${percent(l.high, max) - percent(l.low, max)}%` }} />
        {l.last5.map((v, i) => <i key={i} className={styles.dot} style={{ left: at(v) }} title={`${v}`} />)}
        <i className={styles.tick} style={{ left: at(l.proj) }} title={`Projection: ${l.proj}`} />
      </div>
      <p className={styles.small}>
        Projection {l.proj}. Season average {l.avg}. Last {l.last5.length}: {l.last5.join(', ')}. {getTeam(opp).name} allow the {l.oppRank === 1 ? 'most' : `${ordinal(l.oppRank)}-most`}.
        {l.extraWork && ' Includes extra carries for a missing teammate.'}
      </p>
    </div>
  )
}
