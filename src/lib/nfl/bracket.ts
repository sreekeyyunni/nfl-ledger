/** The seven-team bracket. It reseeds: the top seed left always hosts the lowest seed left. */
import type { Conference } from '../teams.ts'
import type { Game } from './types.ts'

export type Round = 'WC' | 'DIV' | 'CON' | 'SB'
export const ROUNDS: readonly Round[] = ['WC', 'DIV', 'CON', 'SB']
export const ROUND_NAMES: Record<Round, string> = {
  WC: 'Wild card', DIV: 'Divisional', CON: 'Conference championship', SB: 'Super Bowl',
}

export interface Matchup {
  round: Round
  conf: Conference | null
  /** Higher seed. In the Super Bowl this is the AFC champion, on a neutral field. */
  home: string
  away: string
  winner: string | null
}

export interface Bracket {
  /** Seeds 1 to 7 per conference */
  seeds: Record<Conference, string[]>
  WC: Record<Conference, Matchup[]>
  /** Empty until all three wild-card games have a winner, because of reseeding */
  DIV: Record<Conference, Matchup[]>
  CON: Record<Conference, Matchup | null>
  SB: Matchup | null
  champion: string | null
}

export type Decide = (round: Round, home: string, away: string) => string | null

export function buildBracket(seeds: Record<Conference, string[]>, decide: Decide): Bracket {
  const play = (round: Round, conf: Conference | null, home: string, away: string): Matchup =>
    ({ round, conf, home, away, winner: decide(round, home, away) })
  const b: Bracket = {
    seeds, WC: { AFC: [], NFC: [] }, DIV: { AFC: [], NFC: [] }, CON: { AFC: null, NFC: null }, SB: null, champion: null,
  }
  for (const conf of ['AFC', 'NFC'] as const) {
    const s = seeds[conf]
    const bySeed = (x: string, y: string) => s.indexOf(x) - s.indexOf(y)
    b.WC[conf] = [[1, 6], [2, 5], [3, 4]].map(([h, a]) => play('WC', conf, s[h], s[a]))
    const left = b.WC[conf].map((m) => m.winner)
    if (left.some((t) => t === null)) continue
    const four = [s[0], ...(left as string[])].sort(bySeed)
    b.DIV[conf] = [play('DIV', conf, four[0], four[3]), play('DIV', conf, four[1], four[2])]
    const two = b.DIV[conf].map((m) => m.winner)
    if (two.some((t) => t === null)) continue
    const [h, a] = (two as string[]).sort(bySeed)
    b.CON[conf] = play('CON', conf, h, a)
  }
  const afc = b.CON.AFC?.winner, nfc = b.CON.NFC?.winner
  if (afc && nfc) {
    b.SB = play('SB', null, afc, nfc)
    b.champion = b.SB.winner
  }
  return b
}

/** Winners of playoff games already played, keyed by round and the two teams. */
export function playedPlayoffs(games: readonly Game[]): Map<string, string> {
  const out = new Map<string, string>()
  for (const g of games) {
    if (g.type === 'REG' || g.homeScore === null || g.awayScore === null) continue
    out.set(pairKey(g.type, g.home, g.away), g.homeScore > g.awayScore ? g.home : g.away)
  }
  return out
}

export const pairKey = (round: Round, a: string, b: string) => `${round}:${[a, b].sort().join('-')}`
