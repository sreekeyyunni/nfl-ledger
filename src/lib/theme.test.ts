import { describe, expect, it } from 'vitest'
import { TEAM_LIST, textOn } from './teams'
import { contrast, HARDEST, teamPalette } from './theme'

describe.each(TEAM_LIST.map((t) => t.abbr))('%s colors', (abbr) => {
  const p = teamPalette(abbr)
  it('read on the page in both themes', () => {
    for (const mode of ['light', 'dark'] as const) {
      expect(contrast(p.accent[mode], HARDEST[mode])).toBeGreaterThanOrEqual(4.5)
      expect(contrast(p.pop[mode], HARDEST[mode])).toBeGreaterThanOrEqual(3)
    }
  })
  it('carry readable text', () => {
    for (const c of [p.band, p.bandPop, ...Object.values(p.accent), ...Object.values(p.pop)]) {
      expect(contrast(textOn(c), c)).toBeGreaterThanOrEqual(4.5)
    }
    expect(contrast(p.band, p.bandPop)).toBeGreaterThanOrEqual(2)
  })
})
