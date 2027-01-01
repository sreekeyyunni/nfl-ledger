import { useMemo } from 'react'
import { Link } from 'react-router'
import { DataNotice, Page, TeamBadge, UpdatedThrough } from '@/components'
import { BracketView } from '@/components/playoffs/BracketView'
import { buildBracket, pairKey, playedPlayoffs } from '@/lib/nfl/bracket'
import type { Goal } from '@/lib/nfl/clinching'
import { describe, goalName, percent, status, type OutlookData } from '@/lib/nfl/outlook'
import { record, Schedule, seed, type ConferenceSeeds, type TieNote } from '@/lib/nfl/seeding'
import type { SeasonData } from '@/lib/nfl/types'
import { getTeam, type Conference } from '@/lib/teams'
import { useData } from '@/lib/useData'
import css from './picture.module.css'

const CONFS = ['AFC', 'NFC'] as const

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

  return (
    <Page cover="road"
      title="Playoff picture"
      intro={over ? 'The seeds are set. Here is the bracket.' : `Where things stand in Week ${outlook.week}, and what each team needs.`}
    >
      <UpdatedThrough at={outlook.updatedAt} source="nflverse" />
      <section className={css.section}>
        <h2>{over ? 'The bracket' : 'If the season ended today'}</h2>
        <BracketView bracket={bracket} />
        {!over && <p><Link className="button button--pop" to="/play">Play it out from here</Link></p>}
      </section>

      <section className={css.section}>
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
        <section className={css.section}>
          <h2>What clinches in Week {outlook.week}</h2>
          <div className={css.pair}>{CONFS.map((c) => <Clinching key={c} conf={c} seeds={seeds[c]} outlook={outlook} />)}</div>
          <p className="updated">
            We work these out by testing thousands of finishes against the league's tiebreakers. Paths that need an exact tie are left out.
            {LEAGUE_LIST[outlook.week] && <> Compare with <a href={LEAGUE_LIST[outlook.week]}>the NFL's own list</a>.</>}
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
                    <span>{getTeam(r.team).name}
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

function Clinching({ conf, seeds, outlook }: { conf: Conference; seeds: ConferenceSeeds; outlook: OutlookData }) {
  const teams = seeds.rows.filter((r) => {
    const o = outlook.teams[r.team]
    return Object.keys(o.clinch).length > 0 || o.eliminated.length > 0
  })
  return (
    <div className={css.stack}>
      <h3>{conf}</h3>
      {teams.length === 0 && <p className="notice">Nothing left to clinch this week.</p>}
      {teams.map(({ team }) => {
        const o = outlook.teams[team]
        // A playoff spot that only ever comes with the division is the same list twice.
        const goals = (['top', 'division', 'berth'] as const).filter((g) =>
          o.clinch[g] && !(g === 'berth' && JSON.stringify(o.clinch.berth) === JSON.stringify(o.clinch.division)))
        return (
          <article key={team} className="card">
            <h4 className={css.team}><TeamBadge team={team} /> {getTeam(team).name}</h4>
            {goals.map((g) => <Paths key={g} title={`${goalName(g, team)} if`} sets={o.clinch[g]!} />)}
            {o.eliminated.length > 0 && <Paths title="Out if" sets={o.eliminated} bad />}
          </article>
        )
      })}
    </div>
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
