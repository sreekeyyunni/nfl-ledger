/**
 * The race for a top 5 pick, and our match of those teams with the top 5 prospects.
 *
 * It reads the same simulated finishes as the playoff odds: same seed, same number of runs.
 */
import { draftOrder, type Slot } from '../../lib/nfl/draftOrder.ts'
import { Schedule, seedFast } from '../../lib/nfl/seeding.ts'
import { simulate } from '../../lib/nfl/simulate.ts'
import type { Game, SeasonData } from '../../lib/nfl/types.ts'
import { TEAM_LIST } from '../../lib/teams.ts'

export type Status = 'declared' | 'expected' | 'undecided'

export interface Player {
  name: string
  pos: string
  school: string
  /** Rank on each of `boards`, in the same order; null when it's outside that board's published list */
  ranks: (number | null)[]
  status: Status
}
export interface Prospect extends Player { id: string; note: string }
export interface Link { name: string; url: string }

/** scripts/draft/board.json, kept by hand. Prospects are in our order: by median rank. */
export interface Board {
  asOf: string
  boards: Link[]
  prospects: Prospect[]
  next: Player[]
  needSources: Link[]
  /** What each team needs most, biggest first */
  needs: Record<string, string[]>
}

export type Fit = 'top need' | 'need' | 'best left'
export interface Match { owner: string; id: string; fit: Fit }

export interface Pick extends Slot { owner: string }

export interface RaceGame { id: string; week: number; kickoff: string; opponent: string; home: boolean; win: number; loss: number }

export interface Racer extends Pick {
  /** Where the pick would land if the season ended today */
  pick: number
  top5: number
  first: number
  games: RaceGame[]
}

/** public/data/draft.json */
export interface DraftData {
  updatedAt: string
  runs: number
  /** Regular-season games still to play */
  left: number
  order: Pick[]
  race: Racer[]
  /** The Jets own three first-round picks: their chance of at least one, and at least two, in the top 5 */
  jets: { one: number; two: number }
  matches: Match[]
  /** How often our matching sends each prospect to each team */
  landing: Record<string, { team: string; share: number }[]>
  board: Board
}

export const TOP = 5

/** First-round picks that have changed hands, by the team that earned them. */
const TRADED: Record<string, string> = { IND: 'NYJ', LA: 'CLE', JAX: 'PHI', CHI: 'TEN' }

/**
 * Who makes each pick. Dallas owns its own first-rounder and Green Bay's, and the Jets get the earlier
 * of the two. A playoff team's pick is always later, so a pick missing from `order` is the later one.
 */
export function owners(order: readonly { team: string }[]): string[] {
  const better = order.find((x) => x.team === 'DAL' || x.team === 'GB')?.team
  return order.map(({ team }) => (team === 'DAL' || team === 'GB' ? (team === better ? 'NYJ' : 'DAL') : TRADED[team] ?? team))
}

/**
 * Each team in turn goes down its list of needs and takes the first one a prospect left can fill. If
 * none can, it takes the highest-ranked prospect left. A team picking twice doesn't fill a need twice.
 */
export function match(teams: readonly string[], board: { needs: Board['needs']; prospects: Board['prospects'] }): Match[] {
  const left = [...board.prospects]
  const filled = new Set<string>()
  return teams.slice(0, left.length).map((owner) => {
    const needs = board.needs[owner] ?? []
    const need = needs.find((n) => !filled.has(owner + n) && left.some((p) => p.pos === n))
    const got = left.splice(need ? left.findIndex((p) => p.pos === need) : 0, 1)[0]
    filled.add(owner + got.pos)
    return { owner, id: got.id, fit: !need ? 'best left' : need === needs[0] ? 'top need' : 'need' }
  })
}

export function buildRace(season: SeasonData, board: Board, runs = 40000): DraftData {
  const s = new Schedule(season.games)
  const open = [...s.final.keys()].filter((i) => s.final[i] === -1)
  const today = draftOrder(s, s.final, seedFast(s, s.final))
  const todayOwners = owners(today)

  const count = Object.fromEntries(TEAM_LIST.map((t) => [t.abbr, { top5: 0, first: 0 }]))
  /** For each open game: [home wins, away wins], and how often each team was in the top 5 in each */
  const split = open.map(() => ({ n: [0, 0], top5: {} as Record<string, [number, number]> }))
  const jets = [0, 0]
  const landed = Object.fromEntries(board.prospects.map((p) => [p.id, {} as Record<string, number>]))

  simulate(s, s.final, season, () => null, runs, 2026, ({ codes, seeds }) => {
    const order = draftOrder(s, codes, seeds)
    const by = owners(order).slice(0, TOP)
    count[order[0].team].first++
    open.forEach((i, k) => split[k].n[codes[i]]++)
    for (const { team } of order.slice(0, TOP)) {
      count[team].top5++
      open.forEach((i, k) => { (split[k].top5[team] ??= [0, 0])[codes[i]]++ })
    }
    const theirs = by.filter((t) => t === 'NYJ').length
    if (theirs > 0) jets[0]++
    if (theirs > 1) jets[1]++
    for (const m of match(by, board)) landed[m.id][m.owner] = (landed[m.id][m.owner] ?? 0) + 1
  })

  // A share of simulated finishes is never proof, so nothing reads 0 or 1 while games are left
  const share = (n: number, of: number) => (open.length ? Math.min(0.999, Math.max(0.001, n / of)) : n / of)
  const game = (g: Game, k: number, team: string): RaceGame => {
    const home = g.home === team
    const chance = (side: 0 | 1) => share(split[k].top5[team]?.[side] ?? 0, split[k].n[side])
    return {
      id: g.id, week: g.week, kickoff: g.kickoff, opponent: home ? g.away : g.home, home,
      win: chance(home ? 0 : 1), loss: chance(home ? 1 : 0),
    }
  }

  const race = today.flatMap((slot, n): Racer[] => (count[slot.team].top5 / runs < 0.005 ? [] : [{
    ...slot, owner: todayOwners[n], pick: n + 1,
    top5: share(count[slot.team].top5, runs), first: count[slot.team].first ? share(count[slot.team].first, runs) : 0,
    games: open.flatMap((i, k) => {
      const g = s.games[i]
      return g.home === slot.team || g.away === slot.team ? [game(g, k, slot.team)] : []
    }),
  }])).sort((a, b) => b.top5 - a.top5 || a.pick - b.pick)

  return {
    updatedAt: season.updatedAt, runs, left: open.length, race, board,
    order: today.slice(0, 10).map((x, n) => ({ ...x, owner: todayOwners[n] })),
    jets: { one: share(jets[0], runs), two: share(jets[1], runs) },
    matches: match(todayOwners.slice(0, TOP), board),
    landing: Object.fromEntries(Object.entries(landed).map(([id, by]) => [id, Object.entries(by)
      .map(([team, n]) => ({ team, share: Math.min(share(1, 1), n / runs) })).filter((x) => x.share >= 0.05)
      .sort((a, b) => b.share - a.share).slice(0, 3)])),
  }
}
