import { describe, expect, it } from 'vitest'
import type { Game } from '@/lib/nfl/types'
import { easternTime, nextDay } from './nextDay'

const game = (id: string, kickoff: string, score: number | null = null): Game =>
  ({ id, type: 'REG', week: 17, kickoff, away: 'KC', home: 'LAC', awayScore: score, homeScore: score, spread: null })
const ids = (games: Game[] | undefined) => games?.map((g) => g.id)

// Saturday night's game is already Sunday in UTC
const saturday = [game('sat-early', '2027-01-02T21:30:00Z'), game('sat-night', '2027-01-03T01:00:00Z')]
const sunday = ['a', 'b', 'c', 'd', 'e'].map((id, i) => game(id, `2027-01-03T${18 + i}:00:00Z`))
const season = [...sunday, ...saturday]
const weights = { a: 1, b: 0, c: 3, d: 2, e: 0.5 }

describe('nextDay', () => {
  it('shows tomorrow on a day without games, and every game when there are three or fewer', () => {
    const d = nextDay(season, weights, new Date('2027-01-01T19:00:00Z'))!
    expect([d.when, d.date]).toEqual(["Tomorrow's", 'Saturday, January 2'])
    expect(ids(d.featured)).toEqual(['sat-early', 'sat-night'])
    expect(d.rest).toEqual([])
  })
  it('goes by Eastern time, so Saturday lasts until the night game is over', () => {
    expect(nextDay(season, weights, new Date('2027-01-02T04:59:00Z'))!.when).toBe("Tomorrow's")
    expect(nextDay(season, weights, new Date('2027-01-02T05:01:00Z'))!.when).toBe("Today's")
    expect(nextDay(season, weights, new Date('2027-01-03T03:00:00Z'))!.date).toBe('Saturday, January 2')
  })
  it('moves on when the finals are in, or long after kickoff if they are late', () => {
    const done = [...sunday, ...saturday.map((g) => ({ ...g, homeScore: 1, awayScore: 0 }))]
    expect(nextDay(done, weights, new Date('2027-01-03T04:30:00Z'))!.when).toBe("Tomorrow's")
    expect(nextDay(season, weights, new Date('2027-01-03T07:00:00Z'))!.when).toBe("Today's")
  })
  it('features the top three on a busy day, with the rest in kickoff order', () => {
    const d = nextDay(sunday, weights, new Date('2027-01-01T19:00:00Z'))!
    expect(d.when).toBe("Sunday's")
    expect(ids(d.featured)).toEqual(['c', 'd', 'a'])
    expect(ids(d.rest)).toEqual(['b', 'e'])
  })
  it('moves finished games to the end of the list', () => {
    const late = sunday.map((g) => ('abc'.includes(g.id) ? { ...g, homeScore: 20, awayScore: 17 } : g))
    const d = nextDay(late, {}, new Date('2027-01-03T22:30:00Z'))!
    expect([ids(d.featured), ids(d.rest)]).toEqual([['d', 'e'], ['a', 'b', 'c']])
  })
  it('handles days the league has not set, and the end of the season', () => {
    const open = nextDay([game('x', '2027-01-10')], {}, new Date('2027-01-05T19:00:00Z'))!
    expect([open.when, ids(open.featured)]).toEqual([null, ['x']])
    expect(nextDay([game('x', '2027-01-10', 3)], {}, new Date('2027-01-05T19:00:00Z'))).toBeNull()
  })
  it('gives kickoff times in Eastern', () => {
    expect(easternTime('2027-01-03T01:00:00Z')).toBe('8:00 PM ET')
    expect(easternTime('2027-01-10')).toBeNull()
  })
})
