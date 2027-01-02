import { expect, test } from 'vitest'
import { mentioned, terms } from './concepts'

test('distinguishes teaching examples from generic terms', () => {
  expect(mentioned('Play-action against Cover 3')).toEqual(['fake', 'three'])
  expect(mentioned('Outside zone behind a pulling guard')).toEqual(['pull', 'zone'])
  expect(mentioned('Cover 2 man with a pocket collapsing')).toEqual([])
  expect(mentioned('Two safeties before the snap. Pressure from four.')).toEqual([])
  expect(mentioned('The receiver pulls away on a flat route. The back finds a cutback.')).toEqual([])
  expect(mentioned('A slot blitz and simulated pressure')).toEqual(['blitz', 'sim'])
  expect(terms.filter(([, pattern]) => pattern.test('A safety blitz')).map(t => t[0])).toEqual(['Blitz', 'Safety'])
})
