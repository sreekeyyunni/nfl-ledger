import { describe, expect, it } from 'vitest'
import board from '../../../scripts/draft/board.json'
import fixture from '../../lib/nfl/fixtures/2026-before-week-17-sunday.json'
import type { Game, SeasonData } from '../../lib/nfl/types'
import { buildRace, match, owners, type Board } from './race'

const B = board as Board
const games = (fixture as unknown as [number, Game['type'], string, string, number | null, number | null][])
  .map(([week, type, away, home, awayScore, homeScore]): Game => ({
    id: `2026_${week}_${away}_${home}`, type, week, kickoff: '', away, home, awayScore, homeScore, spread: null,
  }))
const season: SeasonData = {
  season: 2026, updatedAt: '2027-01-01T00:00:00Z', homeEdge: 1.5,
  ratings: Object.fromEntries(games.map((g) => [g.home, 0])), games,
}
const order = (...teams: string[]) => owners(teams.map((team) => ({ team })))

describe('owners', () => {
  it('gives the Jets the earlier of the Cowboys and Packers picks', () => {
    expect(order('MIA', 'DAL', 'GB')).toEqual(['MIA', 'NYJ', 'DAL'])
    expect(order('GB', 'IND', 'DAL')).toEqual(['NYJ', 'NYJ', 'DAL'])
    expect(order('LA', 'DAL')).toEqual(['CLE', 'NYJ'])
  })
})

describe('match', () => {
  const ids = (...teams: string[]) => match(teams, B).map((m) => m.id)
  it('fills the biggest need a prospect can fill, each prospect once', () => {
    expect(match(['MIA', 'NYJ'], B)).toEqual([
      { owner: 'MIA', id: 'mestemaker', fit: 'top need' }, { owner: 'NYJ', id: 'moore', fit: 'need' },
    ])
    expect(new Set(ids('MIA', 'TEN', 'LAC', 'NYJ', 'PHI')).size).toBe(5)
  })
  it("doesn't fill the same need twice", () => {
    expect(ids('NYJ', 'NYJ')).toEqual(['mestemaker', 'moore'])
  })
  it('takes the best one left when no need fits', () => {
    expect(match(['ZZZ'], B)[0]).toEqual({ owner: 'ZZZ', id: 'smith', fit: 'best left' })
  })
})

describe('buildRace', () => {
  const r = buildRace(season, B, 1500)
  it('matches the published order after Week 16', () => {
    // https://www.cbssports.com/nfl/news/2027-nfl-draft-order-after-week-16-dolphins-top-overall-pick/
    expect(r.order.slice(0, 9).map((x) => x.team)).toEqual(['MIA', 'TEN', 'LAC', 'IND', 'PHI', 'ARI', 'ATL', 'DAL', 'NO'])
    expect(r.order[7].owner).toBe('NYJ')
  })
  it('never helps a team to win, and never claims certainty with games left', () => {
    for (const t of r.race) {
      expect(t.top5).toBeLessThan(1)
      for (const g of t.games) expect(g.win).toBeLessThanOrEqual(g.loss)
    }
  })
  it('settles on five teams once every game is final', () => {
    const over = { ...season, games: games.map((g) => (g.type === 'REG' && g.homeScore === null ? { ...g, homeScore: 20, awayScore: 17 } : g)) }
    const end = buildRace(over, B, 3)
    expect(end.race.map((t) => t.top5)).toEqual([1, 1, 1, 1, 1])
    expect(end.race.map((t) => t.pick)).toEqual([1, 2, 3, 4, 5])
  })
})

describe('board.json', () => {
  const median = (ranks: (number | null)[]) => {
    const r = ranks.map((x) => x ?? 99).sort((a, b) => a - b)
    return (r[2] + r[3]) / 2
  }
  it('lists prospects by median rank, one rank per board', () => {
    const all = [...B.prospects, ...B.next]
    for (const p of all) expect(p.ranks).toHaveLength(B.boards.length)
    const m = all.map((p) => median(p.ranks))
    expect(m).toEqual([...m].sort((a, b) => a - b))
  })
})
