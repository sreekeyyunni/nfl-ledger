export type Sign = 'margin' | 'scoring' | 'defense'
export type Result = 'champion' | 'finalist' | 'semifinalist'

export interface Trait {
  deep: number
  rest: number
  /** 90% range for deep minus the rest */
  range: [number, number]
  /** The middle half of deep teams */
  middle: [number, number]
}

export interface Deal {
  name: string
  pos: string
  /** Average per year on the current contract, in millions */
  apy: number
  /** What the player ranked the same in pay makes, in millions */
  worth: number
  rank: number
  payRank: number
  games: number
}

export interface TeamBuild {
  team: string
  ranks: Record<Sign, number>
  signs: Sign[]
  cap: Record<string, number>
  rookieCap: number
  rookieSnaps: number
  like: { season: number; team: string; result: Result }
  best: Deal[]
  worst: Deal[]
}

export interface DeepTeam { season: number; team: string; result: Result; qb: number }

/** public/data/blueprint.json */
export interface BlueprintData {
  updatedAt: string
  season: number
  first: number
  last: number
  top: number
  counts: { deep: number; early: number; missed: number }
  traits: Record<string, Trait>
  rates: Record<Sign, { deep: number; early: number; missed: number }>
  record: { signs: number; teams: number; deep: number }[]
  deep: DeepTeam[]
  teams: TeamBuild[]
}

export const SIGNS: Sign[] = ['margin', 'scoring', 'defense']
export const SIGN_NAME: Record<Sign, string> = { margin: 'Point margin', scoring: 'Points scored', defense: 'Points allowed' }

export const GROUPS = ['OL', 'IDL', 'ED', 'QB', 'WR', 'CB', 'LB', 'S', 'TE', 'RB'] as const
export const GROUP_NAME: Record<string, string> = {
  QB: 'Quarterback', RB: 'Running back', WR: 'Wide receiver', TE: 'Tight end', OL: 'Offensive line',
  IDL: 'Defensive tackle', ED: 'Edge rusher', LB: 'Linebacker', CB: 'Cornerback', S: 'Safety',
}
export const RESULT: Record<Result, string> = {
  champion: 'won the Super Bowl', finalist: 'lost the Super Bowl', semifinalist: 'lost the conference title game',
}

/** True when the whole range sits on one side of zero, so chance alone is an unlikely explanation. */
export const standsOut = (t: Trait) => t.range[0] > 0 || t.range[1] < 0

export function against(value: number, t: Trait): 'less' | 'usual' | 'more' {
  return value < t.middle[0] ? 'less' : value > t.middle[1] ? 'more' : 'usual'
}

export const QB_STEP = 3

/** Deep teams in columns by quarterback cap share: 0 to 3%, 3 to 6% and so on. */
export function qbColumns(teams: DeepTeam[]): { from: number; teams: DeepTeam[] }[] {
  const columns = Math.floor(Math.max(...teams.map((t) => t.qb)) / QB_STEP) + 1
  return Array.from({ length: columns }, (_, i) => ({
    from: i * QB_STEP,
    teams: teams.filter((t) => Math.floor(t.qb / QB_STEP) === i).sort((a, b) => b.season - a.season),
  }))
}

export function ordinal(n: number): string {
  const tail = n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'
  return `${n}${tail}`
}

export const money = (m: number) => `$${m >= 10 ? Math.round(m) : m.toFixed(1)}M`
