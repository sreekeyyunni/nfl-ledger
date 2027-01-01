import { goalName, percent, type OutlookData } from '@/lib/nfl/outlook'
import { getTeam } from '@/lib/teams'

/** What a team plays for this week: what a win locks up, or how far its chances move. */
export function stake(team: string, o: OutlookData['teams'][string]): { weight: number; text: string } | null {
  const name = getTeam(team).name
  const lock = (['top', 'division', 'berth'] as const).find((g) =>
    o.clinch[g]?.some((set) => set.length === 1 && set[0].team === team && set[0].result === 'wins'))
  const swing = o.swing ? o.swing.win - o.swing.loss : 0
  if (lock) return { weight: swing + 0.5, text: `${name} clinch ${lock === 'berth' ? 'a playoff spot' : `the ${goalName(lock, team)}`} with a win` }
  if (swing > 0.03) return { weight: swing, text: `${name} make it ${percent(o.swing!.win)} of the time with a win, ${percent(o.swing!.loss)} with a loss` }
  return null
}
