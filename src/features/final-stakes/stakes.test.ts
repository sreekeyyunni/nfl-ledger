import { describe, expect, it } from 'vitest'
import fixture from '../../lib/nfl/fixtures/2026-before-week-17-sunday.json'
import type { Game, SeasonData } from '../../lib/nfl/types'
import { pct, settles, writeBrief } from './brief'
import { analyze } from './stakes'

const games = (fixture as unknown as [number, Game['type'], string, string, number | null, number | null][])
  .map(([week, type, away, home, awayScore, homeScore]): Game => ({
    id: `2026_${week}_${away}_${home}`, type, week, kickoff: '', away, home, awayScore, homeScore, spread: null,
  }))
const season: SeasonData = {
  season: 2026, updatedAt: '2027-01-01T00:00:00Z', homeEdge: 1.5,
  ratings: Object.fromEntries(games.map((g) => [g.home, 0])), games,
}
const withResults = (fn: (g: Game) => Partial<Game>) =>
  ({ ...season, games: season.games.map((g) => (g.homeScore === null && g.type === 'REG' ? { ...g, ...fn(g) } : g)) })

describe('analyze', () => {
  const s = analyze(season, 1200)

  it('covers every last-week game and hands out 14 spots, 8 divisions and 2 top seeds', () => {
    expect(s.week).toBe(18)
    expect(s.games).toHaveLength(16)
    const sum = (k: 'berth' | 'division' | 'top') => Object.values(s.chances).reduce((a, c) => a + c[k], 0)
    expect([sum('berth'), sum('division'), sum('top')].map((x) => Math.round(x * 1000) / 1000)).toEqual([14, 8, 2])
  })

  it('sees nothing at stake between two eliminated teams', () => {
    const dead = s.games.find((g) => g.game.home === 'HOU')!
    expect(dead.matters).toBe(0)
    expect(dead.own).toEqual([])
  })

  it('never roots against a team in its own game', () => {
    for (const [team, r] of Object.entries(s.rooting)) for (const g of r.games) expect(g.over).not.toBe(team)
  })

  it('writes a headline and no more than three lines', () => {
    const b = writeBrief(s)
    expect(b.headline).toMatch(/ is the biggest game of Week 18$/)
    expect(b.lines.length).toBeGreaterThan(0)
    expect(b.lines.length).toBeLessThanOrEqual(3)
  })
})

it('moves finished last-week games out of the list', () => {
  const s = analyze(withResults((g) => (g.week === 17 || g.home === 'HOU' ? { homeScore: 20, awayScore: 17 } : {})), 200)
  expect(s.before).toBe(0)
  expect(s.done.map((g) => g.home)).toEqual(['HOU'])
  expect(s.games).toHaveLength(15)
})

it('has nothing left once the season is over', () => {
  const s = analyze(withResults(() => ({ homeScore: 20, awayScore: 17 })), 20)
  expect(s.games).toEqual([])
  expect(writeBrief(s).lines).toEqual([])
})

it('never presents a simulated chance as certain', () => {
  expect([0, 0.004, 0.5, 0.996, 1].map(pct)).toEqual(['<1%', '<1%', '50%', '>99%', '>99%'])
  expect(settles({ game: {} as Game, own: [], matters: 0.4, decides: { berth: 0, division: 0.2, top: 0.3 } })).toBe('Settles a division in 20% of finishes')
})
