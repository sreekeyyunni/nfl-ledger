/**
 * Finds what clinches or eliminates each team this week.
 *
 * It seeds tens of thousands of possible finishes, ties included, then looks for the shortest sets
 * of this week's results that leave no finish where the team misses the goal. Each set is then
 * attacked with more finishes aimed at breaking it. This is a search, not a proof: a one-in-a-
 * million finish could slip through, which is why the page links the league's own list too.
 */
import { TEAM_LIST } from '../teams.ts'
import { seedFast, type Schedule } from './seeding.ts'
import { random } from './simulate.ts'

export type Goal = 'berth' | 'division' | 'top'
export const GOALS: readonly Goal[] = ['berth', 'division', 'top']

/** One result this week: `team` wins, or `team` loses; with `tie`, a tie also counts. */
export interface Condition { game: string; team: string; result: 'wins' | 'loses'; tie: boolean }

export interface TeamOutlook {
  clinched: Goal[]
  /** Goals that can't be reached any more */
  out: Goal[]
  /** Each entry is a set of results that together clinch the goal this week */
  clinch: Partial<Record<Goal, Condition[][]>>
  /** Sets of results that end the team's playoff hopes this week */
  eliminated: Condition[][]
}

interface Atom { game: number; mask: number; cond: () => Condition }

const MAX_TERMS = 3
const CONF = Object.fromEntries(TEAM_LIST.map((t) => [t.abbr, t.conf]))

export function findOutlooks(s: Schedule, week: number, samples = 60000): Record<string, TeamOutlook> {
  const rand = random(17)
  const open = [...s.final.keys()].filter((i) => s.final[i] === -1)
  const now = open.filter((i) => s.games[i].week === week)
  const teams = TEAM_LIST.map((t) => t.abbr)
  const biases = [0.1, 0.5, 0.5, 0.9]

  /** A random finish. The focus team wins or loses out; `fixed` holds this week's conditions. */
  const draw = (focus: string, wins: boolean, fixed?: Atom[]): Int8Array => {
    const codes = s.final.slice()
    for (const i of open) {
      const g = s.games[i]
      const r = rand()
      if (g.home === focus || g.away === focus) codes[i] = r < 0.08 ? 2 : (g.home === focus) === wins ? 0 : 1
      else codes[i] = r < 0.08 ? 2 : rand() < biases[(rand() * 4) | 0] ? 0 : 1
    }
    for (const a of fixed ?? []) {
      const allowed = [0, 1, 2].filter((c) => a.mask & (1 << c))
      if (!(a.mask & (1 << codes[a.game]))) codes[a.game] = allowed[(rand() * allowed.length) | 0]
    }
    return codes
  }

  const key = (team: string, goal: Goal) => `${team}:${goal}`
  const reached = new Map<string, number>()
  /** This week's results in finishes where the team missed (or reached) the goal */
  const missed = new Map<string, Set<string>>()
  const made = new Map<string, Set<string>>()
  for (const t of teams) for (const g of GOALS) { reached.set(key(t, g), 0); missed.set(key(t, g), new Set()); made.set(key(t, g), new Set()) }

  const got = (codes: Int8Array): Record<Goal, Set<string>> => {
    const { AFC, NFC } = seedFast(s, codes)
    return {
      berth: new Set([...AFC, ...NFC]),
      division: new Set([...AFC.slice(0, 4), ...NFC.slice(0, 4)]),
      top: new Set([AFC[0], NFC[0]]),
    }
  }
  const weekOf = (codes: Int8Array) => now.map((i) => codes[i]).join('')

  for (let n = 0; n < samples; n++) {
    const codes = draw(teams[n % 32], (n >> 5) % 2 === 0)
    const g = got(codes), w = weekOf(codes)
    for (const goal of GOALS) {
      for (const t of teams) {
        const k = key(t, goal)
        if (g[goal].has(t)) { reached.set(k, reached.get(k)! + 1); made.get(k)!.add(w) } else missed.get(k)!.add(w)
      }
    }
  }

  // Mask bits: 1 home win, 2 away win, 4 tie.
  const atomsFor = (team: string): Atom[] => now.flatMap((i) => {
    const g = s.games[i]
    return [0b101, 0b110, 0b001, 0b010].map((mask): Atom => ({
      game: i,
      mask,
      cond: () => {
        const homeWins = (mask & 1) !== 0
        // Name the team the reader cares about: their own, then a rival still in the race.
        const race = (t: string) => CONF[t] === CONF[team] && reached.get(key(t, 'berth'))! > 0 && missed.get(key(t, 'berth'))!.size > 0
        const loser = homeWins ? g.away : g.home
        const who = [g.home, g.away].find((t) => t === team) ?? [g.home, g.away].find(race) ?? loser
        return { game: g.id, team: who, result: (who === g.home) === homeWins ? 'wins' : 'loses', tie: (mask & 4) !== 0 }
      },
    }))
  })

  /** Shortest sets of conditions that no bad finish satisfies. */
  const search = (team: string, bad: Set<string>, stillBad: (codes: Int8Array) => boolean, focusWins: boolean): Condition[][] => {
    const atoms = atomsFor(team)
    for (let attempt = 0; attempt < 12; attempt++) {
      const rows = [...bad]
      const words = Math.ceil(rows.length / 32)
      const bits = atoms.map((a) => {
        const pos = now.indexOf(a.game), set = new Uint32Array(words)
        rows.forEach((r, j) => { if (a.mask & (1 << +r[pos])) set[j >> 5] |= 1 << (j & 31) })
        return set
      })
      const found: Atom[][] = []
      const covered = (c: Atom[]) => found.some((f) => f.every((x) => c.some((y) => y.game === x.game && (y.mask & x.mask) === y.mask)))
      const walk = (start: number, chosen: number[], left: Uint32Array | null, size: number) => {
        for (let i = start; i < atoms.length; i++) {
          if (chosen.some((c) => atoms[c].game === atoms[i].game)) continue
          const next = [...chosen, i]
          const b = bits[i]
          if (next.length === size) {
            let hit = false
            for (let w = 0; w < words; w++) if ((left ? left[w] & b[w] : b[w]) !== 0) { hit = true; break }
            if (!hit) { const c = next.map((x) => atoms[x]); if (!covered(c)) found.push(c) }
          } else {
            const both = new Uint32Array(words)
            for (let w = 0; w < words; w++) both[w] = left ? left[w] & b[w] : b[w]
            walk(i + 1, next, both, size)
          }
        }
      }
      for (let size = 1; size <= MAX_TERMS; size++) walk(0, [], null, size)
      // Drop sets that a looser set of the same size already covers.
      const best = found.filter((c) => !found.some((f) => f !== c && f.every((x) => c.some((y) => y.game === x.game && (y.mask & x.mask) === y.mask))))
      let broke = false
      for (const c of best.slice(0, 40)) {
        for (let n = 0; n < 1500; n++) {
          const codes = draw(team, focusWins, c)
          if (stillBad(codes)) { bad.add(weekOf(codes)); broke = true }
        }
      }
      if (!broke) {
        const own = (c: Atom[]) => (c.some((a) => [s.games[a.game].home, s.games[a.game].away].includes(team)) ? 0 : 1)
        return best
          .map((c) => [...c].sort((a, b) => own([a]) - own([b])))
          .sort((a, b) => a.length - b.length || own(a) - own(b))
          .map((c) => c.map((a) => a.cond()))
      }
    }
    return []
  }

  const out: Record<string, TeamOutlook> = {}
  for (const t of teams) {
    const o: TeamOutlook = { clinched: [], out: [], clinch: {}, eliminated: [] }
    for (const goal of GOALS) {
      const k = key(t, goal)
      if (missed.get(k)!.size === 0) o.clinched.push(goal)
      else if (reached.get(k) === 0) o.out.push(goal)
      else {
        const sets = search(t, missed.get(k)!, (c) => !got(c)[goal].has(t), false)
        if (sets.length) o.clinch[goal] = sets
        if (goal === 'berth') o.eliminated = search(t, made.get(k)!, (c) => got(c)[goal].has(t), true)
      }
    }
    out[t] = o
  }
  return out
}
