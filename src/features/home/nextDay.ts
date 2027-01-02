import type { Game } from '@/lib/nfl/types'

/** A game still without a score this long after kickoff is over; its final just isn't in the data yet. */
const LONGEST_GAME = 5 * 60 * 60 * 1000
/** Days with this many games or more feature only the biggest ones */
const BUSY = 4
const FEATURED = 3

const eastern = (at: Date, options: Intl.DateTimeFormatOptions) =>
  at.toLocaleDateString('en-US', { timeZone: 'America/New_York', ...options })

/** Calendar day in Eastern time, as 2027-01-03. */
function easternDay(at: Date): string {
  const part = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(at).map((p) => [p.type, p.value]))
  return `${part.year}-${part.month}-${part.day}`
}

/** A kickoff without a time is a placeholder date: the league hasn't set the day or the time. */
const isSet = (g: Game) => g.kickoff.includes('T')
const dayOf = (g: Game) => (isSet(g) ? easternDay(new Date(g.kickoff)) : g.kickoff)

export interface NextDay {
  /** "Today's", "Tomorrow's" or "Sunday's"; null when the league hasn't set the days */
  when: string | null
  /** "Sunday, January 3" */
  date: string | null
  /** Shown big: every game left that day, or on busy days the three with the most at stake */
  featured: Game[]
  /** Everything else that day, finished games last */
  rest: Game[]
}

const isOpen = (g: Game, now: Date) => g.homeScore === null
  && (isSet(g) ? now.getTime() - Date.parse(g.kickoff) < LONGEST_GAME : g.kickoff >= easternDay(now))

/** The next day with a game still to finish, by Eastern time. */
export function nextDay(games: Game[], weights: Record<string, number>, now: Date): NextDay | null {
  const open = (g: Game) => isOpen(g, now)
  const key = (g: Game) => `${dayOf(g)}${isSet(g) ? 'T' : ''}`
  const day = games.filter(open).map(key).sort()[0]
  if (!day) return null

  const byKickoff = (a: Game, b: Game) => a.kickoff.localeCompare(b.kickoff)
  const all = games.filter((g) => key(g) === day)
  const left = all.filter(open).sort(byKickoff)
  const weight = (g: Game) => weights[g.id] ?? 0
  const featured = all.length < BUSY ? left : [...left].sort((a, b) => weight(b) - weight(a)).slice(0, FEATURED)
  const rest = [...left.filter((g) => !featured.includes(g)), ...all.filter((g) => !open(g)).sort(byKickoff)]
  if (!day.endsWith('T')) return { when: null, date: null, featured, rest }

  const noon = new Date(`${day}17:00:00Z`) // midday in the East, whatever the reader's own time zone
  const tomorrow = easternDay(new Date(Date.parse(`${easternDay(now)}T17:00:00Z`) + 24 * 60 * 60 * 1000))
  const iso = day.slice(0, -1)
  return {
    when: iso === easternDay(now) ? "Today's" : iso === tomorrow ? "Tomorrow's" : `${eastern(noon, { weekday: 'long' })}'s`,
    date: eastern(noon, { weekday: 'long', month: 'long', day: 'numeric' }),
    featured, rest,
  }
}

export interface LastNight { title: string; games: Game[] }

/**
 * Yesterday's finals, by Eastern time, or today's once every game today is over and the next matchups
 * have moved on. On a game day after a day off it goes back one more day, so Thursday night still shows on
 * Saturday. Null otherwise, as in midweek.
 */
export function lastNight(games: Game[], now: Date): LastNight | null {
  const today = easternDay(now)
  const back = (days: number) => easternDay(new Date(Date.parse(`${today}T17:00:00Z`) - days * 24 * 60 * 60 * 1000))
  const on = (day: string) => games.filter((g) => isSet(g) && dayOf(g) === day)
  const done = on(today).some((g) => g.homeScore !== null) && !on(today).some((g) => isOpen(g, now))
  const dayOff = !done && on(today).length > 0 && !on(back(1)).length
  const day = done ? today : back(dayOff ? 2 : 1)
  const finals = on(day).filter((g) => g.homeScore !== null).sort((a, b) => a.kickoff.localeCompare(b.kickoff))
  if (!finals.length) return null
  const hour = Number(new Date(finals.at(-1)!.kickoff).toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }))
  const night = hour >= 17
  if (dayOff) {
    const weekday = eastern(new Date(`${day}T17:00:00Z`), { weekday: 'long' })
    return { title: night ? `${weekday} night` : weekday, games: finals }
  }
  return { title: done ? (night ? 'Tonight' : 'Earlier today') : night ? 'Last night' : 'Yesterday', games: finals }
}

/** "8:20 PM ET", so it agrees with the Eastern day above it. */
export function easternTime(kickoff: string): string | null {
  if (!kickoff.includes('T')) return null
  return `${new Date(kickoff).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' })} ET`
}
