import { describe, expect, it } from 'vitest'
import { findOutlooks } from './clinching'
import { describePath } from './outlook'
import { findPaths, type Path, type TeamPaths } from './paths'
import { Schedule, seed } from './seeding'
import { random } from './simulate'
import type { Game } from './types'
import week17 from './fixtures/2026-before-week-17-sunday.json'

const toGames = (rows: unknown[][], season: string): Game[] => (rows as [number, Game['type'], string, string, number | null, number | null][])
  .map(([week, type, away, home, awayScore, homeScore]) => ({
    id: `${season}_${week}_${away}_${home}`, type, week, kickoff: '', away, home, awayScore, homeScore, spread: null,
  }))

describe('what each team needs', () => {
  const wonBy = (s: Schedule, codes: Int8Array, i: number, team: string) => s.games[i][codes[i] === 0 ? 'home' : 'away'] === team
  const fits = (s: Schedule, codes: Int8Array, team: string, p: Path) =>
    [{ team, which: p.wins, win: true }, ...p.losses.map((l) => ({ ...l, win: false }))].every(({ team: t, which, win }) => {
      const hits = s.games.flatMap((g, i) => (s.final[i] === -1 && (g.home === t || g.away === t) ? [wonBy(s, codes, i, t) === win] : []))
      return which === null || (which === 'both' ? hits.every(Boolean) : which === 'any' ? hits.some(Boolean) : which === 'next' ? hits[0] : hits.at(-1)!)
    })
  /** Checks each path against finished seasons, seeded the long way round. Returns how many finishes used a path. */
  const check = (s: Schedule, paths: Record<string, TeamPaths>, finishes: Int8Array[]) => {
    let used = 0
    for (const codes of finishes) {
      const seeds = seed(s, codes)
      for (const conf of ['AFC', 'NFC'] as const) {
        for (const { team, seed: at } of seeds[conf].rows) {
          for (const [goal, { paths: list, more }] of Object.entries(paths[team])) {
            const made = at !== null && at <= { berth: 7, division: 4, top: 1 }[goal]!
            const hit = list.find((p) => fits(s, codes, team, p))
            if (hit) { used++; expect(made, `${team} ${goal} ${JSON.stringify(hit)}`).toBe(true) }
            else if (!more) expect(made, `${team} ${goal} has an unlisted way in`).toBe(false)
          }
        }
      }
    }
    return used
  }

  const games = toGames(week17, '2026')
  const s = new Schedule(games)
  const open = [...s.final.keys()].filter((i) => s.final[i] === -1)
  const finish = (r: () => number) => { const c = s.final.slice(); for (const i of open) c[i] = r() < 0.5 ? 0 : 1; return c }

  it('holds in random finishes, two weeks out', () => {
    const paths = findPaths(s, findOutlooks(s, 17, 30000), 30000)
    const r = random(99)
    expect(check(s, paths, Array.from({ length: 1500 }, () => finish(r)))).toBeGreaterThan(1000)
    const first = (t: string, g: 'berth' | 'division' | 'top') => describePath(t, paths[t][g]!.paths[0], games)
    expect(first('KC', 'berth')).toBe('Win at least one game')
    expect(first('PIT', 'berth')).toBe('Win both games')
    expect(first('CHI', 'division')).toBe('Beat the Lions in Week 17')
    expect(first('WAS', 'division')).toBe('Win at least one game and the Giants lose both games')
  }, 90000)

  it('covers every finish with one week left', () => {
    const r = random(5)
    const codes = finish(r)
    const late = new Schedule(games.map((g) => {
      const i = s.games.findIndex((x) => x.id === g.id)
      return i < 0 || g.week === 18 || s.final[i] !== -1 ? g : { ...g, homeScore: codes[i] === 0 ? 1 : 0, awayScore: codes[i] }
    }))
    const left = [...late.final.keys()].filter((i) => late.final[i] === -1)
    expect(left.length).toBe(16)
    const paths = findPaths(late, findOutlooks(late, 18, 30000))
    const finishes = Array.from({ length: 1500 }, () => { const c = late.final.slice(); for (const i of left) c[i] = r() < 0.5 ? 0 : 1; return c })
    expect(check(late, paths, finishes)).toBeGreaterThan(0)
  }, 90000)
})
