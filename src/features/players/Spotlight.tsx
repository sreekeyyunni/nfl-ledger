import { useData } from '@/lib/useData'
import type { PlayerData } from './index'
import { Portrait } from './Gallery'
import { printRank } from './prints'
import css from './Gallery.module.css'

/** Only pair players from the same preview week with no availability flags. */
export function Spotlight({ away, home, week, injuries }: {
  away: string; home: string; week: number; injuries: { name: string }[]
}) {
  const state = useData<PlayerData>('players')
  if (state.status !== 'ready' || state.data.week !== week) return null
  const eligible = (team: string, positions: string[]) =>
    state.data.teams.find(t => t.team === team)?.players.find(p =>
      positions.includes(p.pos) && printRank(p.id, team) && p.stats.length && !p.status &&
      !injuries.some(i => i.name === p.name))

  for (const [attack, defense] of [[away, home], [home, away]]) {
    const qb = eligible(attack, ['QB'])
    const defender = eligible(defense, ['DL', 'LB', 'DB'])
    if (!qb || !defender) continue
    return (
      <div>
        <h4>{attack} passing game vs. {defense} defense</h4>
        <div className={css.pair}>
          {[qb, defender].map(p => (
            <div key={p.id}>
              <Portrait id={p.id} />
              <b>{p.name}</b> · {p.pos}
              <p>{p.stats[0].label} · {p.stats[0].value.toLocaleString()}</p>
            </div>
          ))}
        </div>
      </div>
    )
  }
  return null
}
