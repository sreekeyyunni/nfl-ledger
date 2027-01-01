import { expect, test } from 'vitest'
import type { PlayerData } from '@/features/players'
import type { Game } from '@/lib/nfl/types'
import { coverStar } from './coverStar'

const game = { week: 17, home: 'JAX', away: 'WAS' } as Game
const person = (id: string, name: string, pos: string, status: unknown = null) => ({ id, name, pos, status })
const data = (...players: unknown[]) => ({ week: 17, teams: [{ team: 'JAX', players }] }) as unknown as PlayerData
const lawrence = person('00-0036971', 'Trevor Lawrence', 'QB')
const hinesAllen = person('00-0035642', 'Josh Hines-Allen', 'DL')

test('the quarterback is pictured ahead of a higher-voted teammate', () => {
  expect(coverStar('JAX', game, data(hinesAllen, lawrence), [])?.name).toBe('Trevor Lawrence')
})

test('an injured player gives way to the next portrait', () => {
  expect(coverStar('JAX', game, data(hinesAllen, lawrence), ['Trevor Lawrence'])?.name).toBe('Josh Hines-Allen')
  expect(coverStar('JAX', game, data({ ...lawrence, status: { status: 'questionable' } }), [])).toBeUndefined()
})

test('no portrait, or data from another week, means the city print', () => {
  expect(coverStar('WAS', game, data(lawrence), [])).toBeUndefined()
  expect(coverStar('JAX', { ...game, week: 18 }, data(lawrence), [])).toBeUndefined()
})
