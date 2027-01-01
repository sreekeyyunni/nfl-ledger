import { getTeam } from '../teams.ts'
import type { Condition, Goal, TeamOutlook } from './clinching.ts'
import type { Odds } from './simulate.ts'

/** public/data/outlook.json */
export interface OutlookData {
  updatedAt: string
  /** The week the clinching scenarios are for; null once the regular season is over */
  week: number | null
  sims: number
  teams: Record<string, TeamOutlook & {
    odds: Odds
    /** Playoff chance after winning and after losing this week's game */
    swing: { win: number; loss: number } | null
  }>
}

export function percent(p: number): string {
  if (p <= 0) return '0%'
  if (p < 0.01) return '<1%'
  if (p > 0.99 && p < 1) return '>99%'
  return `${Math.round(p * 100)}%`
}

const say = (c: Condition) =>
  `${getTeam(c.team).name} ${c.result === 'wins' ? 'win' : 'lose'}${c.tie ? ' or tie' : ''}`

export function describe(conditions: Condition[]): string {
  const parts = conditions.map(say)
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
}

export function goalName(goal: Goal, team: string): string {
  const t = getTeam(team)
  return goal === 'berth' ? 'Playoff spot' : goal === 'division' ? `${t.conf} ${t.div}` : 'No. 1 seed'
}

/** One short status for a team, or null while it's still in the race. */
export function status(team: string, o: TeamOutlook): string | null {
  if (o.out.includes('berth')) return 'Out'
  if (o.clinched.includes('top')) return 'Clinched No. 1 seed'
  if (o.clinched.includes('division')) return `Won ${goalName('division', team)}`
  if (o.clinched.includes('berth')) return 'Clinched a spot'
  return null
}
