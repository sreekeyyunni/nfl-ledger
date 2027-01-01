import { getTeam } from '@/lib/teams'

export type Record3 = [number, number, number]

export const formatRecord = ([w, l, t]: Record3) => (t ? `${w}-${l}-${t}` : `${w}-${l}`)

export function ordinal(n: number): string {
  const tens = n % 100
  if (tens >= 11 && tens <= 13) return `${n}th`
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`
}

export const dayLabel = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

/** "Today, Sunday, January 3". A bare date means the league hasn't set the day and time. */
export function gameDay(kickoff: string, now: Date): string {
  if (!kickoff.includes('T')) return 'Day and time not set yet'
  const day = new Date(kickoff)
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  const near = sameDay(day, now) ? 'Today, ' : sameDay(day, tomorrow) ? 'Tomorrow, ' : ''
  return near + dayLabel(kickoff)
}

const ROUNDS: Record<string, string> = { WC: 'Wild card round', DIV: 'Divisional round', CON: 'Conference championships', SB: 'Super Bowl' }
export const roundName = (type: string, week: number) => ROUNDS[type] ?? `Week ${week}`

export const timeLabel = (iso: string) =>
  new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })

/** Who has the better side of a unit matchup. Ranks run 1 (best) to 32; close calls are even. */
export function edge(off: number, def: number): 'offense' | 'defense' | 'even' {
  if (def - off >= 8) return 'offense'
  if (off - def >= 8) return 'defense'
  return 'even'
}

export interface Result {
  away: string; home: string; awayScore: number; homeScore: number; overtime: boolean; comeback: number
}

export function recapHeadline(r: Result): string {
  const a = getTeam(r.away).name
  const h = getTeam(r.home).name
  const ot = r.overtime ? ' in overtime' : ''
  if (r.awayScore === r.homeScore) return `${a} and ${h} tie ${r.awayScore}-${r.homeScore}`
  const [winner, loser, hi, lo] = r.awayScore > r.homeScore ? [a, h, r.awayScore, r.homeScore] : [h, a, r.homeScore, r.awayScore]
  if (lo === 0) return `${winner} shut out ${loser} ${hi}-0${ot}`
  return `${winner} ${r.comeback >= 7 ? 'come back to beat' : 'beat'} ${loser} ${hi}-${lo}${ot}`
}

/** Groups in first-seen order. (Map.groupBy is missing from phones a couple of years old.) */
export function groupBy<T, K>(items: T[], key: (item: T) => K): [K, T[]][] {
  const groups = new Map<K, T[]>()
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item])
  return [...groups]
}
