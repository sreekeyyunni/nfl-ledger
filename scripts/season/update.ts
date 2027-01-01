/**
 * Rebuilds public/data/season.json (schedule, scores, ratings) and public/data/outlook.json
 * (odds, clinching scenarios and what each team needs) from nflverse. Run with `npm run data:season`.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { playedPlayoffs, pairKey } from '../../src/lib/nfl/bracket.ts'
import { findOutlooks } from '../../src/lib/nfl/clinching.ts'
import { findPaths } from '../../src/lib/nfl/paths.ts'
import { Schedule } from '../../src/lib/nfl/seeding.ts'
import { simulate } from '../../src/lib/nfl/simulate.ts'
import type { Game, SeasonData } from '../../src/lib/nfl/types.ts'
import { TEAM_LIST } from '../../src/lib/teams.ts'

const SOURCE = 'https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv'
const OUT = new URL('../../public/data/', import.meta.url)
const SIMS = 40000

const { values: args } = parseArgs({
  options: { season: { type: 'string', default: '2026' }, file: { type: 'string' }, force: { type: 'boolean' } },
})
const season = Number(args.season)

function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [[]]
  let cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === ',') { rows.at(-1)!.push(cell); cell = '' }
    else if (c === '\n') { rows.at(-1)!.push(cell); cell = ''; rows.push([]) }
    else if (c !== '\r') cell += c
  }
  if (cell || rows.at(-1)!.length) rows.at(-1)!.push(cell)
  const [head, ...body] = rows
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])))
}

/** nflverse kickoff times are US Eastern. */
function easternToIso(day: string, time: string): string {
  for (const offset of ['-05:00', '-04:00']) {
    const d = new Date(`${day}T${time}:00${offset}`)
    const local = d.toLocaleTimeString('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' })
    if (local === time) return d.toISOString()
  }
  return day
}

const num = (x: string) => (x === '' || x === 'NA' ? null : Number(x))

/**
 * Team ratings from point spreads over the last seven weeks, newer weeks counting more. Spreads
 * already price in injuries and lineup changes that season-long results miss.
 */
function rate(games: Game[]): { ratings: Record<string, number>; homeEdge: number } {
  const lined = games.filter((g) => g.spread !== null)
  const last = Math.max(...lined.map((g) => g.week))
  const recent = lined.filter((g) => g.week > last - 7)
  const r: Record<string, number> = Object.fromEntries(TEAM_LIST.map((t) => [t.abbr, 0]))
  const weight = (g: Game) => 0.8 ** (last - g.week)
  let edge = 1.5
  for (let n = 0; n < 400; n++) {
    for (const { abbr } of TEAM_LIST) {
      let sum = 0, w = 0.15 // pulls thinly measured teams toward average
      for (const g of recent) {
        if (g.home === abbr) { sum += weight(g) * (g.spread! - edge + r[g.away]); w += weight(g) }
        if (g.away === abbr) { sum += weight(g) * (-g.spread! + edge + r[g.home]); w += weight(g) }
      }
      r[abbr] = sum / w
    }
    const total = recent.reduce((a, g) => a + weight(g), 0)
    edge = recent.reduce((a, g) => a + weight(g) * (g.spread! - r[g.home] + r[g.away]), 0) / total
  }
  const mean = Object.values(r).reduce((a, b) => a + b, 0) / 32
  const round = (x: number) => Math.round(x * 10) / 10
  return { ratings: Object.fromEntries(Object.entries(r).map(([t, x]) => [t, round(x - mean)])), homeEdge: round(edge) }
}

async function main() {
  let text: string
  if (args.file) text = readFileSync(args.file, 'utf8')
  else {
    const res = await fetch(SOURCE)
    if (!res.ok) throw new Error(`nflverse schedule: HTTP ${res.status}`)
    text = await res.text()
  }
  const rows = parseCsv(text).filter((r) => r.season === String(season))

  // Before the league sets Week 18 kickoffs, every game carries the same stand-in time.
  const last = rows.filter((r) => r.week === '18')
  const week18Unset = new Set(last.map((r) => r.gameday + r.gametime)).size === 1

  const games: Game[] = rows.map((r) => ({
    id: r.game_id,
    type: r.game_type as Game['type'],
    week: Number(r.week),
    kickoff: r.gametime && !(r.week === '18' && week18Unset) ? easternToIso(r.gameday, r.gametime) : r.gameday,
    away: r.away_team,
    home: r.home_team,
    awayScore: num(r.away_score),
    homeScore: num(r.home_score),
    spread: num(r.spread_line),
  })).sort((a, b) => a.week - b.week || (a.kickoff < b.kickoff ? -1 : a.kickoff > b.kickoff ? 1 : a.id < b.id ? -1 : 1))

  const regular = games.filter((g) => g.type === 'REG')
  if (regular.length !== 272) throw new Error(`Expected 272 regular-season games, got ${regular.length}. Leaving the data as it was.`)
  const known = new Set(TEAM_LIST.map((t) => t.abbr))
  for (const g of games) if (!known.has(g.home) || !known.has(g.away)) throw new Error(`Unknown team in ${g.id}`)

  const path = new URL('season.json', OUT)
  const before: SeasonData | null = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null
  if (before && !args.force && before.season === season && JSON.stringify(before.games) === JSON.stringify(games)) {
    console.log('No changes.')
    return
  }
  const played = (gs: Game[]) => gs.filter((g) => g.homeScore !== null).length
  if (before && !args.force && before.season === season && played(games) < played(before.games)) {
    throw new Error('The new file has fewer final scores than ours. Leaving the data as it was.')
  }

  const updatedAt = new Date().toISOString()
  const data: SeasonData = { season, updatedAt, games, ...rate(games) }

  const s = new Schedule(games)
  const done = playedPlayoffs(games)
  const week = regular.find((g) => g.homeScore === null)?.week ?? null
  // How much does winning or losing this week's game move the team's playoff chances?
  const split = Object.fromEntries(TEAM_LIST.map((t) => [t.abbr, { win: [0, 0], loss: [0, 0] }]))
  const thisWeek = s.games.flatMap((g, i) => (g.week === week && s.final[i] === -1 ? [i] : []))
  const decided = (...[round, home, away]: Parameters<typeof pairKey>) => done.get(pairKey(round, home, away)) ?? null
  const odds = simulate(s, s.final, data, decided, SIMS, 2026, ({ codes, seeds }) => {
    const field = new Set([...seeds.AFC, ...seeds.NFC])
    for (const i of thisWeek) {
      const { home, away } = s.games[i]
      for (const [t, won] of [[home, codes[i] === 0], [away, codes[i] === 1]] as const) {
        const x = split[t][won ? 'win' : 'loss']
        x[1]++
        if (field.has(t)) x[0]++
      }
    }
  })
  const round = (x: number) => Math.round(x * 1000) / 1000
  const outlooks = findOutlooks(s, week ?? 0)
  const paths = findPaths(s, outlooks)
  const teams = Object.fromEntries(TEAM_LIST.map(({ abbr }) => {
    const { win, loss } = split[abbr]
    return [abbr, {
      odds: Object.fromEntries(Object.entries(odds[abbr]).map(([k, v]) => [k, round(v)])),
      swing: win[1] && loss[1] ? { win: round(win[0] / win[1]), loss: round(loss[0] / loss[1]) } : null,
      ...outlooks[abbr],
      paths: paths[abbr],
    }]
  }))

  mkdirSync(OUT, { recursive: true })
  writeFileSync(path, `${JSON.stringify(data)}\n`)
  writeFileSync(new URL('outlook.json', OUT), `${JSON.stringify({ updatedAt, week, sims: SIMS, teams })}\n`)
  console.log(`Wrote ${games.length} games (${played(games)} final), week ${week}.`)
}

await main()
