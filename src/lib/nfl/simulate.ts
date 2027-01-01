import { TEAM_LIST } from '../teams.ts'
import { buildBracket, type Decide } from './bracket.ts'
import { seedFast, type Schedule } from './seeding.ts'
import type { SeasonData } from './types.ts'

/** Typical spread of NFL results around the point spread, in points. */
const SD = 13.2

/** Chance that a team favored by `points` wins. */
export function winChance(points: number): number {
  // Logistic fit to the normal curve; within 1 percentage point everywhere.
  return 1 / (1 + Math.exp((-1.702 * points) / SD))
}

type Model = Pick<SeasonData, 'ratings' | 'homeEdge'>

export function homeChance(model: Model, home: string, away: string, neutral = false): number {
  return winChance(model.ratings[home] - model.ratings[away] + (neutral ? 0 : model.homeEdge))
}

/** Home win chance for each regular-season game: the point spread if there is one, else our ratings. */
export function gameChances(s: Schedule, model: Model): Float64Array {
  return Float64Array.from(s.games, (g) => (g.spread !== null ? winChance(g.spread) : homeChance(model, g.home, g.away)))
}

/** Small seeded generator, so that the same picks always give the same odds. */
export function random(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface Odds {
  berth: number
  division: number
  top: number
  conference: number
  /** Wins the conference and reaches the Super Bowl */
  superBowl: number
  title: number
}

export interface SimRun {
  codes: Int8Array
  seeds: ReturnType<typeof seedFast>
}

/** Plays out everything undecided `runs` times. Ties are left out of the random results. */
export function simulate(
  s: Schedule, codes: Int8Array, model: Model, decided: Decide, runs: number, seedNumber = 1,
  onRun?: (run: SimRun) => void,
): Record<string, Odds> {
  const rand = random(seedNumber)
  const chance = gameChances(s, model)
  const open = [...codes.keys()].filter((i) => codes[i] === -1)
  const odds: Record<string, Odds> = Object.fromEntries(
    TEAM_LIST.map((t) => [t.abbr, { berth: 0, division: 0, top: 0, conference: 0, superBowl: 0, title: 0 }]),
  )
  const fixedSeeds = open.length === 0 ? seedFast(s, codes) : null
  const trial = codes.slice()
  const decide: Decide = (round, home, away) =>
    decided(round, home, away) ?? (rand() < homeChance(model, home, away, round === 'SB') ? home : away)

  for (let n = 0; n < runs; n++) {
    for (const i of open) trial[i] = rand() < chance[i] ? 0 : 1
    const seeds = fixedSeeds ?? seedFast(s, trial)
    const b = buildBracket(seeds, decide)
    for (const conf of ['AFC', 'NFC'] as const) {
      seeds[conf].forEach((t, i) => {
        odds[t].berth++
        if (i < 4) odds[t].division++
        if (i === 0) odds[t].top++
      })
      const final = b.CON[conf]!
      odds[final.home].conference++
      odds[final.away].conference++
      odds[final.winner!].superBowl++
    }
    odds[b.champion!].title++
    onRun?.({ codes: trial, seeds })
  }
  for (const o of Object.values(odds)) for (const k of Object.keys(o) as (keyof Odds)[]) o[k] /= runs
  return odds
}
