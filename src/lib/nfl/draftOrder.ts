/**
 * The order of the first 18 picks: the clubs that miss the playoffs, worst record first.
 * Rules: https://www.nfl.com/standings/tie-breaking-procedures ("selection meeting")
 *
 * Equal records go to the club that played the easier schedule. Only if that is equal too do the
 * playoff tiebreakers come in, and then the club that loses the tie picks first.
 */
import { getTeam, TEAM_LIST } from '../teams.ts'
import { breakTie, Table, type Schedule, type seedFast } from './seeding.ts'

export interface Slot {
  team: string
  w: number
  l: number
  t: number
  /** Combined win percentage of every opponent on the schedule, played or not */
  sos: number
}

const ABBR = TEAM_LIST.map((t) => t.abbr)
const CONF = TEAM_LIST.map((t) => t.conf)
const DIV = TEAM_LIST.map((t) => `${t.conf} ${t.div}`)

function scheduleStrength(tb: Table, team: number): number {
  let points = 0, games = 0
  for (const i of tb.s.byTeam[team]) {
    const opp = tb.s.home[i] === team ? tb.s.away[i] : tb.s.home[i]
    points += tb.w[opp] + tb.t[opp] / 2
    games += tb.w[opp] + tb.l[opp] + tb.t[opp]
  }
  return games ? points / games : 0
}

/** The club that finishes last among clubs level on record and schedule. */
function lowest(tb: Table, tied: number[]): number {
  const last = (teams: number[], kind: Parameters<typeof breakTie>[2]) => {
    const left = [...teams]
    while (left.length > 1) left.splice(left.indexOf(breakTie(tb, left, kind).winner), 1)
    return left[0]
  }
  const by = (teams: number[], key: string[]) => [...new Set(teams.map((t) => key[t]))].map((k) => teams.filter((t) => key[t] === k))
  const perDivision = by(tied, DIV).map((ts) => last(ts, 'division'))
  const perConference = by(perDivision, CONF).map((ts) => last(ts, 'wild card'))
  return last(perConference, 'interconference')
}

export function draftOrder(s: Schedule, codes: Int8Array, seeds: ReturnType<typeof seedFast>): Slot[] {
  const tb = new Table(s, codes)
  const field = new Set([...seeds.AFC, ...seeds.NFC])
  const clubs = ABBR.flatMap((a, i) => (field.has(a) ? [] : [{ i, sos: scheduleStrength(tb, i) }]))
  const level = (a: number, b: number) => Math.abs(a - b) < 1e-9
  const order: Slot[] = []
  while (clubs.length) {
    const pct = Math.min(...clubs.map((c) => tb.pct[c.i]))
    const worst = clubs.filter((c) => level(tb.pct[c.i], pct))
    const sos = Math.min(...worst.map((c) => c.sos))
    const tied = worst.filter((c) => level(c.sos, sos)).map((c) => c.i)
    const i = tied.length > 1 ? lowest(tb, tied) : tied[0]
    clubs.splice(clubs.findIndex((c) => c.i === i), 1)
    order.push({ team: getTeam(ABBR[i]).abbr, w: tb.w[i], l: tb.l[i], t: tb.t[i], sos })
  }
  return order
}
