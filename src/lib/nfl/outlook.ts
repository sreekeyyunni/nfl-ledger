import { getTeam } from '../teams.ts'
import type { Condition, Goal, TeamOutlook } from './clinching.ts'
import type { Path, TeamPaths, Which } from './paths.ts'
import type { Odds } from './simulate.ts'
import type { Game } from './types.ts'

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
    /** What the team needs over the rest of the season, for each goal still open */
    paths: TeamPaths
  }>
}

export function percent(p: number): string {
  if (p <= 0) return '0%'
  if (p < 0.01) return '<1%'
  if (p > 0.99 && p < 1) return '>99%'
  return `${Math.round(p * 100)}%`
}

/** One path over the rest of the season, as a sentence: "Win both games and the Browns lose at least once". */
export function describePath(team: string, path: Path, games: Game[]): string {
  const left = (t: string) => games.filter((g) => g.type === 'REG' && g.homeScore === null && (g.home === t || g.away === t))
  const the = (t: string) => `the ${getTeam(t).name}`
  const pick = (t: string, which: Which) => (which === 'last' ? left(t).at(-1)! : left(t)[0])
  const count = (t: string) => (left(t).length === 2 ? 'both games' : `all ${left(t).length} games`)

  const own = (which: Which) => {
    if (left(team).length > 1 && which === 'both') return `Win ${count(team)}`
    if (left(team).length > 1 && which === 'any') return 'Win at least one game'
    const g = pick(team, which)
    return `Beat ${the(g.home === team ? g.away : g.home)}${left(team).length > 1 ? ` in Week ${g.week}` : ''}`
  }
  const loss = ({ team: t, which }: Path['losses'][number]) =>
    `${the(t)} lose${left(t).length < 2 ? '' : which === 'both' ? ` ${count(t)}` : which === 'any' ? ' at least once' : ` in Week ${pick(t, which).week}`}`

  const parts = [...(path.wins ? [own(path.wins)] : []), ...path.losses.map(loss)]
  const text = parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`
  return text[0].toUpperCase() + text.slice(1)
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
