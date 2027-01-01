/** Turns the numbers into the brief at the top of the page: one headline and up to three lines. */
import { getTeam, TEAM_LIST } from '../../lib/teams.ts'
import { undecided, type Goal, type GameStakes, type Stakes } from './stakes.ts'

/** Simulated chances are never certainties, so they stop short of 0% and 100%. */
export function pct(p: number): string {
  if (p < 0.01) return '<1%'
  if (p > 0.99) return '>99%'
  return `${Math.round(p * 100)}%`
}

const nick = (t: string) => getTeam(t).name
const division = (t: string) => `${getTeam(t).conf} ${getTeam(t).div}`

export function goalText(goal: Goal, team: string): string {
  return goal === 'berth' ? 'Make the playoffs' : goal === 'division' ? `Win the ${division(team)}` : `Take the ${getTeam(team).conf} No. 1 seed`
}

/** The most important thing a game can settle, or null when it only shuffles the order. */
export function mainGoal(g: GameStakes): Goal | null {
  return (['berth', 'division', 'top'] as const).find((goal) => g.decides[goal] >= 0.01) ?? null
}

const SETTLES: Record<Goal, string> = { berth: 'a playoff spot', division: 'a division', top: 'a No. 1 seed' }

export function settles(g: GameStakes): string {
  const goal = mainGoal(g)
  return goal ? `Settles ${SETTLES[goal]} in ${pct(g.decides[goal])} of finishes` : `Moves the seeds around in ${pct(g.matters)} of finishes`
}

export function writeBrief(s: Stakes): { headline: string; lines: string[] } {
  const top = s.games[0]
  if (!top || top.matters < 0.01) return { headline: `Nothing left to settle in Week ${s.week}`, lines: [] }
  const { away, home } = top.game
  const lines: string[] = []

  const swing = [...top.own].sort((a, b) => (b.win - b.loss) - (a.win - a.loss))[0]
  lines.push(`It ${settles(top).replace(/^./, (c) => c.toLowerCase())}.`
    + (swing ? ` The ${nick(swing.team)} ${goalText(swing.goal, swing.team).replace(/^./, (c) => c.toLowerCase())} ${pct(swing.win)} of the time with a win and ${pct(swing.loss)} with a loss.` : ''))

  for (const conf of ['AFC', 'NFC'] as const) {
    const race = TEAM_LIST.filter((t) => t.conf === conf && undecided(s.chances[t.abbr].top))
      .sort((a, b) => s.chances[b.abbr].top - s.chances[a.abbr].top)
    const lead = race[0] && s.chances[race[0].abbr].top
    if (race.length > 1 && lead < 0.97) {
      lines.push(`The ${conf} No. 1 seed is open. The ${race[0].name} get it ${pct(lead)} of the time, and the ${race[1].name} are next at ${pct(s.chances[race[1].abbr].top)}.`)
    }
  }

  const open = new Map<string, string[]>()
  for (const t of TEAM_LIST) {
    const c = s.chances[t.abbr].division
    if (c >= 0.03 && c <= 0.97) open.set(division(t.abbr), [...(open.get(division(t.abbr)) ?? []), t.abbr])
  }
  // Only divisions the last week can still swing
  const live = [...open].filter(([, teams]) => teams.length > 1 && s.games.some((g) => g.own.some((o) => o.goal === 'division' && teams.includes(o.team))))
  for (const [name, teams] of live) {
    const list = teams.sort((a, b) => s.chances[b].division - s.chances[a].division).map((t) => `${nick(t)} ${pct(s.chances[t].division)}`)
    lines.push(`The ${name} isn't settled: ${list.join(', ')}.`)
  }

  return { headline: `${nick(away)} at ${nick(home)} is the biggest game of Week ${s.week}`, lines: lines.slice(0, 3) }
}
