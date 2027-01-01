import { useEffect, useMemo } from 'react'
import { Link } from 'react-router'
import { DataNotice, Page, TeamBadge, UpdatedThrough } from '@/components'
import { BracketView } from '@/components/playoffs/BracketView'
import { buildBracket, pairKey, playedPlayoffs } from '@/lib/nfl/bracket'
import type { Goal } from '@/lib/nfl/clinching'
import { describe, describePath, goalName, percent, status, type OutlookData } from '@/lib/nfl/outlook'
import type { GoalPaths, Path } from '@/lib/nfl/paths'
import { record, Schedule, seed, type ConferenceSeeds, type TieNote } from '@/lib/nfl/seeding'
import type { SeasonData } from '@/lib/nfl/types'
import { getTeam, type Conference } from '@/lib/teams'
import { useFavoriteTeam } from '@/lib/theme'
import { useData } from '@/lib/useData'
import css from './picture.module.css'

const CONFS = ['AFC', 'NFC'] as const
const GOAL_ORDER = ['berth', 'division', 'top'] as const

/** The league publishes its own list each week; we link the ones we've checked ours against. */
const LEAGUE_LIST: Record<number, string> = {
  17: 'https://www.nfl.com/news/playoff-clinching-scenarios-for-week-17-of-2026-nfl-season',
}

export function PicturePage() {
  const season = useData<SeasonData>('season')
  const outlook = useData<OutlookData>('outlook')
  if (season.status !== 'ready' || outlook.status !== 'ready') {
    const failed = season.status === 'error' || outlook.status === 'error'
    return <Page cover="road" title="Playoff picture"><DataNotice status={failed ? 'error' : 'loading'} what="the standings" /></Page>
  }
  return <Picture season={season.data} outlook={outlook.data} />
}

function Picture({ season, outlook }: { season: SeasonData; outlook: OutlookData }) {
  const { seeds, bracket, over } = useMemo(() => {
    const s = new Schedule(season.games)
    const seeds = seed(s)
    const done = playedPlayoffs(season.games)
    const field = (c: Conference) => seeds[c].rows.slice(0, 7).map((r) => r.team)
    const bracket = buildBracket({ AFC: field('AFC'), NFC: field('NFC') }, (r, h, a) => done.get(pairKey(r, h, a)) ?? null)
    return { seeds, bracket, over: !s.final.includes(-1) }
  }, [season])

  // The sections arrive after the data does, too late for the browser to follow a link to one itself.
  useEffect(() => { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView() }, [])

  return (
    <Page cover="road"
      title="Playoff picture"
      intro={over ? 'The seeds are set. Here is the bracket.' : `Where things stand in Week ${outlook.week}, and what each team needs.`}
    >
      <UpdatedThrough at={outlook.updatedAt} source="nflverse" />
      {!over && (
        <nav className={css.jump} aria-label="On this page">
          <a className="button" href="#needs">What each team needs</a>
          <a className="button" href="#race">The race</a>
        </nav>
      )}
      <section className={css.section}>
        <h2>{over ? 'The bracket' : 'If the season ended today'}</h2>
        <BracketView bracket={bracket} />
        {!over && <p><Link className="button button--pop" to="/play">Play it out from here</Link></p>}
      </section>

      <section className={css.section} id="race">
        <h2>The race</h2>
        <div className={css.pair}>
          {CONFS.map((c) => <Standings key={c} conf={c} seeds={seeds[c]} outlook={outlook} />)}
        </div>
        <p className="updated">
          Chances are our projection from {outlook.sims.toLocaleString()} simulated finishes. They use this week's
          point spreads, and team ratings built from recent spreads for the games after that.
        </p>
      </section>

      {outlook.week !== null && (
        <section className={css.section} id="needs">
          <h2>What each team needs</h2>
          <Needs season={season} seeds={seeds} outlook={outlook} />
          <p className="updated">
            The simplest ways come first, and every one is checked against thousands of finishes using the league's tiebreakers.
            “Tiebreaker” means the team can end up level with a rival and still go through. Ways that need a tie game are left out,
            {' '}except where the Week {outlook.week} lists say so.
            {LEAGUE_LIST[outlook.week] && <> Compare Week {outlook.week} with <a href={LEAGUE_LIST[outlook.week]}>the NFL's own list</a>.</>}
          </p>
        </section>
      )}

      <section className={css.section}>
        <h2>Tiebreakers in play</h2>
        <p className={css.lead}>Teams with the same record, and what puts one ahead{over ? '' : ' right now'}.</p>
        <div className={css.pair}>{CONFS.map((c) => <Ties key={c} conf={c} seeds={seeds[c]} outlook={outlook} />)}</div>
      </section>
    </Page>
  )
}

function Standings({ conf, seeds, outlook }: { conf: Conference; seeds: ConferenceSeeds; outlook: OutlookData }) {
  const alive = seeds.rows.filter((r) => !outlook.teams[r.team].out.includes('berth'))
  const out = seeds.rows.filter((r) => outlook.teams[r.team].out.includes('berth'))
  return (
    <div className="card">
      <h3>{conf}</h3>
      <div className={css.scroll} tabIndex={0} role="region" aria-label={`${conf} standings`}>
        <table className={css.table}>
          <thead>
            <tr><th scope="col">Seed</th><th scope="col">Team</th><th scope="col">Playoffs</th><th scope="col">Division</th><th scope="col">No.&nbsp;1</th></tr>
          </thead>
          <tbody>
            {alive.map((r) => {
              const o = outlook.teams[r.team]
              const cell = (g: Goal) => (o.clinched.includes(g) ? 'Yes' : o.out.includes(g) ? '–' : percent(Math.min(Math.max(o.odds[g], 0.001), 0.999)))
              return (
                <tr key={r.team} className={r.rank === 8 ? css.cut : undefined}>
                  <td>{r.seed ?? '–'}</td>
                  <th scope="row"><div>
                    <TeamBadge team={r.team} />
                    <span>{Object.keys(o.paths).length > 0 ? <a href={`#needs-${r.team}`}>{getTeam(r.team).name}</a> : getTeam(r.team).name}
                      <small>{record(r)}, {(status(r.team, o) ?? (r.seed ? 'Holding a spot' : 'In the hunt')).replace(/^(Clinched|Holding|In)/, (w) => w.toLowerCase()).replace(/^Won/, 'won')}</small></span>
                  </div></th>
                  <td>{cell('berth')}</td><td>{cell('division')}</td><td>{cell('top')}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {out.length > 0 && <p className={css.out}><strong>Out:</strong> {out.map((r) => getTeam(r.team).name).join(', ')}</p>}
    </div>
  )
}

function Needs({ season, seeds, outlook }: { season: SeasonData; seeds: Record<Conference, ConferenceSeeds>; outlook: OutlookData }) {
  const favorite = useFavoriteTeam()
  const racing = (team: string) => Object.keys(outlook.teams[team].paths).length > 0
  const card = (team: string, yours = false) => <Need key={team} team={team} yours={yours} season={season} outlook={outlook} />
  return (
    <>
      {favorite && (racing(favorite)
        ? card(favorite, true)
        : <p className="notice">Your {getTeam(favorite).name} have nothing left to play for in the standings: {status(favorite, outlook.teams[favorite])?.toLowerCase().replace(/no\. 1/, 'No. 1')}.</p>)}
      <div className={css.pair}>
        {CONFS.map((c) => {
          const rows = seeds[c].rows
          const settled = rows.filter((r) => !racing(r.team) && outlook.teams[r.team].clinched.length > 0)
          const out = rows.filter((r) => outlook.teams[r.team].out.includes('berth'))
          return (
            <div key={c} className={css.stack}>
              <h3>{c}</h3>
              {rows.filter((r) => racing(r.team) && r.team !== favorite).map((r) => card(r.team))}
              {settled.length > 0 && <p className={css.out}><strong>Settled:</strong> {settled.map((r) => `${getTeam(r.team).name} (${status(r.team, outlook.teams[r.team])!.replace(/^[WC]/, (x) => x.toLowerCase())})`).join(', ')}</p>}
              {out.length > 0 && <p className={css.out}><strong>Out:</strong> {out.map((r) => getTeam(r.team).name).join(', ')}</p>}
            </div>
          )
        })}
      </div>
    </>
  )
}

function Need({ team, yours, season, outlook }: { team: string; yours: boolean; season: SeasonData; outlook: OutlookData }) {
  const o = outlook.teams[team]
  const same = (a: unknown, b: unknown) => a !== undefined && JSON.stringify(a) === JSON.stringify(b)
  // For some teams the division is the only way in, so both goals need the same things.
  const together = same(o.paths.berth, o.paths.division)
  const rows = GOAL_ORDER.filter((g) => o.paths[g] && !(together && g === 'division'))
  const names = (goals: Goal[]) => GOAL_ORDER.filter((g) => goals.includes(g)).map((g) => (g === 'berth' ? 'Playoffs' : goalName(g, team))).join(', ')
  const week = (['berth', 'division', 'top'] as const).filter((g) => o.clinch[g] && !(g === 'division' && same(o.clinch.berth, o.clinch.division)))
  return (
    <article className="card" id={`needs-${team}`} data-need>
      <h4 className={css.team}><TeamBadge team={team} /> {getTeam(team).name}{yours && <span className={css.yours}>Your team</span>}</h4>
      <dl className={css.needs}>
        {rows.map((g) => (
          <div key={g}>
            <dt>{g === 'berth' ? (together ? `Playoffs and ${goalName('division', team)}` : 'Playoffs') : goalName(g, team)}</dt>
            <dd><Ways team={team} goal={o.paths[g]} games={season.games} /></dd>
          </div>
        ))}
        {o.clinched.length > 0 && <div><dt className={css.locked}>Locked up</dt><dd>{names(o.clinched)}</dd></div>}
        {o.out.length > 0 && <div><dt>Out of reach</dt><dd className={css.record}>{names(o.out)}</dd></div>}
      </dl>
      {(week.length > 0 || o.eliminated.length > 0) && (
        <details className={css.more}>
          <summary>What can settle it in Week {outlook.week}</summary>
          {week.map((g) => <Paths key={g} title={`${g === 'berth' && same(o.clinch.berth, o.clinch.division) ? `Playoff spot and ${goalName('division', team)}` : goalName(g, team)} if`} sets={o.clinch[g]!} />)}
          {o.eliminated.length > 0 && <Paths title="Out if" sets={o.eliminated} bad />}
        </details>
      )}
    </article>
  )
}

const lower = (x: string) => x[0].toLowerCase() + x.slice(1)

function Ways({ team, goal, games }: { team: string; goal?: GoalPaths; games: SeasonData['games'] }) {
  if (!goal?.paths.length) return <>Still possible, but it takes more than three other results.</>
  const line = (p: Path, i: number) => (
    <li key={i}>{i > 0 ? <><em>or</em> {lower(describePath(team, p, games))}</> : describePath(team, p, games)}{p.tiebreak && <> <span className={css.tag}>Tiebreaker</span></>}</li>
  )
  const rest = goal.paths.slice(3)
  return (
    <>
      <ul>{goal.paths.slice(0, 3).map(line)}</ul>
      {rest.length > 0 && (
        <details className={css.more}>
          <summary>{rest.length} more {rest.length === 1 ? 'way' : 'ways'}</summary>
          <ul>{rest.map((p, i) => line(p, i + 3))}</ul>
          {goal.more && <p className={css.record}>Longer combinations work too.</p>}
        </details>
      )}
      {rest.length === 0 && goal.more && <p className={css.record}>Longer combinations work too.</p>}
    </>
  )
}

function Paths({ title, sets, bad }: { title: string; sets: Parameters<typeof describe>[0][]; bad?: boolean }) {
  const shown = sets.slice(0, 5)
  return (
    <div className={css.paths}>
      <p className={bad ? css.bad : css.goal}>{title}</p>
      <ul>
        {shown.map((set, i) => <li key={i}>{i > 0 && <em>or </em>}{describe(set)}</li>)}
        {sets.length > shown.length && <li className={css.record}>and {sets.length - shown.length} longer paths</li>}
      </ul>
    </div>
  )
}

function Ties({ conf, seeds, outlook }: { conf: Conference; seeds: ConferenceSeeds; outlook: OutlookData }) {
  const names = (list: string[]) => list.map((t) => getTeam(t).name).join(' and ')
  const alive = (t: string) => !outlook.teams[t].out.includes('berth')
  const notes = seeds.notes.filter((n: TieNote) => alive(n.winner) && n.over.some(alive))
  return (
    <div>
      <h3>{conf}</h3>
      {notes.length === 0
        ? <p className={css.lead}>None among the teams still alive.</p>
        : <ul className={css.ties}>
            {notes.map((n, i) => (
              <li key={i}>
                <strong>{getTeam(n.winner).name}</strong> over {names(n.over)}
                <span>{n.step === 'unresolved' ? 'Too close for the steps we can check' : n.step[0].toUpperCase() + n.step.slice(1)}</span>
              </li>
            ))}
          </ul>}
    </div>
  )
}
