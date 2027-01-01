import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Card, DataNotice, Page, TeamBadge, UpdatedThrough } from '@/components'
import { BracketView } from '@/components/playoffs/BracketView'
import { DriveChart } from '@/components/playoffs/DriveChart'
import { buildBracket, pairKey, playedPlayoffs, ROUNDS, type Bracket, type Matchup } from '@/lib/nfl/bracket'
import { kickoffLabel } from '@/lib/nfl/kickoff'
import { percent, type OutlookData } from '@/lib/nfl/outlook'
import { record, Schedule, seed, type Row } from '@/lib/nfl/seeding'
import { gameChances, homeChance, type Odds } from '@/lib/nfl/simulate'
import { outcomeOf, type Game, type Outcome, type SeasonData } from '@/lib/nfl/types'
import { getTeam, textOn, type Conference } from '@/lib/teams'
import { useData } from '@/lib/useData'
import type { OddsReply, OddsRequest } from './odds.worker'
import { decode, empty, encode, pickable, useSavedPicks, type PlayState } from './picks'
import css from './play.module.css'

const CONFS = ['AFC', 'NFC'] as const

export function PlayPage() {
  const season = useData<SeasonData>('season')
  const outlook = useData<OutlookData>('outlook')
  if (season.status !== 'ready' || outlook.status !== 'ready') {
    const failed = season.status === 'error' || outlook.status === 'error'
    return <Page title="Play it out"><DataNotice status={failed ? 'error' : 'loading'} what="the schedule" /></Page>
  }
  return <Play season={season.data} outlook={outlook.data} />
}

function Play({ season, outlook }: { season: SeasonData; outlook: OutlookData }) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const mine = useSavedPicks(season.season, season.games)
  const friend = useMemo(() => decode(params.toString(), season.games), [params, season])
  const state = friend ?? mine.state
  const locked = friend !== null

  const schedule = useMemo(() => new Schedule(season.games), [season])
  const chances = useMemo(() => gameChances(schedule, season), [schedule, season])
  const settled = useMemo(() => playedPlayoffs(season.games), [season])
  const open = useMemo(() => pickable(season.games).filter((g) => outcomeOf(g) === null), [season])

  const codes = useMemo(() => schedule.withPicks(state.games), [schedule, state.games])
  const seeds = useMemo(() => seed(schedule, codes), [schedule, codes])
  const before = useMemo(() => seed(schedule), [schedule])
  const left = open.filter((g) => !state.games[g.id]).length

  const resolve = (b: PlayState['bracket']) => buildBracket(
    { AFC: seeds.AFC.rows.slice(0, 7).map((r) => r.team), NFC: seeds.NFC.rows.slice(0, 7).map((r) => r.team) },
    (round, h, a) => settled.get(pairKey(round, h, a)) ?? (b[round].includes(h) ? h : b[round].includes(a) ? a : null),
  )
  const bracket = resolve(state.bracket)
  /** Set once you pick in the bracket, so the champion scrolls into view then but not on a page load. */
  const touched = useRef(false)
  const odds = useLiveOdds(season, codes, settled, state.bracket, outlook)

  /** Fills every unpicked game: the favorite, or a dice roll weighted by the chances. */
  const fillGames = (roll: boolean) => mine.setState((s) => {
    const games = { ...s.games }
    for (const g of open) {
      const p = chances[schedule.index.get(g.id)!]
      games[g.id] ??= (roll ? Math.random() < p : p >= 0.5) ? 'H' : 'A'
    }
    return { ...s, games }
  })
  const fillBracket = (roll: boolean) => { touched.current = true; mine.setState((s) => {
    const b = structuredClone(s.bracket)
    for (const round of ROUNDS) {
      const now = resolve(b)
      const games = round === 'SB' ? [now.SB] : CONFS.flatMap((c) => now[round][c] ?? [])
      for (const m of games) {
        if (!m || m.winner) continue
        const p = homeChance(season, m.home, m.away, round === 'SB')
        b[round].push((roll ? Math.random() < p : p >= 0.5) ? m.home : m.away)
      }
    }
    return { ...s, bracket: b }
  }) }

  return (
    <Page title="Play it out" intro="Pick the games that are left, then play the bracket through to a champion. Your picks save in this browser as you go.">
      {friend && (
        <div className={css.friend} role="status">
          <p><strong>You're looking at a friend's picks.</strong> Yours are safe.</p>
          <div className={css.actions}>
            <button className="button button--primary" onClick={() => navigate('/play')}>Make my own</button>
            <button className="button" onClick={() => { mine.setState(friend); navigate('/play') }}>Start from these picks</button>
          </div>
        </div>
      )}

      {open.length > 0 && (
        <section className={css.section} aria-labelledby="games">
          <div className={css.head}>
            <h2 id="games">Finish the season</h2>
            <p aria-live="polite">{left === 0 ? 'Every game is picked.' : `${open.length - left} of ${open.length} picked`}</p>
            {!locked && (
              <div className={css.actions}>
                {left > 0 && <button className="button" onClick={() => fillGames(false)}>Fill with favorites</button>}
                {left > 0 && <button className="button" onClick={() => fillGames(true)}>Surprise me</button>}
                {left < open.length && <button className="button" onClick={() => mine.setState(empty())}>Start over</button>}
              </div>
            )}
          </div>
          <div className={css.board}>
            <div className={css.strip} aria-hidden>
              {CONFS.map((c) => (
                <div key={c}><span>{c}</span>{seeds[c].rows.slice(0, 7).map((r) => <TeamBadge key={r.team} team={r.team} stacked abbr />)}</div>
              ))}
            </div>
            <GameList
              season={season} outlook={outlook} state={state} locked={locked} pick={mine.pickGame}
              chance={(g) => chances[schedule.index.get(g.id)!]}
            />
            <div className={css.seeds}>
              {CONFS.map((c) => <Seeds key={c} conf={c} rows={seeds[c].rows} before={before[c].rows} />)}
              {left > 0 && <p className="updated">Seeds count the picks you've made so far. Arrows compare with today's standings.</p>}
            </div>
          </div>
        </section>
      )}

      <section className={css.section} aria-labelledby="bracket">
        <div className={css.head}>
          <h2 id="bracket">Play the bracket</h2>
          {left === 0 && !locked && (
            <div className={css.actions}>
              {!bracket.champion && <button className="button" onClick={() => fillBracket(false)}>Fill with favorites</button>}
              {!bracket.champion && <button className="button" onClick={() => fillBracket(true)}>Surprise me</button>}
              {ROUNDS.some((r) => state.bracket[r].length) && (
                <button className="button" onClick={() => mine.setState((s) => ({ ...s, bracket: empty().bracket }))}>Clear bracket</button>
              )}
            </div>
          )}
        </div>
        {left > 0
          ? <div className="notice">
              <p>{left === 1 ? 'One game is' : `${left} games are`} still unpicked, so the seeds can move. Pick {left === 1 ? 'it' : 'them'} to open the bracket.</p>
              {!locked && <button className={`button button--pop ${css.unlock}`} onClick={() => fillGames(false)}>Let the favorites win the rest</button>}
            </div>
          : <>
              {bracket.champion && <Champion key={bracket.champion} reveal={touched} team={bracket.champion} bracket={bracket} season={season.season} share={`/play?${encode(state, season.games)}`} />}
              <BracketView
                bracket={bracket}
                onPick={locked ? undefined : (round, winner, loser) => { touched.current = true; mine.pickWinner(round, winner, loser) }}
                isFinal={(m: Matchup) => settled.has(pairKey(m.round, m.home, m.away))}
                chance={(round, h, a) => homeChance(season, h, a, round === 'SB')}
              />
            </>}
      </section>

      {!bracket.champion && (
        <section className={css.section}>
          <h2>Who can make it from here</h2>
          <Card>
            <DriveChart rows={odds.rows} label="Chance to reach the Super Bowl, given your picks" />
            <p className={`updated ${css.note}`}>
              {odds.fresh ? 'Our projection, from 5,000 simulated finishes built on recent point spreads.' : 'Updating…'}
            </p>
          </Card>
        </section>
      )}
      <UpdatedThrough at={season.updatedAt} source="nflverse" />
    </Page>
  )
}

function GameList({ season, outlook, state, locked, pick, chance }: {
  season: SeasonData; outlook: OutlookData; state: PlayState; locked: boolean
  pick: (id: string, o: Outcome) => void; chance: (g: Game) => number
}) {
  const weeks = [...new Set(pickable(season.games).map((g) => g.week))]
  const [week, setWeek] = useState(outlook.week && weeks.includes(outlook.week) ? outlook.week : weeks[0])
  const games = season.games.filter((g) => g.type === 'REG' && g.week === week)
  const alive = (t: string) => !outlook.teams[t].out.includes('berth')
  const matter = games.filter((g) => alive(g.home) || alive(g.away))
  const rest = games.filter((g) => !alive(g.home) && !alive(g.away))
  const unpicked = (w: number) => season.games.filter((g) => g.type === 'REG' && g.week === w && !outcomeOf(g) && !state.games[g.id]).length
  const row = (g: Game) => <GameRow key={g.id} g={g} picked={state.games[g.id]} locked={locked} pick={pick} chance={chance(g)} />
  return (
    <div className={css.list}>
      <div className={css.weeks} role="group" aria-label="Week">
        {weeks.map((w) => (
          <button key={w} className="button" aria-pressed={w === week} onClick={() => setWeek(w)}>
            Week {w} <span>{unpicked(w) ? `${unpicked(w)} to pick` : 'Done'}</span>
          </button>
        ))}
      </div>
      <ul className={css.games}>{matter.map(row)}</ul>
      {rest.length > 0 && (
        <>
          <h3 className={css.rest}>Both teams are out, but these can still swing a tiebreaker</h3>
          <ul className={css.games}>{rest.map(row)}</ul>
        </>
      )}
    </div>
  )
}

function GameRow({ g, picked, locked, pick, chance }: {
  g: Game; picked?: Outcome; locked: boolean; pick: (id: string, o: Outcome) => void; chance: number
}) {
  const final = outcomeOf(g)
  const result = final ?? picked
  const side = (team: string, o: 'H' | 'A', p: number, score: number | null) => {
    const won = result === o
    const body = (
      <>
        <TeamBadge team={team} />
        <span className={css.name}>{getTeam(team).name}</span>
        <span className={css.chance}>{final ? score : percent(p)}</span>
      </>
    )
    const cls = `${css.side} ${won ? css.won : result ? css.lost : ''}`
    return final || locked
      ? <div className={cls}>{body}{won && <span className="visually-hidden"> wins</span>}</div>
      : <button className={cls} aria-pressed={won} onClick={() => pick(g.id, o)}>{body}</button>
  }
  return (
    <li className={css.game}>
      <p className={css.when}>
        {final ? 'Final' : kickoffLabel(g.kickoff)}
        {final && picked && <span className={final === picked ? css.hit : css.miss}>{final === picked ? '✓ You called it' : '✗ You missed this one'}</span>}
      </p>
      <div className={css.sides}>
        {side(g.away, 'A', 1 - chance, g.awayScore)}
        {final || locked
          ? <span className={css.at}>{result === 'T' ? 'Tie' : 'at'}</span>
          : <button className={`${css.tie} ${picked === 'T' ? css.won : ''}`} aria-pressed={picked === 'T'} onClick={() => pick(g.id, 'T')}>Tie</button>}
        {side(g.home, 'H', chance, g.homeScore)}
      </div>
    </li>
  )
}

function Seeds({ conf, rows, before }: { conf: Conference; rows: Row[]; before: Row[] }) {
  const was = Object.fromEntries(before.map((r) => [r.team, r.rank]))
  return (
    <div className="card">
      <h3>{conf}</h3>
      <ol className={css.seedList}>
        {rows.slice(0, 10).map((r) => {
          const move = was[r.team] - r.rank
          return (
            <li key={r.team} className={r.seed ? undefined : css.outside}>
              <span className={css.rank}>{r.seed ?? ''}</span>
              <TeamBadge team={r.team} />
              <span className={css.name}>{getTeam(r.team).name}</span>
              {move !== 0 && (
                <span className={move > 0 ? css.hit : css.miss}>
                  <span aria-hidden>{move > 0 ? '▲' : '▼'}{Math.abs(move)}</span>
                  <span className="visually-hidden">{move > 0 ? 'up' : 'down'} {Math.abs(move)}</span>
                </span>
              )}
              <span className={css.chance}>{record(r)}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

const NUMERALS: [number, string][] = [[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
function roman(n: number): string {
  let out = ''
  for (const [value, letters] of NUMERALS) while (n >= value) { out += letters; n -= value }
  return out
}

function Champion({ team, bracket, season, share, reveal }: { reveal: RefObject<boolean>; team: string; bracket: Bracket; season: number; share: string }) {
  const [note, setNote] = useState('')
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (reveal.current) box.current?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [reveal])
  const t = getTeam(team)
  const beaten = [...CONFS.flatMap((c) => [...bracket.WC[c], ...bracket.DIV[c], bracket.CON[c]]), bracket.SB]
    .flatMap((m) => (m && m.winner === team ? [getTeam(m.home === team ? m.away : m.home).name] : []))
  const send = async () => {
    const url = new URL(share, location.origin).href
    const text = `I have the ${t.name} winning it all. Play it out yourself:`
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ text, url }); return } catch (e) { if ((e as Error).name === 'AbortError') return }
    }
    try { await navigator.clipboard.writeText(url); setNote('Link copied') } catch { setNote(url) }
  }
  return (
    <div ref={box} className={css.champion} style={{ '--team': t.color, '--team-2': t.color2, '--on-team': textOn(t.color) } as CSSProperties}>
      <p>Your Super Bowl {roman(season - 1965)} champion</p>
      <p className={css.champ}>{t.city} {t.name}</p>
      <p>They beat the {beaten.slice(0, -1).join(', the ')} and the {beaten.at(-1)}.</p>
      <div className={css.actions}>
        <button className={css.share} onClick={send}>Share my bracket</button>
        <span role="status">{note}</span>
      </div>
    </div>
  )
}

/** Re-runs the projection in a worker whenever the picks change. */
function useLiveOdds(season: SeasonData, codes: Int8Array, settled: Map<string, string>, picks: PlayState['bracket'], outlook: OutlookData) {
  const [result, setResult] = useState<{ id: number; odds: Record<string, Odds> }>(() => ({
    id: 0, odds: Object.fromEntries(Object.entries(outlook.teams).map(([t, o]) => [t, o.odds])),
  }))
  const [asked, setAsked] = useState(0)
  const worker = useRef<Worker | null>(null)
  const count = useRef(0)

  useEffect(() => {
    const w = new Worker(new URL('./odds.worker.ts', import.meta.url), { type: 'module' })
    w.onmessage = ({ data }: MessageEvent<OddsReply>) => { if (data.id === count.current) setResult(data) }
    w.postMessage({ id: -1, season, codes, settled: [], picks: empty().bracket } satisfies OddsRequest)
    worker.current = w
    return () => { w.terminate(); worker.current = null }
    // The worker only needs the season once; later requests carry the picks.
  }, [season])

  useEffect(() => {
    const id = ++count.current
    setAsked(id)
    const wait = setTimeout(() => worker.current?.postMessage({ id, codes, settled: [...settled], picks } satisfies OddsRequest), 150)
    return () => clearTimeout(wait)
  }, [codes, settled, picks])

  const rows = Object.entries(result.odds)
    .map(([team, o]) => ({ team, value: o.superBowl }))
    .filter((r) => r.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 14)
  return { rows, fresh: result.id === asked }
}
