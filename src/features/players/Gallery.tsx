import type { Status } from '@/features/previews/StatusTag'
import { useRef, useState, type CSSProperties } from 'react'
import { getTeam, textOn, type Conference } from '@/lib/teams'
import { useFavoriteTeam } from '@/lib/theme'
import { printRank, source } from './prints'
import css from './Gallery.module.css'

type Player = { id: string; name: string; pos: string; status: Status | null }
type Props = { teams: { team: string; players: Player[] }[]; conf: 'All' | Conference }

export function Portrait({ id }: { id: string }) {
  const [failed, setFailed] = useState(false)
  return failed ? null : <img loading="lazy" width="400" height="400" alt=""
    src={`${import.meta.env.BASE_URL}players/${id}.webp`} onError={() => setFailed(true)} />
}

export function Gallery({ teams, conf }: Props) {
  const favorite = useFavoriteTeam()
  const rail = useRef<HTMLUListElement>(null)
  const stars = teams.flatMap(({ team, players }) => {
    if (conf !== 'All' && getTeam(team).conf !== conf) return []
    return players.flatMap(p => {
      const rank = printRank(p.id, team)
      return rank ? [{ ...p, team, rank }] : []
    })
  }).sort((a, b) => Number(b.team === favorite) - Number(a.team === favorite) || a.rank - b.rank)
  if (!stars.length) return null

  function move(direction: number) {
    const list = rail.current
    if (!list) return
    const end = list.scrollWidth - list.clientWidth
    if (direction > 0 && list.scrollLeft >= end - 1) list.scrollLeft = 0
    else if (direction < 0 && list.scrollLeft <= 1) list.scrollLeft = end
    else list.scrollBy({ left: direction * list.clientWidth * .8 })
  }

  return (
    <section className={css.gallery} aria-label="NFL Top 100 portraits">
      <div className={css.heading}>
        <h2>Stars in the playoff race</h2>
        <button type="button" className="button" aria-label="Previous portraits" onClick={() => move(-1)}>←</button>
        <button type="button" className="button" aria-label="Next portraits" onClick={() => move(1)}>→</button>
      </div>
      <p>Players voted for the <a href={source}>2026 NFL Top 100</a> released Sept. 3. Select an illustrated card for season stats and availability.</p>
      <ul className={css.rail} ref={rail} key={conf + favorite}>
        {stars.map(p => {
          const { color, color2 } = getTeam(p.team)
          const style = { '--jersey': color, '--stripe': color2, '--letter': textOn(color) } as CSSProperties
          return (
            <li key={p.id} style={style}>
              <a href={`#player-${p.id}`}>
                <div className={css.art}><Portrait id={p.id} /><b>#{p.rank}</b></div>
                <strong>{p.name}</strong>
                <span className={css.meta}>{p.team} · {p.pos}{p.status && ` · ${p.status.status}`}</span>
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
