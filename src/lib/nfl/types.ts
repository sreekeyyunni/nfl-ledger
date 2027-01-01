export type Outcome = 'H' | 'A' | 'T'

export interface Game {
  /** nflverse id, e.g. 2026_17_KC_LAC */
  id: string
  type: 'REG' | 'WC' | 'DIV' | 'CON' | 'SB'
  week: number
  /** Kickoff as an ISO timestamp, or the date alone when the time isn't set. */
  kickoff: string
  away: string
  home: string
  awayScore: number | null
  homeScore: number | null
  /** Points the home team is favored by; negative when the away team is favored. */
  spread: number | null
}

export interface SeasonData {
  season: number
  updatedAt: string
  games: Game[]
  /** Points better than an average team on a neutral field, from recent point spreads. */
  ratings: Record<string, number>
  homeEdge: number
}

/** Picks for unplayed games, by game id. */
export type Picks = Readonly<Record<string, Outcome>>

export function outcomeOf(g: Game): Outcome | null {
  if (g.homeScore === null || g.awayScore === null) return null
  return g.homeScore > g.awayScore ? 'H' : g.homeScore < g.awayScore ? 'A' : 'T'
}
