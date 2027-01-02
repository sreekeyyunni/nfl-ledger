/**
 * Ranks a finished week's games by how much they decided, to choose which two get a film breakdown.
 * Puts the season back to where it stood before that week, then uses The Final Stakes' math.
 *
 * Run with `node scripts/film-room/rank.ts [week]`. Without a week, uses the last one fully played.
 */
import { readFileSync } from 'node:fs'
import { analyze, weight } from '../../src/features/final-stakes/stakes.ts'
import type { SeasonData } from '../../src/lib/nfl/types.ts'

const season: SeasonData = JSON.parse(readFileSync(new URL('../../public/data/season.json', import.meta.url), 'utf8'))
const regular = season.games.filter((g) => g.type === 'REG')
const unplayed = Math.min(...regular.filter((g) => g.homeScore === null).map((g) => g.week), 19)
const week = Number(process.argv[2] ?? unplayed - 1)
const before = {
  ...season,
  games: season.games.map((g) => (g.type === 'REG' && g.week >= week ? { ...g, homeScore: null, awayScore: null } : g)),
}
const pct = (p: number) => `${Math.round(p * 100)}%`
console.log(`Week ${week}. Share of finishes where the result alone changes who gets in, a division or a No. 1 seed.`)
for (const g of analyze(before, 20000, week).games) {
  console.log(g.game.id, weight(g).toFixed(2), 'spot', pct(g.decides.berth), 'division', pct(g.decides.division), 'top', pct(g.decides.top))
}
