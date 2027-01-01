import { printRank } from '@/features/players/prints'
import type { PlayerData } from '@/features/players'
import type { Game } from '@/lib/nfl/types'

export interface Star { id: string; name: string }

/**
 * The player to picture for a team: its quarterback if we have a portrait, otherwise its
 * highest-voted portrait. Nobody with an injury flag, and nobody when the player data is for
 * another week, because then we can't tell who is available.
 */
export function coverStar(team: string, game: Game | undefined, players: PlayerData | null, injured: string[]): Star | undefined {
  if (!game || players?.week !== game.week) return undefined
  const able = (players.teams.find((t) => t.team === team)?.players ?? [])
    .filter((p) => printRank(p.id, team) && !p.status && !injured.includes(p.name))
  return able.sort((a, b) => Number(b.pos === 'QB') - Number(a.pos === 'QB') || printRank(a.id, team)! - printRank(b.id, team)!)[0]
}
