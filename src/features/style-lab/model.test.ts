import { expect, test } from 'vitest'
import data from '../../../public/data/style-lab.json'
import { describe, matchup } from './model'

test('ranks favor the lower number on either side, including defensive efficiency', () => {
  const { SF, SEA } = data.teams
  const pairs = matchup(data.teams, 'SF', 'SEA')
  expect(pairs[0].gap).toBe(SEA.passEPAAllowed.rank - SF.passEPA.rank)
  expect(pairs[1].gap).toBe(SEA.runEPAAllowed.rank - SF.runEPA.rank)
  expect(pairs[2].gap).toBe(SEA.explosiveAllowed.rank - SF.explosive.rank)
  for (const p of pairs) expect(p.winner).toBe(p.gap > 0 ? 'SF' : p.gap < 0 ? 'SEA' : null)
})

test('an equal rank gives neither team an edge', () => {
  const { SF, SEA } = data.teams
  const tied = { ...SEA, passEPAAllowed: SF.passEPA }
  expect(matchup({ SF, tied }, 'SF', 'tied')[0].winner).toBeNull()
})

test('renders rates and separates top, middle and bottom rank bands', () => {
  expect(describe('passRate', data.teams.CIN.passRate).number).toMatch(/%$/)
  const label = (rank: number) => describe('pace', { value: 30, rank }).style
  expect(label(8)).not.toBe(label(9))
  expect(label(9)).toBe(label(24))
  expect(label(24)).not.toBe(label(25))
})
