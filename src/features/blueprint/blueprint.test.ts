import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { TEAMS } from '@/lib/teams'
import { against, GROUPS, ordinal, qbColumns, standsOut, type BlueprintData } from './blueprint'

const data: BlueprintData = JSON.parse(readFileSync('public/data/blueprint.json', 'utf8'))

describe('blueprint data', () => {
  it('has four deep teams and one champion for every season', () => {
    for (let y = data.first; y <= data.last; y++) {
      const teams = data.deep.filter((t) => t.season === y)
      expect(teams).toHaveLength(4)
      expect(teams.filter((t) => t.result === 'champion')).toHaveLength(1)
      expect(teams.filter((t) => t.result === 'finalist')).toHaveLength(1)
    }
  })
  it('accounts for every playoff team in the record by signs', () => {
    expect(data.record.reduce((n, r) => n + r.teams, 0)).toBe(data.counts.deep + data.counts.early)
    expect(data.record.reduce((n, r) => n + r.deep, 0)).toBe(data.counts.deep)
  })
  it('only calls a deal good or bad when the numbers say so', () => {
    for (const t of data.teams) {
      expect(TEAMS[t.team]).toBeDefined()
      for (const g of GROUPS) expect(t.cap[g]).toBeGreaterThanOrEqual(0)
      for (const d of t.best) expect(d.worth).toBeGreaterThan(d.apy)
      for (const d of t.worst) expect(d.worth).toBeLessThan(d.apy)
    }
  })
})

describe('reading the numbers', () => {
  const trait = (range: [number, number]) => ({ deep: 5, rest: 4, range, middle: [3, 7] as [number, number] })
  it('needs the whole range on one side of zero to stand out', () => {
    expect(standsOut(trait([0.4, 1.7]))).toBe(true)
    expect(standsOut(trait([-2, -0.1]))).toBe(true)
    expect(standsOut(trait([-0.5, 1.9]))).toBe(false)
  })
  it('compares a team with the middle half', () => {
    expect([2, 3, 7, 8].map((v) => against(v, trait([0, 1])))).toEqual(['less', 'usual', 'usual', 'more'])
  })
  it('puts every deep team in one quarterback column', () => {
    expect(qbColumns(data.deep).flatMap((c) => c.teams)).toHaveLength(data.deep.length)
  })
  it('writes ordinals', () => {
    expect([1, 2, 3, 4, 11, 12, 21, 32].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '21st', '32nd'])
  })
})
