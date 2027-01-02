import { useState } from 'react'
import { Card, DataNotice, Page, TeamBadge, UpdatedThrough } from '@/components'
import { getTeam, TEAM_LIST } from '@/lib/teams'
import { useData } from '@/lib/useData'
import { defense, describe, matchup, offense, type Metric, type Profile, type Snapshot } from './model'
import { Explain, Guide } from './Concept'
import s from './Lab.module.css'

const options = [...TEAM_LIST].sort((a, b) => a.city.localeCompare(b.city))
const date = (day: string) => new Date(day).toLocaleDateString('en-US', {
  month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC',
})

function Picker({ team, choices, label, change }: {
  team: string; choices: string[]; label: string; change: (team: string) => void
}) {
  return <label className={s.picker}>
    <TeamBadge team={team} size="lg" />
    <select aria-label={label} value={team} onChange={e => change(e.target.value)}>
      {choices.map(code => <option key={code} value={code}>{getTeam(code).name}</option>)}
    </select>
  </label>
}

function Stat({ metric, profile, full, unit }: { metric: Metric; profile: Profile; full?: boolean; unit?: string }) {
  const stat = profile[metric]
  const { name, style, number } = describe(metric, stat)
  return <div className={s.stat}>
    {full ? <span>{name}</span> : <span className="visually-hidden">{unit}, {name}</span>}
    <div className={s.score}><strong>{number}</strong><b aria-label={`League rank ${stat.rank}`}>#{stat.rank}</b></div>
    <div className={s.track} aria-hidden><div style={{ width: (33 - stat.rank) / 32 * 100 + '%' }} /></div>
    <span>{style}</span>
  </div>
}

function Matchups({ teams, a, b }: { teams: Snapshot['teams']; a: string; b: string }) {
  const groups = [matchup(teams, a, b), matchup(teams, b, a)]
  const sorted = groups.flat().sort((x, y) => Math.abs(y.gap) - Math.abs(x.gap))
  const best = sorted[0]
  const tied = Math.abs(best.gap) === Math.abs(sorted[1].gap)
  const skill = best.name === 'Big plays' ? 'big-play rate' : best.name.toLowerCase() + ' efficiency'
  const counter = best.name === 'Big plays' ? 'at limiting them' : best.name === 'Passing' ? 'against the pass' : 'against the run'
  return <>
    {!best.winner ? <p role="status">All six comparisons are even.</p> : <section className={s.edge} aria-live="polite">
      <b>{tied ? 'Tied for biggest edge' : 'Biggest edge'}</b>
      <div>
        <h2>{getTeam(best.winner).name} {best.gap > 0 ? 'offense' : 'defense'} · {best.name}</h2>
        <p>{best.attack} ranks #{teams[best.attack][best.left].rank} in {skill}.
          {' '}{best.defend} ranks #{teams[best.defend][best.right].rank} {counter}.</p>
      </div>
    </section>}
    <div className={s.snap} key={a + b}>
      <p><strong>Watch the snap</strong> · {best.name === 'Rushing'
        ? `Can ${best.defend} force ${best.attack}’s runner back inside?`
        : best.name === 'Passing'
          ? `Can ${best.attack} stretch one side of ${best.defend}’s coverage with routes at different depths?`
          : `If ${best.attack} fakes a handoff, does ${best.defend} leave space behind the linebackers?`}</p>
      <Explain topic={best.name === 'Rushing' ? 'zone' : best.name === 'Passing' ? 'flood' : 'fake'} />
    </div>
    <div className={s.grid}>
      {groups.map(group => {
        const { attack, defend } = group[0]
        return <Card key={attack}>
          <h2 className={s.header}><span><TeamBadge team={attack} named /> Offense</span>
            <span><TeamBadge team={defend} named /> Defense</span></h2>
          {group.map(({ name, left, right, winner }) => <div className={s.row} key={name}>
            <h3>{name === 'Big plays' ? 'Big plays' : name + ' EPA'} <small>{winner ? winner + ' edge' : 'Even'}</small></h3>
            <Stat metric={left} profile={teams[attack]} unit={attack + ' offense'} />
            <Stat metric={right} profile={teams[defend]} unit={defend + ' defense'} />
          </div>)}
        </Card>
      })}
    </div>
    <p className={s.note}>Passing and rushing show expected points added (EPA) per dropback and per run. Big plays show the share of snaps gaining 20+ yards on a dropback or 10+ on a run. Lower is better for the defense.</p>
  </>
}

function ScoutingRead({ code, profile, attack }: { code: string; profile: Profile; attack: boolean }) {
  const runFirst = profile.passRate.rank > 24
  const pressure = profile.blitz.rank <= 8
  const metric = attack ? (runFirst ? 'passRate' : 'playAction') : 'blitz'
  const stat = describe(metric, profile[metric])
  return <div className={s.scout} key={code}>
    <p><strong>{stat.name} · {stat.number}</strong> · {attack
      ? runFirst ? 'Track the guards to see where the run is headed.' : 'On a run fake, check which linebacker steps forward.'
      : `Pressure rate ranks #${profile.pressure.rank}. Count the rushers to see how the pressure develops.`}</p>
    <Explain topic={attack ? runFirst ? 'pull' : 'fake' : pressure ? 'blitz' : 'sim'} />
    <Explain topic={attack ? runFirst ? 'zone' : 'flood' : 'two'} />
  </div>
}

function Lab({ data, codes }: { data: Snapshot; codes: string[] }) {
  const [a, setA] = useState(codes.includes('SF') ? 'SF' : codes[0])
  const [b, setB] = useState(codes.includes('SEA') && a !== 'SEA' ? 'SEA' : codes.find(c => c !== a))
  const [compare, setCompare] = useState(!!b)
  return <div className={s.lab}>
    <div className={s.toolbar}>
      <div className={s.tabs}>
        {['Matchup', 'Team profile'].map((label, i) =>
          <button key={label} className={compare === (i === 0) ? 'button button--primary' : 'button'}
            aria-pressed={compare === (i === 0)} disabled={i === 0 && !b} onClick={() => setCompare(i === 0)}>{label}</button>)}
      </div>
      <span>2026 regular season · Updated through {date(data.updatedThrough)}</span>
    </div>
    <div className={s.controls}>
      <Picker team={a} label="Team" choices={codes} change={code => {
        if (code === b) setB(a)
        setA(code)
      }} />
      {compare && b && <><strong>vs</strong>
        <Picker team={b} label="Opponent" choices={codes.filter(code => code !== a)} change={setB} /></>}
    </div>
    {compare && b ? <Matchups teams={data.teams} a={a} b={b} /> :
      <div className={s.grid}>
        {[offense, defense].map(metrics => <Card key={metrics[0]}>
          <h2 className={s.title}><TeamBadge team={a} /> {getTeam(a).name} {metrics === offense ? 'offense' : 'defense'}</h2>
          <ScoutingRead code={a} profile={data.teams[a]} attack={metrics === offense} />
          {metrics.map(metric => <Stat key={metric} metric={metric} profile={data.teams[a]} full />)}
        </Card>)}
      </div>}
    <p className={s.note}>Diagrams illustrate what to look for. Season ranks alone can’t identify a team’s play calls. Explore more schemes at <a href="https://coaching-tree.app/schemes">Coaching Tree</a>.</p>
    <Guide />
    <details className={s.note}>
      <summary>How to read the numbers</summary>
      <p>Longer bars mean higher league ranks. Fastest pace and lowest EPA and big-play rate allowed rank first. Other stats rank highest first. Labels group the top eight, middle 16 and bottom eight.</p>
      <p>The biggest edge is the widest rank gap across passing, rushing and big plays in either direction. It describes season performance and doesn’t predict the winner.</p>
      <p>EPA measures how much a play changes expected points. Dropbacks include sacks and scrambles. Big plays gain 20+ yards on a dropback or 10+ on a designed run.</p>
      <p>Pace measures game-clock seconds between consecutive snaps in the same drive and quarter. It covers close-game situations only. On both snaps, the offense must have a 20% to 80% chance of winning with more than two minutes left in the half.</p>
      <p>Pass rate counts dropbacks per snap. Play action and blitz rates count run fakes and blitzes per charted dropback. Pressure rate counts pressures per dropback faced. Kneels, spikes and two-point tries are excluded.</p>
    </details>
    <div className={s.note}>
      <p>Play action and blitzes through {date(data.chartedThrough)} · Pressure through {date(data.pressureThrough)}</p>
      <UpdatedThrough at={data.updatedAt} source="nflverse · FTN Fantasy · Pro Football Reference" />
    </div>
  </div>
}

export function StyleLabPage() {
  const state = useData<Snapshot>('style-lab')
  const codes = options.map(t => t.abbr).filter(code => state.status === 'ready' &&
    [...offense, ...defense].every(key => Number.isFinite(state.data?.teams?.[code]?.[key]?.value)))
  return <Page title="Style lab" intro="Find the biggest mismatch between two teams or take a closer look at one.">
    {state.status !== 'ready' ? <DataNotice status={state.status} what="team profiles" />
      : codes.length ? <Lab data={state.data} codes={codes} />
      : <p className="notice" role="status">No team profiles are available yet.</p>}
  </Page>
}
