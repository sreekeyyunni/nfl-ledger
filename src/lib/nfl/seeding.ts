/**
 * NFL seeding with the league's tiebreakers.
 * Rules: https://operations.nfl.com/the-rules/nfl-tiebreaking-procedures
 *
 * Steps run in the league's order. Net touchdowns (the last step before a coin toss) needs data
 * we don't have, so a tie that survives to there is broken alphabetically and marked `unresolved`.
 */
import { getTeam, TEAM_LIST, type Conference } from '../teams.ts'
import { outcomeOf, type Game, type Outcome, type Picks } from './types.ts'

export type Step =
  | 'head-to-head' | 'division record' | 'common games' | 'conference record'
  | 'strength of victory' | 'strength of schedule'
  | 'points ranking in conference' | 'points ranking in league'
  | 'net points in common games' | 'net points in conference games' | 'net points'
  | 'unresolved'

const POINT_STEPS: ReadonlySet<Step> = new Set([
  'points ranking in conference', 'points ranking in league', 'net points in common games',
  'net points in conference games', 'net points', 'unresolved',
])

export interface TieNote {
  kind: 'division' | 'wild card' | 'division winners'
  winner: string
  over: string[]
  step: Step
  /** True when the step depends on points from games that have no score yet. */
  provisional: boolean
}

export interface Row {
  team: string
  w: number
  l: number
  t: number
  /** 1 to 4 within the division */
  divRank: number
  /** 1 to 16 within the conference */
  rank: number
  /** 1 to 7, or null outside the field */
  seed: number | null
}

export interface ConferenceSeeds {
  rows: Row[]
  notes: TieNote[]
}

const N = TEAM_LIST.length
const ABBR = TEAM_LIST.map((t) => t.abbr)
const IDX: Record<string, number> = Object.fromEntries(ABBR.map((a, i) => [a, i]))
const CONF = TEAM_LIST.map((t) => t.conf)
const DIV = TEAM_LIST.map((t) => `${t.conf} ${t.div}`)
const DIVISIONS = (['AFC', 'NFC'] as const).map((conf) => ({
  conf,
  divs: [...new Set(DIV.filter((_, i) => CONF[i] === conf))].map((d) => DIV.flatMap((x, i) => (x === d ? [i] : []))),
}))

/** Result codes: 0 home win, 1 away win, 2 tie, -1 not played. */
export type Code = -1 | 0 | 1 | 2
export const codeOf = (o: Outcome | null | undefined): Code => (o === 'H' ? 0 : o === 'A' ? 1 : o === 'T' ? 2 : -1)

/** Schedule indexed once, so that many sets of results can be seeded quickly. */
export class Schedule {
  readonly games: Game[]
  readonly home: Int8Array
  readonly away: Int8Array
  /** Results already final; -1 where the game hasn't been played. */
  readonly final: Int8Array
  readonly byTeam: number[][]
  readonly index: Map<string, number>

  constructor(games: readonly Game[]) {
    this.games = games.filter((g) => g.type === 'REG')
    this.home = Int8Array.from(this.games, (g) => IDX[getTeam(g.home).abbr])
    this.away = Int8Array.from(this.games, (g) => IDX[getTeam(g.away).abbr])
    this.final = Int8Array.from(this.games, (g) => codeOf(outcomeOf(g)))
    this.byTeam = ABBR.map((_, t) => this.games.flatMap((_, i) => (this.home[i] === t || this.away[i] === t ? [i] : [])))
    this.index = new Map(this.games.map((g, i) => [g.id, i]))
  }

  /** Final results plus picks for the rest. A final score always beats a pick. */
  withPicks(picks: Picks): Int8Array {
    const codes = this.final.slice()
    for (const [id, o] of Object.entries(picks)) {
      const i = this.index.get(id)
      if (i !== undefined && codes[i] === -1) codes[i] = codeOf(o)
    }
    return codes
  }
}

export class Table {
  readonly w = new Uint8Array(N)
  readonly l = new Uint8Array(N)
  readonly t = new Uint8Array(N)
  readonly pct = new Float64Array(N)
  private points: { scored: number[]; allowed: number[]; net: number[] } | null = null
  readonly missingScores: boolean
  readonly s: Schedule
  readonly codes: Int8Array

  constructor(s: Schedule, codes: Int8Array) {
    this.s = s
    this.codes = codes
    let missing = false
    for (let i = 0; i < codes.length; i++) {
      const c = codes[i]
      if (c === -1) continue
      if (s.final[i] === -1) missing = true
      const h = s.home[i], a = s.away[i]
      if (c === 2) { this.t[h]++; this.t[a]++ } else if (c === 0) { this.w[h]++; this.l[a]++ } else { this.w[a]++; this.l[h]++ }
    }
    this.missingScores = missing
    for (let i = 0; i < N; i++) this.pct[i] = ratio(this.w[i], this.l[i], this.t[i])
  }

  /** Win percentage against opponents that pass the filter, and the number of games. */
  against(team: number, ok: (opp: number) => boolean): { pct: number; n: number } {
    let w = 0, l = 0, t = 0
    this.each(team, (opp, r) => { if (ok(opp)) { if (r === 1) w++; else if (r === 0) l++; else t++ } })
    return { pct: ratio(w, l, t), n: w + l + t }
  }

  /** Calls back with each played opponent and 1 win, 0 loss, 0.5 tie. */
  each(team: number, fn: (opp: number, r: number, game: number) => void) {
    for (const i of this.s.byTeam[team]) {
      const c = this.codes[i]
      if (c === -1) continue
      const isHome = this.s.home[i] === team
      fn(isHome ? this.s.away[i] : this.s.home[i], c === 2 ? 0.5 : (c === 0) === isHome ? 1 : 0, i)
    }
  }

  strength(team: number, beatenOnly: boolean): number {
    let w = 0, l = 0, t = 0
    this.each(team, (opp, r) => { if (!beatenOnly || r === 1) { w += this.w[opp]; l += this.l[opp]; t += this.t[opp] } })
    return ratio(w, l, t)
  }

  commonOpponents(teams: number[]): Set<number> {
    const sets = teams.map((team) => {
      const mine = new Set<number>()
      this.each(team, (opp) => mine.add(opp))
      return mine
    })
    return new Set([...sets[0]].filter((o) => sets.every((x) => x.has(o))))
  }

  netPoints(team: number, ok: (opp: number) => boolean): number {
    let net = 0
    this.each(team, (opp, _r, i) => {
      const g = this.s.games[i]
      if (ok(opp) && g.homeScore !== null && g.awayScore !== null) {
        net += (g.homeScore - g.awayScore) * (this.s.home[i] === team ? 1 : -1)
      }
    })
    return net
  }

  private totals() {
    if (!this.points) {
      const scored = Array<number>(N).fill(0), allowed = Array<number>(N).fill(0)
      this.s.games.forEach((g, i) => {
        if (g.homeScore === null || g.awayScore === null) return
        const h = this.s.home[i], a = this.s.away[i]
        scored[h] += g.homeScore; allowed[h] += g.awayScore
        scored[a] += g.awayScore; allowed[a] += g.homeScore
      })
      this.points = { scored, allowed, net: scored.map((x, i) => x - allowed[i]) }
    }
    return this.points
  }

  /** Rank in points scored plus rank in points allowed, negated so that higher is better. */
  pointsRank(team: number, conf: Conference | null): number {
    const { scored, allowed } = this.totals()
    let rank = 2
    for (let i = 0; i < N; i++) {
      if (conf && CONF[i] !== conf) continue
      if (scored[i] > scored[team]) rank++
      if (allowed[i] < allowed[team]) rank++
    }
    return -rank
  }
}

function ratio(w: number, l: number, t: number): number {
  const n = w + l + t
  return n === 0 ? 0 : (w + t / 2) / n
}

const DIVISION_STEPS: Step[] = [
  'head-to-head', 'division record', 'common games', 'conference record', 'strength of victory',
  'strength of schedule', 'points ranking in conference', 'points ranking in league',
  'net points in common games', 'net points',
]
const WILD_CARD_STEPS: Step[] = [
  'head-to-head', 'conference record', 'common games', 'strength of victory', 'strength of schedule',
  'points ranking in conference', 'points ranking in league', 'net points in conference games', 'net points',
]

/** For clubs in different conferences, which only the draft order ever has to separate. */
const INTERCONFERENCE_STEPS: Step[] = [
  'head-to-head', 'common games', 'strength of victory', 'points ranking in league', 'net points',
]
const STEPS = { division: DIVISION_STEPS, 'wild card': WILD_CARD_STEPS, interconference: INTERCONFERENCE_STEPS }

const same = (a: number, b: number) => Math.abs(a - b) < 1e-9

/** Teams still alive after one step. Returns the input when the step doesn't separate them. */
function applyStep(tb: Table, teams: number[], step: Step, division: boolean): number[] {
  let value: (t: number) => number
  switch (step) {
    case 'head-to-head': {
      if (division || teams.length === 2) {
        const rec = teams.map((t) => tb.against(t, (o) => o !== t && teams.includes(o)))
        if (rec.some((r) => r.n === 0)) return teams
        value = (t) => rec[teams.indexOf(t)].pct
        break
      }
      // Three or more wild-card clubs: only a sweep counts.
      const sweep = (t: number, r: number) => teams.every((o) => {
        if (o === t) return true
        const rec = tb.against(t, (x) => x === o)
        return rec.n > 0 && rec.pct === r
      })
      const winner = teams.find((t) => sweep(t, 1))
      if (winner !== undefined) return [winner]
      const loser = teams.find((t) => sweep(t, 0))
      return loser === undefined ? teams : teams.filter((t) => t !== loser)
    }
    case 'division record': value = (t) => tb.against(t, (o) => DIV[o] === DIV[t]).pct; break
    case 'conference record': value = (t) => tb.against(t, (o) => CONF[o] === CONF[t]).pct; break
    case 'common games': {
      const common = tb.commonOpponents(teams)
      const rec = teams.map((t) => tb.against(t, (o) => common.has(o)))
      if (rec.some((r) => r.n < (division ? 1 : 4))) return teams
      value = (t) => rec[teams.indexOf(t)].pct
      break
    }
    case 'strength of victory': value = (t) => tb.strength(t, true); break
    case 'strength of schedule': value = (t) => tb.strength(t, false); break
    case 'points ranking in conference': value = (t) => tb.pointsRank(t, CONF[t]); break
    case 'points ranking in league': value = (t) => tb.pointsRank(t, null); break
    case 'net points in common games': {
      const common = tb.commonOpponents(teams)
      value = (t) => tb.netPoints(t, (o) => common.has(o))
      break
    }
    case 'net points in conference games': value = (t) => tb.netPoints(t, (o) => CONF[o] === CONF[t]); break
    case 'net points': value = (t) => tb.netPoints(t, () => true); break
    default: return teams
  }
  const values = teams.map(value)
  const best = Math.max(...values)
  return teams.filter((_, i) => same(values[i], best))
}

/** Breaks a tie to one club. Each time clubs drop out, the rest restart from step one. */
export function breakTie(tb: Table, tied: number[], kind: keyof typeof STEPS): { winner: number; step: Step } {
  const steps = STEPS[kind]
  const division = kind === 'division'
  let alive = tied
  let last: Step = 'unresolved'
  restart: while (alive.length > 1) {
    for (const step of steps) {
      const next = applyStep(tb, alive, step, division)
      if (next.length < alive.length) { alive = next; last = step; continue restart }
    }
    return { winner: [...alive].sort((a, b) => (ABBR[a] < ABBR[b] ? -1 : 1))[0], step: 'unresolved' }
  }
  return { winner: alive[0], step: last }
}

function seedConference(tb: Table, conf: Conference, spots: number, notes: TieNote[] | null): { order: number[]; divRank: Uint8Array } {
  const divRank = new Uint8Array(N)
  const { divs } = DIVISIONS.find((d) => d.conf === conf)!

  const takeBest = (pool: number[], division: boolean, kind: TieNote['kind']): number => {
    let best = -1
    for (const t of pool) if (tb.pct[t] > best) best = tb.pct[t]
    const tied = pool.filter((t) => same(tb.pct[t], best))
    if (tied.length === 1) return tied[0]
    const { winner, step } = breakTie(tb, tied, division ? 'division' : 'wild card')
    notes?.push({
      kind, step, winner: ABBR[winner], over: tied.filter((t) => t !== winner).map((t) => ABBR[t]),
      provisional: tb.missingScores && POINT_STEPS.has(step),
    })
    return winner
  }

  const ranked = divs.map((teams) => {
    const left = [...teams], out: number[] = []
    while (left.length) {
      const t = takeBest(left, true, 'division')
      left.splice(left.indexOf(t), 1)
      out.push(t)
      divRank[t] = out.length
    }
    return out
  })

  const order: number[] = []
  const winners = ranked.map((r) => r[0])
  while (winners.length) {
    const t = takeBest(winners, false, 'division winners')
    winners.splice(winners.indexOf(t), 1)
    order.push(t)
  }
  // Wild cards: only the best club left in each division is ever compared across divisions.
  const queues = ranked.map((r) => r.slice(1))
  while (order.length < (notes ? 16 : spots)) {
    const t = takeBest(queues.flatMap((q) => q.slice(0, 1)), false, 'wild card')
    queues.find((q) => q[0] === t)!.shift()
    order.push(t)
  }
  return { order, divRank }
}

/** Full standings for both conferences, with the reason for each tie that was broken. */
export function seed(s: Schedule, codes: Int8Array = s.final, spots = 7): Record<Conference, ConferenceSeeds> {
  const tb = new Table(s, codes)
  const one = (conf: Conference): ConferenceSeeds => {
    const notes: TieNote[] = []
    const { order, divRank } = seedConference(tb, conf, spots, notes)
    return {
      notes,
      rows: order.map((t, i) => ({
        team: ABBR[t], w: tb.w[t], l: tb.l[t], t: tb.t[t], divRank: divRank[t], rank: i + 1, seed: i < spots ? i + 1 : null,
      })),
    }
  }
  return { AFC: one('AFC'), NFC: one('NFC') }
}

/** Just the seven seeds per conference, for simulations. */
export function seedFast(s: Schedule, codes: Int8Array): Record<Conference, string[]> {
  const tb = new Table(s, codes)
  return {
    AFC: seedConference(tb, 'AFC', 7, null).order.map((t) => ABBR[t]),
    NFC: seedConference(tb, 'NFC', 7, null).order.map((t) => ABBR[t]),
  }
}

export function record(r: { w: number; l: number; t: number }): string {
  return r.t ? `${r.w}-${r.l}-${r.t}` : `${r.w}-${r.l}`
}
