import { Spotlight } from '@/features/players/Spotlight'
import { Link, useSearchParams } from 'react-router'
import { Card, DataNotice, Page, TeamBadge, UpdatedThrough } from '@/components'
import { getTeam } from '@/lib/teams'
import { useData } from '@/lib/useData'
import { dayLabel, edge, formatRecord, gameDay, groupBy, ordinal, recapHeadline, roundName, timeLabel, type Record3, type Result } from './format'
import { StatusTag, type Status } from './StatusTag'
import styles from './previews.module.css'

interface Unit { label: string; off: number; def: number }
interface Hurt extends Status { name: string; pos: string }
interface Preview {
  id: string; type: string; away: string; home: string; kickoff: string; tv: string | null
  records: { away: Record3; home: Record3 }
  headline: string | null; stakes: string | null; story: string | null
  matchups: { title: string; text: string }[]
  units: { away: Unit[]; home: Unit[] }
  overall: Record<string, { off: number; def: number }>
  injuries: { away: Hurt[]; home: Hurt[] }
  lastMeeting: { week: number; away: string; home: string; awayScore: number; homeScore: number }[]
}
interface Recap extends Result {
  id: string; type: string; week: number; kickoff: string; story: string | null
  quarters: { q: string; away: number; home: number }[]
  turning: { team: string; when: string; text: string; swing: number }[]
  /** Null, with no quarters, until the play-by-play is in */
  leaders: { away: Leader[]; home: Leader[] } | null
}
interface Leader { role: string; name: string; line: string }
interface PreviewData { updatedAt: string; week: number; sources: string[]; previews: Preview[]; recaps: Recap[] }

const nick = (t: string) => getTeam(t).name

export function PreviewsPage() {
  const state = useData<PreviewData>('previews')
  const [params] = useSearchParams()
  if (state.status !== 'ready') {
    return <Page title="Daily matchups"><DataNotice status={state.status} what="games" /></Page>
  }
  const { data } = state
  const now = new Date()
  const showing = params.get('view') === 'results' || !data.previews.length ? 'results' : 'previews'
  const next = data.previews[0]
  const latest = groupBy(data.recaps, (r) => dayLabel(r.kickoff))[0]
  const quietDay = next?.kickoff.includes('T') && new Date(next.kickoff) > now && dayLabel(next.kickoff) !== dayLabel(now.toISOString())
    && latest?.[0] !== dayLabel(now.toISOString())
  return (
    <Page title="Daily matchups" intro="What's at stake in the next games, who to watch for, and how the finished ones turned.">
      <div className={styles.bar}>
        <nav className={styles.tabs} aria-label="Previews or results">
          {data.previews.length > 0 && <Link className="button" aria-current={showing === 'previews' ? 'page' : undefined} to="/previews">Previews</Link>}
          <Link className="button" aria-current={showing === 'results' ? 'page' : undefined} to="/previews?view=results">Results</Link>
        </nav>
        <UpdatedThrough at={data.updatedAt} source="nflverse" />
      </div>
      {showing === 'previews' ? (
        <>
          {latest && (
            <Card className={styles.latest}>
              <h2>Latest results</h2>
              <p className={styles.meta}>{latest[0]}</p>
              <ul>{latest[1].map((r) => <li key={r.id}>{recapHeadline(r)}</li>)}</ul>
              <Link to="/previews?view=results">Read the recaps</Link>
            </Card>
          )}
          {quietDay && (
            <p className={styles.next}>No games today. Next up: {nick(next.away)} at {nick(next.home)}, {dayLabel(next.kickoff)}.</p>
          )}
          {groupBy(data.previews, (p) => gameDay(p.kickoff, now)).map(([day, games]) => (
            <section key={day} className={styles.day}>
              <h2>{day} <span className={styles.round}>{roundName(games[0].type, data.week)}</span></h2>
              <div className={styles.games}>{games.map((g) => <PreviewCard key={g.id} game={g} now={now} week={data.week} />)}</div>
            </section>
          ))}
          <p className={styles.sources}>
            {data.sources.length > 0 && <>Playoff stakes and storylines checked against {data.sources.map((s, i) => (
              <span key={s}>{i > 0 && ' and '}<a href={s}>{new URL(s).hostname.replace('www.', '')}</a></span>
            ))}. </>}
            Ranks use expected points added per play this season, where 1st is best.
          </p>
        </>
      ) : groupBy(data.recaps, (r) => dayLabel(r.kickoff)).map(([day, games]) => (
        <section key={day} className={styles.day}>
          <h2>{day} <span className={styles.round}>{roundName(games[0].type, games[0].week)}</span></h2>
          <div className={styles.games}>{games.map((g) => <RecapCard key={g.id} game={g} />)}</div>
        </section>
      ))}
    </Page>
  )
}

function PreviewCard({ game: g, now, week }: { game: Preview; now: Date; week: number }) {
  const timed = g.kickoff.includes('T')
  return (
    <Card className={styles.game}>
      <p className={styles.meta}>
        {timed ? timeLabel(g.kickoff) : 'Time not set yet'}{g.tv && ` · ${g.tv}`}
        {timed && new Date(g.kickoff) <= now && ' · Kicked off. The final score shows up here after the game.'}
      </p>
      <div className={styles.teams}>
        {(['away', 'home'] as const).map((side) => (
          <span key={side} className={styles.team}>
            {side === 'home' && <span className={styles.at}>at</span>}
            <TeamBadge team={g[side]} /> <b>{nick(g[side])}</b> <span className={styles.rec}>{formatRecord(g.records[side])}</span>
          </span>
        ))}
      </div>
      {g.headline && <h3>{g.headline}</h3>}
      {g.stakes && <p className={styles.stakes}><b>At stake</b> {g.stakes}</p>}
      {g.story && <p>{g.story}</p>}
      <details className={styles.more}>
        <summary>Key matchups, ranks and injuries</summary>
        <div className={styles.moreBody}>
          <Spotlight away={g.away} home={g.home} week={week} injuries={[...g.injuries.away, ...g.injuries.home]} />
          {g.matchups.map((m) => <div key={m.title}><h4>{m.title}</h4><p>{m.text}</p></div>)}
          <UnitTable off={g.away} def={g.home} units={g.units.away} />
          <UnitTable off={g.home} def={g.away} units={g.units.home} />
          <div className={styles.hurt}>
            {(['away', 'home'] as const).map((side) => (
              <div key={side}>
                <h4>{nick(g[side])} injuries</h4>
                {g.injuries[side].length === 0 ? <p className={styles.quiet}>None reported beyond injured reserve.</p> : (
                  <ul>{g.injuries[side].map((p) => <li key={p.name}><span>{p.name}, {p.pos}</span> <StatusTag status={p} note /></li>)}</ul>
                )}
              </div>
            ))}
          </div>
          {g.lastMeeting.map((m) => (
            <p key={m.week} className={styles.quiet}>Last meeting, Week {m.week}: {recapHeadline({ ...m, overtime: false, comeback: 0 })}.</p>
          ))}
          <Link className="button" to={`/props?game=${g.away}-${g.home}`}>Prop ideas for this game</Link>
        </div>
      </details>
    </Card>
  )
}

function UnitTable({ off, def, units }: { off: string; def: string; units: Unit[] }) {
  return (
    <table className={styles.units}>
      <caption>When the {nick(off)} have the ball</caption>
      <thead><tr><th scope="col">League rank</th><th scope="col">{off} offense</th><th scope="col">{def} defense</th><th scope="col">Edge</th></tr></thead>
      <tbody>
        {units.map((u) => {
          const e = edge(u.off, u.def)
          return (
            <tr key={u.label}>
              <th scope="row">{u.label}</th><td>{ordinal(u.off)}</td><td>{ordinal(u.def)}</td>
              <td>{e === 'even' ? <span className={styles.quiet}>Even</span> : <TeamBadge team={e === 'offense' ? off : def} named />}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function RecapCard({ game: r }: { game: Recap }) {
  return (
    <Card className={styles.game}>
      <p className={styles.meta}>Final{r.overtime && ', overtime'} · {dayLabel(r.kickoff)}</p>
      <h3>{recapHeadline(r)}</h3>
      {r.story && <p>{r.story}</p>}
      {!r.leaders && <p className={styles.quiet}>The full recap follows when the play-by-play is in, usually the next morning.</p>}
      {r.leaders && <><div className={styles.scroll}>
        <table className={styles.score}>
          <thead><tr><th scope="col"><span className="visually-hidden">Team</span></th>{r.quarters.map((q) => <th key={q.q} scope="col">{q.q}</th>)}<th scope="col">Total</th></tr></thead>
          <tbody>
            {(['away', 'home'] as const).map((side) => (
              <tr key={side}>
                <th scope="row"><TeamBadge team={r[side]} /> {nick(r[side])}</th>
                {r.quarters.map((q) => <td key={q.q}>{q[side]}</td>)}
                <td><b>{side === 'away' ? r.awayScore : r.homeScore}</b></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className={styles.more}>
        <summary>Turning points and top performers</summary>
        <div className={styles.moreBody}>
          {r.turning.length > 0 && (
            <div>
              <h4>Plays that swung it</h4>
              <ul className={styles.plays}>
                {r.turning.map((t) => (
                  <li key={t.when + t.text}>
                    <span className={styles.when}>{t.when}</span>
                    <span>{t.text}. <span className={styles.quiet}>{nick(t.team)} win chance up {t.swing} points.</span></span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className={styles.hurt}>
            {(['away', 'home'] as const).map((side) => (
              <div key={side}>
                <h4>{nick(r[side])}</h4>
                <ul>{r.leaders![side].map((l) => <li key={l.role}><span className={styles.quiet}>{l.role}</span><br /><b>{l.name}</b> {l.line}</li>)}</ul>
              </div>
            ))}
          </div>
        </div>
      </details></>}
    </Card>
  )
}
