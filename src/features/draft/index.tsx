import { Card, DataNotice, Page, TeamBadge, UpdatedThrough } from '@/components'
import { kickoffLabel } from '@/lib/nfl/kickoff'
import { percent } from '@/lib/nfl/outlook'
import { record } from '@/lib/nfl/seeding'
import { getTeam } from '@/lib/teams'
import { useData } from '@/lib/useData'
import type { DraftData, Link, Match, Prospect, Racer, Status } from './race'
import css from './draft.module.css'

const nick = (t: string) => getTeam(t).name

const POSITION: Record<string, string> = {
  QB: 'quarterback', WR: 'wide receiver', EDGE: 'edge rusher', CB: 'cornerback', DT: 'defensive tackle',
  IOL: 'interior line', OT: 'offensive tackle', LB: 'linebacker', S: 'safety',
}
const STATUS: Record<Status, string> = {
  declared: 'Declared for the draft', expected: 'Expected to declare', undecided: "Hasn't announced a decision",
}
const capital = (s: string) => s[0].toUpperCase() + s.slice(1)
const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`)

export function DraftPage() {
  const state = useData<DraftData>('draft')
  return (
    <Page title="The draft race" intro="Which teams are in line for a top 5 pick in April's draft, and which of the top five prospects fits each one.">
      {state.status === 'ready' ? <Race data={state.data} /> : <DataNotice status={state.status} what="the draft race" />}
    </Page>
  )
}

function Race({ data }: { data: DraftData }) {
  return (
    <>
      <Matches data={data} />
      <Odds data={data} />
      <Prospects data={data} />
      <Method data={data} />
    </>
  )
}

const from = (x: { team: string; owner: string }) => (x.owner === x.team ? null : `From the ${nick(x.team)}`)

function why(m: Match, p: Prospect): string {
  const pos = capital(POSITION[p.pos])
  if (m.fit === 'top need') return `${pos} is their biggest need.`
  if (m.fit === 'need') return `${pos} is one of their needs.`
  return 'The best prospect left. Not one of their biggest needs.'
}

function Matches({ data }: { data: DraftData }) {
  const { matches, order, board } = data
  return (
    <section className={css.matches} aria-labelledby="today">
      <div className={css.head}>
        <h2 id="today">{data.left ? 'If the season ended today' : 'The top five'}</h2>
        <p>The draft order is the league's. The player next to each team is our match, not a report of who they want.</p>
      </div>
      <ol>
        {matches.map((m, i) => {
          const p = board.prospects.find((x) => x.id === m.id)!
          const slot = order[i]
          return (
            <li key={i}>
              <b className={css.number}><span className="visually-hidden">Pick </span>{i + 1}</b>
              <div>
                <h3><TeamBadge team={m.owner} /> {nick(m.owner)}</h3>
                <p className={css.quiet}>{from(slot) ? `${from(slot)}, ${record(slot)}` : record(slot)}</p>
              </div>
              <div>
                <h3>{p.name}</h3>
                <p className={css.quiet}>{capital(POSITION[p.pos])}, {p.school}</p>
              </div>
              <p>{why(m, p)}</p>
            </li>
          )
        })}
      </ol>
      <UpdatedThrough at={data.updatedAt} source="nflverse" />
    </section>
  )
}

function Odds({ data }: { data: DraftData }) {
  const { jets, race, left } = data
  return (
    <section className={css.section} aria-labelledby="race">
      <div className={css.head}>
        <h2 id="race">{left ? 'Who can still get there' : 'How it finished'}</h2>
        {left > 0 && (
          <p>Chance of a top 5 pick, and how each game left moves it. In this race a loss helps.
            The Jets own three first-round picks and have a {percent(jets.one)} chance that at least one lands in the top 5.</p>
        )}
      </div>
      <ol className={css.race}>{race.map((r) => <li key={r.team}><Row r={r} /></li>)}</ol>
    </section>
  )
}

function Row({ r }: { r: Racer }) {
  return (
    <Card className={css.row}>
      <div className={css.team}>
        <h3><TeamBadge team={r.team} /> {nick(r.team)}</h3>
        <b className={css.big}>{percent(r.top5)}</b>
      </div>
      <span className={css.track} aria-hidden="true"><span style={{ width: `${r.top5 * 100}%` }} /></span>
      <p className={css.quiet}>
        {record(r)}, No. {r.pick} today.{' '}
        {r.owner !== r.team && <strong>The {nick(r.owner)} own this pick. </strong>}
        {r.first > 0 && `${percent(r.first)} chance of the first pick.`}
      </p>
      {r.games.length > 0 && (
        <table className={css.games}>
          <thead><tr><th scope="col">Games left</th><th scope="col">With a loss</th><th scope="col">With a win</th></tr></thead>
          <tbody>
            {r.games.map((g) => (
              <tr key={g.id}>
                <th scope="row">{g.home ? 'vs.' : 'at'} {nick(g.opponent)}<small>{g.kickoff.includes('T') ? kickoffLabel(g.kickoff) : `Week ${g.week}`}</small></th>
                <td><b>{percent(g.loss)}</b></td>
                <td>{percent(g.win)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  )
}

const COUNT = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
function ranked({ ranks }: { ranks: (number | null)[] }): string {
  const seen = ranks.filter((r) => r !== null)
  const [lo, hi] = [Math.min(...seen), Math.max(...seen)]
  const n = COUNT[seen.length]
  return lo === hi ? `No. ${lo} on all ${n} boards we checked` : `No. ${lo} to No. ${hi} on ${n} boards`
}

function Prospects({ data }: { data: DraftData }) {
  const { board, landing, left } = data
  return (
    <section className={css.section} aria-labelledby="prospects">
      <div className={css.head}>
        <h2 id="prospects">The top five prospects</h2>
        <p>The five with the best middle rank across {COUNT[board.boards.length]} published boards. Checked {day(board.asOf)}.</p>
      </div>
      <ol className={css.prospects}>
        {board.prospects.map((p) => (
          <li key={p.id}>
            <Card className={css.prospect}>
              <div>
                <h3>{p.name}</h3>
                <p className={css.quiet}>{capital(POSITION[p.pos])}, {p.school}</p>
              </div>
              <p>{p.note}</p>
              <p className={css.quiet}>{ranked(p)}. {STATUS[p.status]}.</p>
              {left > 0 && landing[p.id].length > 0 && (
                <div>
                  <h4>Lands most often with</h4>
                  <ul className={css.landing}>
                    {landing[p.id].map((l) => (
                      <li key={l.team}><span><TeamBadge team={l.team} /> {nick(l.team)}</span><b>{percent(l.share)}</b></li>
                    ))}
                  </ul>
                </div>
              )}
            </Card>
          </li>
        ))}
      </ol>
      <p>
        Next in line: {list(board.next.map((p) => `${p.name} (${POSITION[p.pos]}, ${p.school})`))}.
      </p>
    </section>
  )
}

const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })

const Links = ({ links }: { links: Link[] }) => links.map((l, i) => (
  <span key={l.url}>{i > 0 && (i === links.length - 1 ? ' and ' : ', ')}<a href={l.url}>{l.name}</a></span>
))

function Method({ data }: { data: DraftData }) {
  const { board } = data
  return (
    <section className={css.method} aria-labelledby="method">
      <h2 id="method">How we worked it out</h2>
      <ul>
        <li><b>The order</b> follows the league's rules. The worst record picks first, and the easier schedule breaks a tie.
          Our version gets the first 18 picks right for each of the last six drafts.</li>
        <li><b>The odds</b> are our projection, from the same {data.runs.toLocaleString()} simulated finishes as the playoff
          picture. Ties are left out, and the numbers don't know which teams will rest their starters.</li>
        <li><b>Traded picks</b> go to the team that owns them. The Jets have the Colts' pick and the earlier of the Cowboys'
          and Packers' picks.</li>
        <li><b>The matching</b> is our opinion. Each team in turn fills its biggest need that one of these five prospects can
          fill, or takes the best one left. We set the needs after reading <Links links={board.needSources} />.</li>
        <li><b>The prospects</b> are ranked by their middle position on the boards from <Links links={board.boards} />.
          Underclassmen can still go back to school, and trades can still change who picks where.</li>
      </ul>
    </section>
  )
}
