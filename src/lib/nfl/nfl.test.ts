import { describe, expect, it } from 'vitest'
import { decode, encode, empty } from '@/features/play/picks'
import { buildBracket, pairKey, playedPlayoffs } from './bracket'
import { findOutlooks } from './clinching'
import { describe as say } from './outlook'
import { Schedule, seed } from './seeding'
import type { Game } from './types'
import week17 from './fixtures/2026-before-week-17-sunday.json'
import past from './fixtures/seasons-2020-2025.json'

const toGames = (rows: unknown[][], season: string): Game[] => (rows as [number, Game['type'], string, string, number | null, number | null][])
  .map(([week, type, away, home, awayScore, homeScore]) => ({
    id: `${season}_${week}_${away}_${home}`, type, week, kickoff: '', away, home, awayScore, homeScore, spread: null,
  }))

describe('seeding', () => {
  it.each(Object.entries(past))('reproduces the real %s bracket, round by round', (season, { regular, playoffs }) => {
    const seeds = seed(new Schedule(toGames(regular, season)))
    const real = toGames(playoffs, season)
    const done = playedPlayoffs(real)
    const field = (c: 'AFC' | 'NFC') => seeds[c].rows.slice(0, 7).map((r) => r.team)
    const b = buildBracket({ AFC: field('AFC'), NFC: field('NFC') }, (r, h, a) => done.get(pairKey(r, h, a)) ?? null)
    for (const round of ['WC', 'DIV', 'CON'] as const) {
      const ours = [b[round].AFC, b[round].NFC].flat().map((m) => `${m?.away} at ${m?.home}`).sort()
      expect(ours).toEqual(real.filter((g) => g.type === round).map((g) => `${g.away} at ${g.home}`).sort())
    }
    const sb = real.find((g) => g.type === 'SB')!
    expect(b.champion).toBe(sb.homeScore! > sb.awayScore! ? sb.home : sb.away)
  })
})

describe('clinching', () => {
  // https://www.nfl.com/news/playoff-clinching-scenarios-for-week-17-of-2026-nfl-season, after CIN beat BAL
  const o = findOutlooks(new Schedule(toGames(week17, '2026')), 17, 30000)
  const paths = (t: string, g: 'berth' | 'division' | 'top') => (o[t].clinch[g] ?? []).map(say).sort()

  it('matches who the league says is already in', () => {
    const inField = Object.keys(o).filter((t) => o[t].clinched.includes('berth')).sort()
    expect(inField).toEqual(['BUF', 'CAR', 'CHI', 'CIN', 'DEN', 'DET', 'JAX', 'SF'])
    const winners = Object.keys(o).filter((t) => o[t].clinched.includes('division')).sort()
    expect(winners).toEqual(['BUF', 'CAR', 'CIN', 'JAX', 'SF'])
  })

  it("matches the league's published paths", () => {
    expect(paths('BUF', 'top')).toEqual(['Bills win or tie', 'Jaguars lose or tie'])
    expect(paths('DEN', 'division')).toEqual(['Broncos win and Chiefs lose or tie', 'Chiefs lose'])
    expect(paths('KC', 'berth')).toEqual(['Browns lose or tie', 'Chiefs win or tie', 'Patriots lose or tie', 'Steelers lose'])
    expect(paths('NE', 'berth')).toEqual(['Patriots win and Browns lose'])
    expect(paths('PIT', 'berth')).toEqual(['Steelers win and Browns lose', 'Steelers win and Patriots lose'])
    expect(paths('CHI', 'division')).toEqual(['Bears win'])
    expect(paths('DET', 'division')).toEqual(['Lions win'])
    expect(paths('NYG', 'division')).toEqual(['Giants win and Commanders lose or tie', 'Giants win or tie and Commanders lose'])
    expect(paths('MIN', 'berth')).toEqual(['Rams lose or tie', 'Seahawks lose', 'Vikings win or tie'])
    expect(paths('SEA', 'berth')).toEqual(['Packers lose or tie', 'Seahawks win or tie'])
  })
})

describe('shared links', () => {
  const games = toGames(week17, '2026')
  it('round-trip picks', () => {
    const state = empty()
    state.games = { '2026_17_KC_LAC': 'A', '2026_18_LV_KC': 'T' }
    state.bracket.WC = ['KC', 'BUF']
    expect(decode(encode(state, games), games)).toEqual(state)
  })
  it('ignore damaged links', () => {
    expect(decode('g=HHX', games)).toBeNull()
    expect(decode('', games)).toBeNull()
  })
})
