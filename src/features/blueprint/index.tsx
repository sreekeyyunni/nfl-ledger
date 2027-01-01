import { useRef, useState } from 'react'
import { Card, DataNotice, Page, TeamBadge, UpdatedThrough } from '@/components'
import { status, type OutlookData } from '@/lib/nfl/outlook'
import { getTeam } from '@/lib/teams'
import { useFavoriteTeam } from '@/lib/theme'
import { useData } from '@/lib/useData'
import {
  ordinal, qbColumns, RESULT, SIGN_NAME, signed, SIGNS,
  type BlueprintData, type Sign, type TeamBuild,
} from './blueprint'
import css from './blueprint.module.css'

/** The points-a-game scale runs from -12 to +16 */
const [LOW, HIGH] = [-12, 16]
const at = (v: number) => Math.max(0, Math.min(100, ((v - LOW) / (HIGH - LOW)) * 100))

export function BlueprintPage() {
  const blueprint = useData<BlueprintData>('blueprint')
  const outlook = useData<OutlookData>('outlook')
  return (
    <Page title="The blueprint" intro={blueprint.status === 'ready' && (
      <>What do teams that go deep in the playoffs have in common? We checked every conference finalist
        from {blueprint.data.first} to {blueprint.data.last}. They score a lot of points and win by a lot.
        They don't need a young roster, or a certain kind of quarterback.</>
    )}>
      {blueprint.status !== 'ready'
        ? <DataNotice status={blueprint.status} what="the blueprint" />
        : <Blueprint data={blueprint.data} outlook={outlook.status === 'ready' ? outlook.data : null} />}
    </Page>
  )
}

function Blueprint({ data, outlook }: { data: BlueprintData; outlook: OutlookData | null }) {
  return (
    <>
      <p className={css.jump}><a className="button button--primary" href="#teams">See this year's teams</a></p>
      <Common data={data} />
      <Quarterbacks data={data} />
      <YoungPlayers data={data} />
      <ThisYear data={data} outlook={outlook} />
      <Method data={data} />
    </>
  )
}

const share = (n: number, of: number) => Math.round((n / of) * 100)

function Common({ data }: { data: BlueprintData }) {
  const { counts, rates, record, top } = data
  const few = record.filter((r) => r.signs < 2).reduce((a, r) => ({ teams: a.teams + r.teams, deep: a.deep + r.deep }), { teams: 0, deep: 0 })
  const many = record.filter((r) => r.signs >= 2).reduce((a, r) => ({ teams: a.teams + r.teams, deep: a.deep + r.deep }), { teams: 0, deep: 0 })
  const groups = [
    { key: 'deep', name: 'Reached the conference title game', n: counts.deep },
    { key: 'early', name: 'Lost earlier in the playoffs', n: counts.early },
    { key: 'missed', name: 'Missed the playoffs', n: counts.missed },
  ] as const
  return (
    <section className={css.section} aria-labelledby="common">
      <div className={css.head}>
        <h2 id="common">Deep teams outscore everyone</h2>
        <p>Share of teams that ranked in the league's top {top} during the regular season.</p>
      </div>
      <div className={css.signs}>
        {SIGNS.map((s) => (
          <Card key={s}>
            <h3>{SIGN_NAME[s]}</h3>
            <p className={css.big}>{rates[s].deep} <span>of {counts.deep} deep teams</span></p>
            <ul className={css.bars}>
              {groups.map((g) => (
                <li key={g.key} data-group={g.key}>
                  <span>{g.name}</span><b className="num">{share(rates[s][g.key], g.n)}%</b>
                  <span className={css.track}><span style={{ width: `${share(rates[s][g.key], g.n)}%` }} /></span>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      <p className={css.takeaway}>
        Of the playoff teams with at least two of those three signs, <b>{many.deep} of {many.teams}</b> reached
        the conference title game. Of those with one or none, <b>{few.deep} of {few.teams}</b> did.
      </p>
    </section>
  )
}

function Quarterbacks({ data }: { data: BlueprintData }) {
  const columns = qbColumns(data.deep)
  const early = data.deep.filter((t) => t.qbSeason <= 4)
  const late = data.deep.filter((t) => t.qbSeason >= 10)
  const titles = (list: typeof early) => list.filter((t) => t.result === 'champion').length
  return (
    <section className={css.section} aria-labelledby="qb">
      <div className={css.head}>
        <h2 id="qb">Young quarterback or old one? Both work</h2>
        <p>Every deep team, by how long its regular-season starter had been in the league. {early.length} had one in his
          first four seasons and won {titles(early)} titles. {late.length} had one in his tenth or later and won {titles(late)}.</p>
      </div>
      <Card>
        <p className={css.legend}><span data-champ="true">Super Bowl champion</span></p>
        <div className={css.scroll} tabIndex={0} role="group" aria-label="Deep teams by quarterback experience">
          <ol className={css.columns}>
            {columns.map((c) => (
              <li key={c.label}>
                <ul>
                  {c.teams.map((t) => (
                    <li key={`${t.season}${t.team}`} data-champ={t.result === 'champion'}
                      title={`${t.season} ${getTeam(t.team).name}: ${t.qb}, ${ordinal(t.qbSeason)} season, ${RESULT[t.result]}`}>
                      <TeamBadge team={t.team} stacked named /><span className="num">{t.season}</span>
                      {t.result === 'champion' && <span className="visually-hidden">champion</span>}
                    </li>
                  ))}
                </ul>
                <b className="num">{c.label}</b>
              </li>
            ))}
          </ol>
        </div>
        <p className={css.axis}>Quarterback's season in the league</p>
      </Card>
    </section>
  )
}

function YoungPlayers({ data }: { data: BlueprintData }) {
  const { young } = data
  const same = young.range[0] <= 0 && young.range[1] >= 0
  return (
    <section className={css.section} aria-labelledby="young">
      <div className={css.head}>
        <h2 id="young">{same ? 'Every roster is young' : 'Young players on the roster'}</h2>
        <p>More than half the league is in its first four seasons, when players are usually cheapest.
          {same && ' Good teams and bad teams have about the same share, so a young roster alone doesn\'t mark a contender.'}</p>
      </div>
      <Card>
        <table className={css.plain}>
          <thead><tr><th scope="col">Average by finish</th><th scope="col">Roster in first four seasons</th></tr></thead>
          <tbody>
            <tr><th scope="row">Reached the conference title game</th><td>{Math.round(young.deep)}%</td></tr>
            <tr><th scope="row">Lost earlier in the playoffs</th><td>{Math.round(young.early)}%</td></tr>
            <tr><th scope="row">Missed the playoffs</th><td>{Math.round(young.missed)}%</td></tr>
          </tbody>
        </table>
      </Card>
    </section>
  )
}

function ThisYear({ data, outlook }: { data: BlueprintData; outlook: OutlookData | null }) {
  const favorite = useFavoriteTeam()
  const teams = data.teams.filter((t) => !outlook?.teams[t.team]?.out.includes('berth'))
  const [picked, setPicked] = useState<string | null>(null)
  const detail = useRef<HTMLDivElement>(null)
  const pick = (team: string) => {
    setPicked(team)
    // The list is taller than a phone screen, so bring the result up to the reader
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    requestAnimationFrame(() => detail.current?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'nearest' }))
  }
  const shown = teams.find((t) => t.team === picked) ?? teams.find((t) => t.team === favorite) ?? teams[0]
  if (!shown) return null
  return (
    <section className={css.section} id="teams" aria-labelledby="teams-title">
      <div className={css.head}>
        <h2 id="teams-title">This year's teams against the blueprint</h2>
        <p>Everyone still in the race, by how many of the three signs they show so far. Pick a team to see how it compares.</p>
      </div>
      <ul className={css.picker}>
        {[...teams].sort((a, b) => b.signs.length - a.signs.length).map((t) => {
          const o = outlook?.teams[t.team]
          return (
            <li key={t.team}>
              <button aria-pressed={t === shown} onClick={() => pick(t.team)}>
                <TeamBadge team={t.team} />
                <span><b>{getTeam(t.team).name}</b><small>{(o && status(t.team, o)) ?? 'In the race'}</small></span>
                <span className={css.score}><b className="num">{t.signs.length} of 3</b><small>signs</small></span>
              </button>
            </li>
          )
        })}
      </ul>
      <div ref={detail} className={css.detail}><Build build={shown} data={data} /></div>
    </section>
  )
}

const BAND: Record<Sign, string> = {
  margin: 'Average winning margin', scoring: 'Points scored, next to average', defense: 'Points kept off the board, next to average',
}

function Build({ build, data }: { build: TeamBuild; data: BlueprintData }) {
  const team = getTeam(build.team)
  return (
    <Card className={css.build}>
      <div className={css.teamHead} aria-live="polite">
        <TeamBadge team={build.team} size="lg" /><h3>{team.city} {team.name}</h3>
      </div>
      <div>
        <p className={css.legend} aria-hidden="true"><span data-dot="deep">{team.name}</span><span data-band="true">Middle half of deep teams</span></p>
        <ul className={css.meters}>
          {SIGNS.map((s) => {
            const [lo, hi] = data.middle[s], v = build.points[s], yes = build.signs.includes(s)
            return (
              <li key={s}>
                <div className={css.rank}>
                  <h4>{SIGN_NAME[s]}</h4>
                  <p><b>{ordinal(build.ranks[s])}</b> <span data-yes={yes}>{yes ? '✓ Top' : '✗ Outside top'} {data.top}</span></p>
                </div>
                <div>
                  <p className={css.points}><span>{BAND[s]}</span><b className="num">{signed(v)} a game</b></p>
                  <span className={css.line} aria-hidden="true">
                    <i data-zero="true" style={{ left: `${at(0)}%` }} />
                    <i data-band="true" style={{ left: `${at(lo)}%`, width: `${at(hi) - at(lo)}%` }} />
                    <i data-dot="deep" style={{ left: `${at(v)}%` }} />
                  </span>
                  <p className={css.note}>Middle half of deep teams: {signed(lo)} to {signed(hi)}</p>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
      <ul className={css.facts}>
        <li>Has played most like the <b>{build.like.season} {getTeam(build.like.team).name}</b>, who {RESULT[build.like.result]}.</li>
        <li><b>{build.qb}</b> has started the most games at quarterback. This is his {ordinal(build.qbSeason)} season.</li>
        <li><b>{Math.round(build.young)}%</b> of the roster is in its first four seasons. Deep teams average {Math.round(data.young.deep)}%.</li>
      </ul>
    </Card>
  )
}

function Method({ data }: { data: BlueprintData }) {
  return (
    <section className={css.method} aria-labelledby="method">
      <h2 id="method">How we worked it out</h2>
      <ul>
        <li><b>Deep teams</b> are the four that reached the conference title games each season, {data.counts.deep} in all.
          That's a small group, and a few franchises keep coming back. These are patterns, not a formula.</li>
        <li><b>The three signs</b> are top-{data.top} ranks in points scored, points allowed and point margin per game in the
          regular season. This year's ranks will move until the season ends.</li>
        <li><b>Quarterback</b> means whoever started the most regular-season games. He wasn't always the one who
          finished the playoffs: Nick Foles won the title for the 2017 Eagles after Carson Wentz got hurt.</li>
        <li><b>Young players</b> are in their first four seasons. We average each week's roster, without the practice squad or
          injured reserve.</li>
        <li><b>Has played most like</b> finds the past playoff team, from another franchise, that was closest in points scored
          and allowed against that season's average.</li>
      </ul>
      <UpdatedThrough at={data.updatedAt} source="nflverse" />
    </section>
  )
}
