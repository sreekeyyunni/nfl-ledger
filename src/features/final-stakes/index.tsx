import { Link, useSearchParams } from 'react-router'
import { Card, DataNotice, Page, TeamBadge, UpdatedThrough } from '@/components'
import { kickoffLabel } from '@/lib/nfl/kickoff'
import type { Game } from '@/lib/nfl/types'
import { getTeam, TEAM_LIST } from '@/lib/teams'
import { useFavoriteTeam } from '@/lib/theme'
import { useData } from '@/lib/useData'
import { goalText, pct, settles, writeBrief } from './brief'
import type { GameStakes, Stakes, Swing } from './stakes'
import css from './final-stakes.module.css'

const nick = (t: string) => getTeam(t).name
const BY_NAME = [...TEAM_LIST].sort((a, b) => a.name.localeCompare(b.name))

export function FinalStakesPage() {
  const state = useData<Stakes>('final-stakes')
  if (state.status !== 'ready') {
    return <Page title="The Final Stakes"><DataNotice status={state.status} what="the final stakes" /></Page>
  }
  const s = state.data
  const live = s.games.filter((g) => g.matters >= 0.01)
  const quiet = s.games.filter((g) => g.matters < 0.01)
  const brief = writeBrief(s)
  return (
    <Page title="The Final Stakes" intro={`What every Week ${s.week} game decides, and who should be rooting for whom.`}>
      <section className={css.brief} aria-labelledby="brief">
        <h2 id="brief">{brief.headline}</h2>
        {brief.lines.length > 0 && <ul>{brief.lines.map((l) => <li key={l}>{l}</li>)}</ul>}
        {!live.length && <p><Link to="/picture">See the playoff picture</Link></p>}
        <UpdatedThrough at={s.updatedAt} source="nflverse" />
      </section>
      {s.before > 0 && (
        <p className={css.before}>
          {s.before === 1 ? 'One game comes' : `${s.before} games come`} before Week {s.week}, so these numbers will move.
        </p>
      )}
      {live.length > 0 && <RootFor s={s} />}
      {live.length > 0 && (
        <section className={css.section}>
          <h2>Every game, biggest stakes first</h2>
          <ol className={css.games}>{live.map((g) => <li key={g.game.id}><GameCard g={g} /></li>)}</ol>
        </section>
      )}
      <ShortList title="Nothing on the line" note="These results almost never change a playoff seed in our simulated finishes." games={quiet.map((g) => g.game)} />
      <ShortList title="Final" games={s.done} />
      {s.games.length > 0 && (
        <p className={css.method}>
          Our projection, from {s.runs.toLocaleString()} simulated finishes of the season using the site's team ratings and the
          league's tiebreakers. Ties are left out, and the numbers don't know which teams will rest their starters.
        </p>
      )}
    </Page>
  )
}

function Matchup({ game }: { game: Game }) {
  return (
    <span className={css.match}>
      <span><TeamBadge team={game.away} /> {nick(game.away)}{game.awayScore !== null && <b> {game.awayScore}</b>}</span>
      <span className={css.at}>at</span>
      <span><TeamBadge team={game.home} /> {nick(game.home)}{game.homeScore !== null && <b> {game.homeScore}</b>}</span>
    </span>
  )
}

/** A team whose only way in is its division has the same numbers twice, so show the division alone. */
const distinct = (own: Swing[]) => own.filter((o) => o.goal !== 'berth'
  || !own.some((d) => d.team === o.team && d.goal === 'division' && d.win === o.win && d.loss === o.loss))

function GameCard({ g }: { g: GameStakes }) {
  const own = distinct(g.own)
  return (
    <Card className={css.game}>
      <h3><Matchup game={g.game} /></h3>
      <p className="updated">{g.game.kickoff.includes('T') ? kickoffLabel(g.game.kickoff) : 'Day and time not set yet'}</p>
      <p className={css.settles}>{settles(g)}</p>
      {own.length > 0 ? (
        <table className={css.swings}>
          <thead><tr><th scope="col">Chance to</th><th scope="col">With a win</th><th scope="col">With a loss</th></tr></thead>
          <tbody>
            {own.map((o) => (
              <tr key={o.team + o.goal}>
                <th scope="row">
                  <span className={css.goal}><TeamBadge team={o.team} named /> {goalText(o.goal, o.team)}</span>
                  <span className={css.track} aria-hidden="true">
                    <span style={{ left: `${o.loss * 100}%`, width: `${(o.win - o.loss) * 100}%` }} />
                  </span>
                </th>
                <td><b>{pct(o.win)}</b></td>
                <td>{pct(o.loss)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className={css.quiet}>Neither team's own goals move much here. It matters through other teams' tiebreakers and seeds.</p>}
    </Card>
  )
}

function RootFor({ s }: { s: Stakes }) {
  const [params, setParams] = useSearchParams()
  const favorite = useFavoriteTeam()
  const asked = params.get('team')?.toUpperCase() ?? favorite ?? ''
  const team = TEAM_LIST.some((t) => t.abbr === asked) ? asked : s.games[0].own[0]?.team ?? Object.keys(s.rooting)[0] ?? TEAM_LIST[0].abbr
  const plan = s.rooting[team]
  const berth = s.chances[team].berth
  return (
    <section className={css.section}>
      <div className={css.rootHead}>
        <h2>Who to root for</h2>
        <label className={css.pick}>
          <span>Your team</span>
          <select value={team} onChange={(e) => setParams({ team: e.target.value }, { replace: true, preventScrollReset: true })}>
            {BY_NAME.map((t) => <option key={t.abbr} value={t.abbr}>{t.name}</option>)}
          </select>
        </label>
      </div>
      <Card className={css.root}>
        {plan ? (
          <>
            <p><TeamBadge team={team} named /> {goalText(plan.goal, team)}: <b>{pct(plan.chance)}</b> chance today. These Week {s.week} results help most.</p>
            <ul className={css.picks}>
              {plan.games.map((r) => (
                <li key={r.game.id}>
                  <span className={css.goal}><TeamBadge team={r.pick} /> <span><b>{nick(r.pick)}</b> over {nick(r.over)}</span></span>
                  <span className={css.gain}>{Math.round(r.gain * 100)} points better</span>
                </li>
              ))}
            </ul>
            <p className={css.quiet}>Points better is how much higher the chance is than if that game goes the other way.</p>
          </>
        ) : (
          <p>
            <TeamBadge team={team} /> {berth === 0
              ? `The ${nick(team)} miss the playoffs in every one of our simulated finishes, so there's nothing left to root for but pride.`
              : `The ${nick(team)} make the playoffs in ${pct(berth)} of our simulated finishes, and no single Week ${s.week} result moves their goals much.`}
          </p>
        )}
      </Card>
    </section>
  )
}

function ShortList({ title, note, games }: { title: string; note?: string; games: Game[] }) {
  if (!games.length) return null
  return (
    <section className={css.section}>
      <h2>{title}</h2>
      {note && <p className={css.quiet}>{note}</p>}
      <ul className={css.short}>{games.map((g) => <li key={g.id}><Matchup game={g} /></li>)}</ul>
    </section>
  )
}
