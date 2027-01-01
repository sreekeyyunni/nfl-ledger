import type { CSSProperties } from 'react'
import { getTeam } from '@/lib/teams'
import type { Game } from '@/lib/nfl/types'
import { useData } from '@/lib/useData'
import { coverArt, type Art, type CoverData } from './coverArt'
import css from './home.module.css'

/** A real photo first, then our drawn portrait, then the team's city print. */
function Portrait({ team, art }: { team: string; art?: Art }) {
  const t = getTeam(team)
  return (
    <div className={`${css.portrait} ${art?.photo ? css.photo : ''}`} style={{ '--primary': t.color, '--secondary': t.color2 } as CSSProperties}>
      <img src={`${import.meta.env.BASE_URL}${art?.src ?? `covers/${team}.webp`}`} width="304" height="304" alt="" />
    </div>
  )
}

/** The two teams in a game, side by side, with who is pictured and the photo credits. */
export function Showdown({ game }: { game: Game }) {
  const cover = useData<CoverData>('cover')
  const stars = (cover.status === 'ready' && cover.data.games[game.id]) || {}
  const art = [game.away, game.home].map((team) => ({ team, art: coverArt(team, stars[team]) }))
  const shown = art.flatMap((a) => a.art ?? [])
  const photos = shown.flatMap((a) => a.photo ?? [])
  return (
    <figure className={css.showdown}>
      <div className={css.print}>{art.map((a) => <Portrait key={a.team} {...a} />)}</div>
      {shown.length > 0 && (
        <figcaption>
          {shown.map((a) => a.name).join(' and ')}
          {photos.length > 0 && <>. {photos.length > 1 ? 'Photos' : 'Photo'}: {photos.map((p, i) => (
            <span key={p.source}>{i > 0 && '; '}<a href={p.source}>{p.by}</a>, <a href={p.licenseUrl}>{p.license}</a> (cropped)</span>
          ))}</>}
        </figcaption>
      )}
    </figure>
  )
}
