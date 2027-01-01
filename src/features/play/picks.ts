import { useCallback, useEffect, useState } from 'react'
import type { Round } from '@/lib/nfl/bracket'
import type { Game, Outcome } from '@/lib/nfl/types'
import { TEAMS } from '@/lib/teams'

/** Winners by round. A pick holds as long as that team still plays in that round. */
export type BracketPicks = Record<Round, string[]>
export interface PlayState { games: Record<string, Outcome>; bracket: BracketPicks }

export const empty = (): PlayState => ({ games: {}, bracket: { WC: [], DIV: [], CON: [], SB: [] } })

const ROUND_KEYS: Round[] = ['WC', 'DIV', 'CON', 'SB']

/** The last two weeks, in an order that doesn't change when kickoffs move, so shared links stay good. */
export function pickable(games: readonly Game[]): Game[] {
  return games.filter((g) => g.type === 'REG' && g.week >= 17).sort((a, b) => a.week - b.week || (a.id < b.id ? -1 : 1))
}

export function encode(state: PlayState, games: readonly Game[]): string {
  const g = pickable(games).map((x) => state.games[x.id] ?? '-').join('')
  const b = ROUND_KEYS.map((r) => state.bracket[r].join('.')).join('_')
  return new URLSearchParams({ g, b }).toString()
}

export function decode(search: string, games: readonly Game[]): PlayState | null {
  const params = new URLSearchParams(search)
  const g = params.get('g')
  const list = pickable(games)
  if (!g || g.length !== list.length || /[^HAT-]/.test(g)) return null
  const state = empty()
  list.forEach((x, i) => { if (g[i] !== '-') state.games[x.id] = g[i] as Outcome })
  const rounds = (params.get('b') ?? '').split('_')
  ROUND_KEYS.forEach((r, i) => { state.bracket[r] = (rounds[i] ?? '').split('.').filter((t) => t in TEAMS) })
  return state
}

const storageKey = (season: number) => `cover-zero:picks:${season}`

function load(season: number, games: readonly Game[]): PlayState {
  try {
    return decode(localStorage.getItem(storageKey(season)) ?? '', games) ?? empty()
  } catch {
    return empty()
  }
}

/** Your picks, kept in this browser. */
export function useSavedPicks(season: number, games: readonly Game[]) {
  const [state, setState] = useState(() => load(season, games))
  useEffect(() => {
    try { localStorage.setItem(storageKey(season), encode(state, games)) } catch { /* private mode: picks last until the tab closes */ }
  }, [state, season, games])
  const pickGame = useCallback((id: string, o: Outcome) => setState((s) => {
    const games = { ...s.games }
    if (games[id] === o) delete games[id]
    else games[id] = o
    return { ...s, games }
  }), [])
  const pickWinner = useCallback((round: Round, winner: string, loser: string) => setState((s) => {
    const rest = s.bracket[round].filter((t) => t !== winner && t !== loser)
    const undo = s.bracket[round].includes(winner)
    return { ...s, bracket: { ...s.bracket, [round]: undo ? rest : [...rest, winner] } }
  }), [])
  return { state, setState, pickGame, pickWinner }
}
