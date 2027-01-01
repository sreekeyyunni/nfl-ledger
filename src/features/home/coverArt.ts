import { printRank } from '@/features/players/prints'
import { photos, type Photo } from './photos'

/** public/data/cover.json: for each game and team, who to show, best choice first. */
export interface CoverData { games: Record<string, Record<string, { id: string; name: string; pos: string }[]>> }
export interface Art { name: string; src: string; photo?: Photo }

/** The first listed player we have a picture of. A photo or drawing only counts in the right uniform. */
export function coverArt(team: string, players: { id: string; name: string }[] = []): Art | undefined {
  for (const { id, name } of players) {
    const photo = photos[id]
    if (photo?.team === team) return { name, src: `photos/${id}.webp`, photo }
    if (printRank(id, team)) return { name, src: `players/${id}.webp` }
  }
  return undefined
}
