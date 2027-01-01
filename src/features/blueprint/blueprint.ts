export type Sign = 'margin' | 'scoring' | 'defense'
export type Result = 'champion' | 'finalist' | 'semifinalist' | 'early'
type Group = 'deep' | 'early' | 'missed'

export interface TeamBuild {
  team: string
  ranks: Record<Sign, number>
  /** Points a game better than the league average; for margin, the whole margin */
  points: Record<Sign, number>
  signs: Sign[]
  /** Percent of the roster in its first four seasons */
  young: number
  qb: string
  qbSeason: number
  like: { season: number; team: string; result: Result }
}

export interface DeepTeam { season: number; team: string; result: Result; qb: string; qbSeason: number }

/** public/data/blueprint.json */
export interface BlueprintData {
  updatedAt: string
  season: number
  first: number
  last: number
  top: number
  counts: Record<Group, number>
  rates: Record<Sign, Record<Group, number>>
  record: { signs: number; teams: number; deep: number }[]
  /** The middle half of deep teams, in points a game */
  middle: Record<Sign, [number, number]>
  /** Average share of the roster in its first four seasons, and a 90% range for deep minus the rest */
  young: Record<Group, number> & { range: [number, number] }
  deep: DeepTeam[]
  teams: TeamBuild[]
}

export const SIGNS: Sign[] = ['margin', 'scoring', 'defense']
export const SIGN_NAME: Record<Sign, string> = { margin: 'Point margin', scoring: 'Points scored', defense: 'Points allowed' }
export const RESULT: Record<Result, string> = {
  champion: 'won the Super Bowl', finalist: 'lost the Super Bowl', semifinalist: 'lost the conference title game',
  early: 'made the playoffs but lost before the conference title game',
}

/** First season of each quarterback column; the last has no upper end. */
const STAGES = [1, 3, 5, 7, 10, 14, 17]

/** Deep teams in columns by how many seasons their quarterback had played. */
export function qbColumns(teams: DeepTeam[]): { label: string; teams: DeepTeam[] }[] {
  return STAGES.map((from, i) => {
    const next = STAGES[i + 1] ?? Infinity
    return {
      label: next === Infinity ? `${from}+` : `${from}–${next - 1}`,
      teams: teams.filter((t) => t.qbSeason >= from && t.qbSeason < next).sort((a, b) => b.season - a.season),
    }
  })
}

export function ordinal(n: number): string {
  const tail = n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'
  return `${n}${tail}`
}

export const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}`
