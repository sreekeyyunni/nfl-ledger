import { describe, expect, it } from 'vitest'
import { draftOrder } from './draftOrder'
import orders from './fixtures/draft-orders-2020-2025.json'
import past from './fixtures/seasons-2020-2025.json'
import { Schedule, seedFast } from './seeding'
import type { Game } from './types'

type Row = [number, Game['type'], string, string, number, number]

describe('draftOrder', () => {
  // Each draft's first 18 picks by the club that earned them, before any trades
  it.each(Object.entries(orders))('reproduces the real order after the %s season', (season, order) => {
    const rows = past[season as keyof typeof past].regular as unknown as Row[]
    const s = new Schedule(rows.map(([week, type, away, home, awayScore, homeScore]) => ({
      id: `${week}${away}${home}`, type, week, kickoff: '', away, home, awayScore, homeScore, spread: null,
    })))
    expect(draftOrder(s, s.final, seedFast(s, s.final)).map((x) => x.team)).toEqual(order)
  })
})
