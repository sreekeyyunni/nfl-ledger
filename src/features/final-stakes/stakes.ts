/**
 * What each game in the last week of the regular season decides.
 *
 * We play out every unplayed game many times, using the site's win chances and seeding rules. In each
 * finish we then flip one last-week game at a time and look at what changes: who gets in, who wins a
 * division, who gets a No. 1 seed.
 */
import { Schedule, seedFast } from '../../lib/nfl/seeding.ts'
import { gameChances, random } from '../../lib/nfl/simulate.ts'
import type { Game, SeasonData } from '../../lib/nfl/types.ts'
import { TEAM_LIST } from '../../lib/teams.ts'

export type Goal = 'berth' | 'division' | 'top'
export const GOALS: readonly Goal[] = ['berth', 'division', 'top']

export interface Swing { team: string; goal: Goal; win: number; loss: number }

export interface GameStakes {
  game: Game
  /** Share of finishes where this result alone changes who reaches the goal */
  decides: Record<Goal, number>
  /** Share of finishes where it changes anything about the seeds, including their order */
  matters: number
  /** What the two teams playing stand to gain */
  own: Swing[]
}

export interface Rooting { game: Game; pick: string; over: string; gain: number }

export interface Stakes {
  updatedAt: string
  runs: number
  week: number
  /** Games still to play before the last week starts */
  before: number
  /** Most decisive first */
  games: GameStakes[]
  done: Game[]
  chances: Record<string, Record<Goal, number>>
  /** The first goal the last week can still swing for a team, and the results that help most */
  rooting: Record<string, { goal: Goal; chance: number; games: Rooting[] }>
}

/** public/data/final-stakes.json */
export interface StakesFile extends Stakes {
  /** How much each unplayed game in the next week and the last one decides, by game id */
  weights: Record<string, number>
}

const TEAMS = TEAM_LIST.map((t) => t.abbr)
const CONF = Object.fromEntries(TEAM_LIST.map((t) => [t.abbr, t.conf]))
const ratio = (a: number, b: number) => (b ? a / b : 0)
export const undecided = (p: number) => p > 0 && p < 1

type Seeds = ReturnType<typeof seedFast>
const reached = (f: Seeds): Record<Goal, string[]> => ({
  berth: [...f.AFC, ...f.NFC],
  division: [...f.AFC.slice(0, 4), ...f.NFC.slice(0, 4)],
  top: [f.AFC[0], f.NFC[0]],
})
const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((t) => b.includes(t))

/** `week` is the last one unless you ask for another. */
export function analyze(season: SeasonData, runs = 20000, week?: number): Stakes {
  const s = new Schedule(season.games)
  week ??= Math.max(...s.games.map((g) => g.week))
  const chance = gameChances(s, season)
  const open = [...s.final.keys()].filter((i) => s.final[i] === -1)
  const last = open.filter((i) => s.games[i].week === week)
  const rand = random(18)
  const flipEvery = 4

  const total: Record<string, Record<Goal, number>> = Object.fromEntries(TEAMS.map((t) => [t, { berth: 0, division: 0, top: 0 }]))
  const homeWins = last.map(() => 0)
  /** given[game][team][goal] = [times reached when the home team won, when the away team won] */
  const given = last.map(() => Object.fromEntries(TEAMS.map((t) => [t, { berth: [0, 0], division: [0, 0], top: [0, 0] }])) as Record<string, Record<Goal, [number, number]>>)
  const decides = last.map(() => ({ berth: 0, division: 0, top: 0 }))
  const matters = last.map(() => 0)
  let flips = 0

  const codes = s.final.slice()
  for (let n = 0; n < runs; n++) {
    for (const i of open) codes[i] = rand() < chance[i] ? 0 : 1
    const seeds = seedFast(s, codes)
    const got = reached(seeds)
    last.forEach((i, k) => { if (codes[i] === 0) homeWins[k]++ })
    for (const goal of GOALS) {
      for (const t of got[goal]) {
        total[t][goal]++
        last.forEach((i, k) => { given[k][t][goal][codes[i]]++ })
      }
    }
    if (n % flipEvery) continue
    flips++
    last.forEach((i, k) => {
      codes[i] = codes[i] === 0 ? 1 : 0
      const other = seedFast(s, codes)
      const now = reached(other)
      for (const goal of GOALS) if (!sameSet(got[goal], now[goal])) decides[k][goal]++
      if (got.berth.some((t, j) => now.berth[j] !== t)) matters[k]++
      codes[i] = codes[i] === 0 ? 1 : 0
    })
  }

  const chances = Object.fromEntries(TEAMS.map((t) => [t, Object.fromEntries(GOALS.map((g) => [g, total[t][g] / runs])) as Record<Goal, number>]))
  const split = (k: number, t: string, goal: Goal) => {
    const [h, a] = given[k][t][goal]
    return { home: ratio(h, homeWins[k]), away: ratio(a, runs - homeWins[k]) }
  }

  const games = last.map((i, k): GameStakes => {
    const game = s.games[i]
    const own = [game.away, game.home].flatMap((team) => GOALS.flatMap((goal): Swing[] => {
      if (!undecided(chances[team][goal])) return []
      const c = split(k, team, goal)
      const [win, loss] = team === game.home ? [c.home, c.away] : [c.away, c.home]
      return win - loss >= 0.03 ? [{ team, goal, win, loss }] : []
    }))
    return {
      game, own, matters: ratio(matters[k], flips),
      decides: { berth: ratio(decides[k].berth, flips), division: ratio(decides[k].division, flips), top: ratio(decides[k].top, flips) },
    }
  }).sort((a, b) => weight(b) - weight(a) || (a.game.id < b.game.id ? -1 : 1))

  const rooting: Stakes['rooting'] = {}
  for (const t of TEAMS) {
    for (const goal of GOALS) {
      if (!undecided(chances[t][goal])) continue
      const list = last.flatMap((i, k): Rooting[] => {
        const game = s.games[i], c = split(k, t, goal), gain = Math.abs(c.home - c.away)
        // Small gaps are noise, and so is nearly any gap in a game without a team from this conference
        if (gain < 0.04 || (CONF[game.home] !== CONF[t] && CONF[game.away] !== CONF[t])) return []
        const home = c.home > c.away
        return [{ game, gain, pick: home ? game.home : game.away, over: home ? game.away : game.home }]
      })
      if (!list.length) continue
      const own = (r: Rooting) => (r.pick === t ? 1 : 0)
      rooting[t] = { goal, chance: chances[t][goal], games: list.sort((a, b) => own(b) - own(a) || b.gain - a.gain).slice(0, 5) }
      break
    }
  }

  return {
    updatedAt: season.updatedAt, runs, week, games, chances, rooting,
    before: open.length - last.length,
    done: s.games.filter((g) => g.week === week && g.homeScore !== null),
  }
}

/** How much each unplayed game in the next week decides, by game id, on the same scale as the last week's. */
export function rankNext(season: SeasonData, last: Stakes, runs = 20000): Record<string, number> {
  const open = season.games.filter((g) => g.type === 'REG' && g.homeScore === null).map((g) => g.week)
  const week = Math.min(...open)
  const next = open.length && week !== last.week ? analyze(season, runs, week).games : []
  return Object.fromEntries([...next, ...last.games].map((g) => [g.game.id, weight(g)]))
}

/** A playoff spot matters most, then a division, then a bye, then seeding order. */
export function weight(g: GameStakes): number {
  return g.decides.berth * 4 + g.decides.division * 2 + g.decides.top * 2 + g.matters
}
