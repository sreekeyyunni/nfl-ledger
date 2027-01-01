import { useRef, useState } from 'react'
import { Card, DataNotice, Page, TeamBadge, UpdatedThrough } from '@/components'
import { status, type OutlookData } from '@/lib/nfl/outlook'
import { getTeam } from '@/lib/teams'
import { useFavoriteTeam } from '@/lib/theme'
import { useData } from '@/lib/useData'
import {
  against, GROUP_NAME, GROUPS, money, ordinal, QB_STEP, qbColumns, RESULT, SIGN_NAME, SIGNS, standsOut,
  type BlueprintData, type Deal, type TeamBuild,
} from './blueprint'
import css from './blueprint.module.css'

/** Position along a cap-share scale that ends at `max` percent of the cap */
const along = (max: number) => (v: number) => `${Math.min(100, (v / max) * 100)}%`

export function BlueprintPage() {
  const blueprint = useData<BlueprintData>('blueprint')
  const outlook = useData<OutlookData>('outlook')
  return (
    <Page title="The blueprint" intro={blueprint.status === 'ready' && (
      <>What do teams that go deep in the playoffs have in common? We checked every conference finalist
        from {blueprint.data.first} to {blueprint.data.last}. They score a lot of points. How they spend
        their money barely sets them apart.</>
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
      <Money data={data} />
      <Quarterbacks data={data} />
      <RookieDeals data={data} />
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

function Money({ data }: { data: BlueprintData }) {
  const at = along(18)
  const clear = GROUPS.filter((g) => standsOut(data.traits[g]))
  return (
    <section className={css.section} aria-labelledby="money">
      <div className={css.head}>
        <h2 id="money">Where the money goes</h2>
        <p>Average share of the salary cap spent on each position. Deep teams look like everyone else almost
          everywhere{clear.length === 1 && <>, and {GROUP_NAME[clear[0]].toLowerCase()} is the only clear gap</>}.</p>
      </div>
      <Card>
        <p className={css.legend} aria-hidden="true"><span data-dot="deep">Deep teams</span><span data-dot="rest">Everyone else</span></p>
        <table className={css.spend}>
          <thead><tr><th scope="col">Position</th><td className={css.plot} /><th scope="col">Deep</th><th scope="col">Others</th></tr></thead>
          <tbody>
            {GROUPS.map((g) => {
              const t = data.traits[g]
              return (
                <tr key={g}>
                  <th scope="row">{GROUP_NAME[g]}{standsOut(t) && <em>Stands out</em>}</th>
                  <td className={css.plot} aria-hidden="true">
                    <span className={css.line}>
                      <i style={{ left: at(Math.min(t.deep, t.rest)), width: at(Math.abs(t.deep - t.rest)) }} />
                      <i data-dot="rest" style={{ left: at(t.rest) }} /><i data-dot="deep" style={{ left: at(t.deep) }} />
                    </span>
                  </td>
                  <td className="num">{t.deep.toFixed(1)}%</td><td className="num">{t.rest.toFixed(1)}%</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Card>
      <p className={css.note}>
        Don't read too much into tight ends. New England and Kansas City, with Rob Gronkowski and Travis Kelce, make
        up {data.deep.filter((t) => t.team === 'NE' || t.team === 'KC').length} of the {data.counts.deep} deep teams.
        Without those two franchises the gap is about half as big. Deep teams also had a little more of
        the cap in players who were on the team, {data.traits.total.deep}% against {data.traits.total.rest}%.
      </p>
    </section>
  )
}

function Quarterbacks({ data }: { data: BlueprintData }) {
  const columns = qbColumns(data.deep)
  const cheap = data.deep.filter((t) => t.qb < 6)
  const paid = data.deep.filter((t) => t.qb >= 12)
  const titles = (list: typeof cheap) => list.filter((t) => t.result === 'champion').length
  return (
    <section className={css.section} aria-labelledby="qb">
      <div className={css.head}>
        <h2 id="qb">Cheap quarterback or expensive one? Both work</h2>
        <p>Every deep team, by how much of the cap its quarterbacks took up. {cheap.length} spent under 6%
          and won {titles(cheap)} titles. {paid.length} spent 12% or more and won {titles(paid)}.</p>
      </div>
      <Card>
        <p className={css.legend}><span data-champ="true">Super Bowl champion</span></p>
        <div className={css.scroll} tabIndex={0} role="group" aria-label="Deep teams by quarterback spending">
          <ol className={css.columns}>
            {columns.map((c) => (
              <li key={c.from}>
                <ul>
                  {c.teams.map((t) => (
                    <li key={`${t.season}${t.team}`} data-champ={t.result === 'champion'}
                      title={`${t.season} ${getTeam(t.team).name}: ${t.qb}% on quarterbacks, ${RESULT[t.result]}`}>
                      <TeamBadge team={t.team} named /><span className="num">{t.season}</span>
                      {t.result === 'champion' && <span className="visually-hidden">champion</span>}
                    </li>
                  ))}
                </ul>
                <b className="num">{c.from}–{c.from + QB_STEP}</b>
              </li>
            ))}
          </ol>
        </div>
        <p className={css.axis}>Percent of the cap spent on quarterbacks</p>
      </Card>
    </section>
  )
}

function RookieDeals({ data }: { data: BlueprintData }) {
  const { rookieSnaps: snaps, rookieCap: cap } = data.traits
  return (
    <section className={css.section} aria-labelledby="rookies">
      <div className={css.head}>
        <h2 id="rookies">Everyone leans on rookie deals</h2>
        <p>Players on their first contract are a bargain. But bad teams have them too, so
          having a lot of them doesn't mark a contender.</p>
      </div>
      <Card>
        <table className={css.plain}>
          <thead><tr><th scope="col">First contracts</th><th scope="col">Deep teams</th><th scope="col">Everyone else</th></tr></thead>
          <tbody>
            <tr><th scope="row">Share of snaps played</th><td>{Math.round(snaps.deep)}%</td><td>{Math.round(snaps.rest)}%</td></tr>
            <tr><th scope="row">Share of the cap</th><td>{Math.round(cap.deep)}%</td><td>{Math.round(cap.rest)}%</td></tr>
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
        <p>Everyone still in the race, by how many of the three signs they show so far. Pick a team to see how it's built.</p>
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

const WORD = { less: 'Less than most', usual: 'Typical', more: 'More than most' }

function Build({ build, data }: { build: TeamBuild; data: BlueprintData }) {
  const team = getTeam(build.team)
  const at = along(24)
  const like = getTeam(build.like.team)
  return (
    <Card className={css.build}>
      <div className={css.teamHead} aria-live="polite">
        <TeamBadge team={build.team} size="lg" /><h3>{team.city} {team.name}</h3>
      </div>
      <dl className={css.ranks}>
        {SIGNS.map((s) => (
          <div key={s}>
            <dt>{SIGN_NAME[s]}</dt>
            <dd><b>{ordinal(build.ranks[s])}</b> <span data-yes={build.signs.includes(s)}>{build.signs.includes(s) ? '✓ Top' : '✗ Outside top'} {data.top}</span></dd>
          </div>
        ))}
      </dl>
      <p>Spends most like the <b>{build.like.season} {like.name}</b>, who {RESULT[build.like.result]}. Players on first
        contracts have played <b>{Math.round(build.rookieSnaps)}%</b> of the snaps for <b>{Math.round(build.rookieCap)}%</b> of the cap.</p>
      <div className={css.two}>
        <div>
          <h4>Where the money goes</h4>
          <p className={css.legend} aria-hidden="true"><span data-dot="deep">{team.name}</span><span data-band="true">Middle half of deep teams</span></p>
          <table className={css.spend}>
            <thead className="visually-hidden"><tr><th scope="col">Position</th><td className={css.plot} /><th scope="col">Share of the cap</th><th scope="col">Against deep teams</th></tr></thead>
            <tbody>
              {GROUPS.map((g) => {
                const t = data.traits[g], v = build.cap[g], word = against(v, t)
                return (
                  <tr key={g}>
                    <th scope="row">{GROUP_NAME[g]}<small data-far={word !== 'usual'}>{WORD[word]}</small></th>
                    <td className={css.plot} aria-hidden="true">
                      <span className={css.line}>
                        <i data-band="true" style={{ left: at(t.middle[0]), width: at(t.middle[1] - t.middle[0]) }} />
                        <i data-dot="deep" style={{ left: at(v) }} />
                      </span>
                    </td>
                    <td className="num">{v.toFixed(1)}%</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className={css.deals}>
          <Deals title="Best contracts" deals={build.best} />
          <Deals title="Worst contracts so far" deals={build.worst} />
          <p className={css.note}>“Plays like” is our estimate. It counts this season only, so time missed to injury hurts.
            Defensive tackles who mostly stop the run rate lower than they should. Offensive linemen, linebackers and
            defensive backs are left out, because their stats don't show their value.</p>
        </div>
      </div>
    </Card>
  )
}

const DEAL_POS: Record<string, string> = { QB: 'quarterbacks', RB: 'backs', WR: 'receivers', TE: 'tight ends', ED: 'edge rushers', IDL: 'defensive tackles' }

function Deals({ title, deals }: { title: string; deals: Deal[] }) {
  return (
    <div>
      <h4>{title}</h4>
      {deals.length === 0 && <p className={css.note}>None that we can measure.</p>}
      <ul>
        {deals.map((d) => (
          <li key={d.name}>
            <span><b>{d.name}</b><small>{ordinal(d.rank)} in production among {DEAL_POS[d.pos]}, {d.games} {d.games === 1 ? 'game' : 'games'}</small></span>
            <span className={css.pay}><b className="num">{money(d.apy)}</b><small>a year</small></span>
            <span className={css.pay}><b className="num">{money(d.worth)}</b><small>plays like</small></span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Method({ data }: { data: BlueprintData }) {
  return (
    <section className={css.method} aria-labelledby="method">
      <h2 id="method">How we worked it out</h2>
      <ul>
        <li><b>Deep teams</b> are the four that reached the conference title games each season, {data.counts.deep} in all.
          That's a small group, and a few franchises keep coming back. These are patterns, not proof that
          spending a certain way wins games.</li>
        <li><b>Cap shares</b> divide each player's cap charge by that season's league-wide cap. Charges left over from
          players who were cut or traded aren't in the records, so teams don't add up to 100%. Kickers,
          punters and long snappers are counted in the totals but not shown.</li>
        <li><b>Stands out</b> means the gap stayed on one side of zero in 90% of resamples of the 32 franchises. With
          ten positions tested, one could pass by luck.</li>
        <li><b>First contracts</b> cover drafted and undrafted rookie deals, fifth-year options and the one-year deals for
          players who can't yet negotiate elsewhere.</li>
        <li><b>Plays like</b> ranks players by production at their position, then finds the salary with the same rank: the
          5th most productive back is set against the 5th highest-paid one. Quarterbacks are ranked by expected points added;
          backs, receivers and tight ends by yards plus 20 per touchdown; edge rushers and defensive tackles by
          sacks, quarterback hits and tackles for loss. Pay is the contract's average per year. A best contract needs eight games played.</li>
      </ul>
      <p>Contract figures come from <a href="https://overthecap.com">Over The Cap</a>, by way of nflverse.</p>
      <UpdatedThrough at={data.updatedAt} source="Over The Cap and nflverse" />
    </section>
  )
}
