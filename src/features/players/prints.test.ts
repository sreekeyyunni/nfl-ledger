import { expect, test } from 'vitest'
import { printRank } from './prints'

test('the vote follows the player ID and the portrait requires the right uniform', () => {
  expect(printRank('00-0034857', 'BUF')).toBe(2)
  expect(printRank('00-0034857', 'MIA')).toBeUndefined()
  expect(printRank('unknown', 'BUF')).toBeUndefined()
  expect(printRank('00-0035643', 'CHI')).toBe(83)
})
