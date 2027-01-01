import { describe, expect, it } from 'vitest'
import { edge, formatRecord, ordinal, recapHeadline } from './format'

const game = { away: 'BAL', home: 'CIN', awayScore: 30, homeScore: 37, overtime: true, comeback: 7 }

describe('recapHeadline', () => {
  it('puts the winner first, home or away', () => {
    expect(recapHeadline(game)).toBe('Bengals come back to beat Ravens 37-30 in overtime')
    expect(recapHeadline({ ...game, awayScore: 40, overtime: false, comeback: 0 })).toBe('Ravens beat Bengals 40-37')
  })
  it('handles shutouts and ties', () => {
    expect(recapHeadline({ ...game, awayScore: 0, overtime: false, comeback: 0 })).toBe('Bengals shut out Ravens 37-0')
    expect(recapHeadline({ ...game, awayScore: 37 })).toBe('Ravens and Bengals tie 37-37')
  })
})

it('formats records and ranks', () => {
  expect(formatRecord([8, 6, 1])).toBe('8-6-1')
  expect(formatRecord([13, 2, 0])).toBe('13-2')
  expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 32].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '32nd'])
})

it('only calls an edge when the ranks are well apart', () => {
  expect(edge(2, 25)).toBe('offense')
  expect(edge(30, 4)).toBe('defense')
  expect(edge(10, 15)).toBe('even')
})
