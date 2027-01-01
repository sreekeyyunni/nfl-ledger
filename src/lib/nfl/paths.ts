/**
 * What each team needs over the rest of the regular season, as the fewest results that settle it.
 *
 * A path is the team's own wins plus losses by rivals. It is kept only if the team reaches the goal
 * in every finish we have that fits it, and then in hundreds more drawn to break it. With 16 games
 * or fewer left we go through every possible finish, so the answer is exact. Ties in games still to
 * be played are left out.
 */
import { TEAM_LIST, type Conference } from '../teams.ts'
import { GOALS, type Goal, type TeamOutlook } from './clinching.ts'
import { seedFast, type Schedule } from './seeding.ts'
import { random } from './simulate.ts'

/** Which of a team's remaining games: its next one, its last one, at least one of them, or both. */
export type Which = 'next' | 'last' | 'any' | 'both'

export interface Path {
  /** The games the team has to win itself; null when it needs none */
  wins: Which | null
  /** Rivals that have to lose */
  losses: { team: string; which: Which }[]
  /** In some finishes that fit this path, a tiebreaker is what gets the team through */
  tiebreak: boolean
}

export interface GoalPaths {
  paths: Path[]
  /** True when the team can also get there in ways these paths don't cover */
  more: boolean
}

export type TeamPaths = Partial<Record<Goal, GoalPaths>>

const ABBR = TEAM_LIST.map((t) => t.abbr)
const MAX_LOSSES = 3
const KEEP = 8
const EXACT_BELOW = 16

/** From the least to the most demanding */
const EASE: (Which | null)[] = [null, 'any', 'next', 'last', 'both']
const implies = (strong: Which | null, weak: Which | null) =>
  strong === weak || weak === null || strong === 'both' || (weak === 'any' && strong !== null)

/** Whether every finish that fits `tight` also fits `loose` */
const covers = (loose: Omit<Path, 'tiebreak'>, tight: Omit<Path, 'tiebreak'>) =>
  implies(tight.wins, loose.wins) &&
  loose.losses.every((a) => tight.losses.some((b) => b.team === a.team && implies(b.which, a.which)))

export function findPaths(s: Schedule, outlooks: Record<string, TeamOutlook>, samples = 50000): Record<string, TeamPaths> {
  const open = [...s.final.keys()].filter((i) => s.final[i] === -1)
  const result: Record<string, TeamPaths> = Object.fromEntries(ABBR.map((t) => [t, {}]))
  if (open.length === 0) return result

  const rand = random(23)
  const exact = open.length <= EXACT_BELOW
  const left: Record<string, number[]> = Object.fromEntries(ABBR.map((t) => [
    t, open.filter((i) => s.games[i].home === t || s.games[i].away === t),
  ]))
  const won = (codes: Int8Array, i: number, team: string) => (codes[i] === 0) === (s.games[i].home === team)
  const set = (codes: Int8Array, i: number, team: string, win: boolean) => { codes[i] = (s.games[i].home === team) === win ? 0 : 1 }

  /** Did `team` get this result (win or loss) in these of its games? */
  const fits = (codes: Int8Array, team: string, which: Which | null, win: boolean): boolean => {
    const hit = left[team].map((i) => won(codes, i, team) === win)
    switch (which) {
      case null: return true
      case 'any': return hit.some(Boolean)
      case 'both': return hit.every(Boolean)
      case 'next': return hit[0]
      case 'last': return hit[hit.length - 1]
    }
  }
  const force = (codes: Int8Array, team: string, which: Which | null, win: boolean) => {
    const g = left[team]
    if (which === null || fits(codes, team, which, win)) return
    if (which === 'both') g.forEach((i) => set(codes, i, team, win))
    else set(codes, which === 'next' ? g[0] : which === 'last' ? g[g.length - 1] : g[(rand() * g.length) | 0], team, win)
  }
  const matches = (codes: Int8Array, team: string, p: Omit<Path, 'tiebreak'>) =>
    fits(codes, team, p.wins, true) && p.losses.every((x) => fits(codes, x.team, x.which, false))

  interface Row { codes: Int8Array; AFC: string[]; NFC: string[] }
  const rows: Row[] = []
  const add = (codes: Int8Array): Row => {
    const row = { codes, ...seedFast(s, codes) }
    rows.push(row)
    return row
  }
  const reached = (r: Row, team: string, conf: Conference, goal: Goal) => {
    const at = r[conf].indexOf(team)
    return goal === 'berth' ? at >= 0 : goal === 'division' ? at >= 0 && at < 4 : at === 0
  }

  if (exact) {
    for (let n = 0; n < 2 ** open.length; n++) {
      const codes = s.final.slice()
      open.forEach((i, b) => { codes[i] = (n >> b) & 1 })
      add(codes)
    }
  } else {
    const lean = [0.1, 0.5, 0.5, 0.9]
    for (let n = 0; n < samples; n++) {
      const codes = s.final.slice()
      for (const i of open) codes[i] = rand() < lean[(rand() * 4) | 0] ? 0 : 1
      const focus = ABBR[n % 32], run = (n >> 5) % 3
      if (run < 2) for (const i of left[focus]) set(codes, i, focus, run === 0)
      add(codes)
    }
  }

  /** Would the team have missed the goal without winning a tiebreaker? */
  const byTiebreak = (r: Row, team: string, conf: Conference, goal: Goal): boolean => {
    const points = (t: string) => s.byTeam[ABBR.indexOf(t)].reduce((a, i) => a + (r.codes[i] === 2 ? 1 : won(r.codes, i, t) ? 2 : 0), 0)
    const mine = points(team), div = TEAM_LIST.find((t) => t.abbr === team)!.div
    const field = r[conf]
    return TEAM_LIST.some((t) => {
      if (t.conf !== conf || t.abbr === team || points(t.abbr) !== mine) return false
      const mate = t.div === div, at = field.indexOf(t.abbr)
      if (goal === 'division') return mate
      if (goal === 'top') return mate || (at > 0 && at < 4)
      return at < 0 && (mate || field.indexOf(team) >= 4)
    })
  }

  for (const { abbr: team, conf } of TEAM_LIST) {
    const o = outlooks[team]
    const rivals = TEAM_LIST.filter((t) => t.conf === conf && t.abbr !== team && !outlooks[t.abbr].out.includes('berth') && left[t.abbr].length)
    const kinds = (t: string): Which[] => (left[t].length > 1 ? ['any', 'next', 'last', 'both'] : ['any'])

    for (const goal of GOALS) {
      if (o.clinched.includes(goal) || o.out.includes(goal)) continue
      let kept: Omit<Path, 'tiebreak'>[] = []
      for (let attempt = 0; attempt < 15; attempt++) {
        const words = Math.ceil(rows.length / 32)
        const bitset = (test: (r: Row) => boolean) => {
          const bits = new Uint32Array(words)
          rows.forEach((r, j) => { if (test(r)) bits[j >> 5] |= 1 << (j & 31) })
          return bits
        }
        const made = bitset((r) => reached(r, team, conf, goal))
        const atoms = rivals.flatMap((t) => kinds(t.abbr).map((which) => ({
          team: t.abbr, which, bits: bitset((r) => fits(r.codes, t.abbr, which, false)),
        })))
        const found: Omit<Path, 'tiebreak'>[] = []
        for (let size = 0; size <= MAX_LOSSES; size++) {
          for (const wins of EASE) {
            if (wins !== null && !kinds(team).includes(wins)) continue
            if (wins !== null && !left[team].length) continue
            const own = bitset((r) => fits(r.codes, team, wins, true))
            const walk = (from: number, chosen: typeof atoms, bits: Uint32Array) => {
              if (chosen.length === size) {
                let some = false
                for (let w = 0; w < words; w++) {
                  if (bits[w] & ~made[w]) return
                  if (bits[w]) some = true
                }
                const path = { wins, losses: chosen.map((a) => ({ team: a.team, which: a.which })) }
                if (some && !found.some((f) => covers(f, path))) found.push(path)
                return
              }
              for (let i = from; i < atoms.length; i++) {
                if (chosen.some((a) => a.team === atoms[i].team)) continue
                const next = new Uint32Array(words)
                for (let w = 0; w < words; w++) next[w] = bits[w] & atoms[i].bits[w]
                walk(i + 1, [...chosen, atoms[i]], next)
              }
            }
            walk(0, [], own)
          }
        }
        const minimal = found.filter((p) => !found.some((f) => f !== p && covers(f, p)))
        // Fewest outside results first, then the least the team has to do itself. When two of the teams
        // play each other, paths that read differently can be the same results: keep the first.
        minimal.sort((a, b) => a.losses.length - b.losses.length || EASE.indexOf(a.wins) - EASE.indexOf(b.wins))
        kept = []
        for (const p of minimal) {
          if (kept.length === KEEP) break
          const same = rows.filter((r) => matches(r.codes, team, p))
          if (!kept.some((k) => same.every((r) => matches(r.codes, team, k)))) kept.push(p)
        }
        if (exact) break
        let broke = false
        for (const p of kept) {
          for (let n = 0; n < 400; n++) {
            const codes = s.final.slice()
            for (const i of open) codes[i] = rand() < 0.5 ? 0 : 1
            // Half the time, the worst case: everyone else keeps winning and the team doesn't.
            if (n % 2) {
              for (const r of rivals) for (const i of left[r.abbr]) if (rand() < 0.8) set(codes, i, r.abbr, true)
              for (const i of left[team]) set(codes, i, team, false)
            }
            for (const x of p.losses) force(codes, x.team, x.which, false)
            force(codes, team, p.wins, true)
            if (!matches(codes, team, p)) continue
            const { AFC, NFC } = seedFast(s, codes)
            if (!reached({ codes, AFC, NFC }, team, conf, goal)) { add(codes); broke = true }
          }
        }
        if (!broke) break
        kept = []
      }
      const paths = kept.map((p) => ({ ...p, tiebreak: rows.some((r) => matches(r.codes, team, p) && byTiebreak(r, team, conf, goal)) }))
      result[team][goal] = {
        paths,
        more: rows.some((r) => reached(r, team, conf, goal) && !kept.some((p) => matches(r.codes, team, p))),
      }
    }
  }
  return result
}
