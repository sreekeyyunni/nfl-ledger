import type { CSSProperties } from 'react'
import { kickoffLabel } from '@/lib/nfl/kickoff'
import type { Game } from '@/lib/nfl/types'
import { getTeam } from '@/lib/teams'
import { useFavoriteTeam } from '@/lib/theme'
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

export function Showdown({ games, featured }: { games: Game[]; featured?: Game }) {
  const cover = useData<CoverData>('cover')
  const favorite = useFavoriteTeam()
  const upcoming = games.filter(g => g.homeScore === null).sort((a, b) =>
    a.week - b.week || a.kickoff.localeCompare(b.kickoff))
  const game = favorite
    ? upcoming.find(g => g.home === favorite || g.away === favorite)
    : featured ?? upcoming[0]
  const left = favorite ?? game?.away
  const right = game && (game.home === left ? game.away : game.home)
  if (!left) return <img className={css.fallback} src={`${import.meta.env.BASE_URL}covers/road.webp`} alt="" />
  const stars = (game && cover.status === 'ready' && cover.data.games[game.id]) || {}
  const leftArt = coverArt(left, stars[left])
  const rightArt = right ? coverArt(right, stars[right]) : undefined
  const shown = [leftArt, rightArt].filter((a) => a !== undefined)
  const photos = shown.flatMap((a) => a.photo ? [a.photo] : [])
  return (
    <figure className={css.showdown}>
      <div className={css.print}>
        <Portrait team={left} art={leftArt} />
        {right && <Portrait team={right} art={rightArt} />}
      </div>
      <figcaption>
        {favorite && game && <span className={css.yours}>Your team’s next game</span>}
        <strong>{getTeam(left).name}{right && ` ${left === game?.away ? 'at' : 'vs.'} ${getTeam(right).name}`}</strong>
        {game && <span>{kickoffLabel(game.kickoff)}</span>}
        {shown.length > 0 && <span className={css.pictured}>Pictured: {shown.map((a) => a.name).join(' and ')}</span>}
        {photos.length > 0 && (
          <span className={css.pictured}>
            {photos.length > 1 ? 'Photos' : 'Photo'}: {photos.map((p, i) => (
              <span key={p.source}>{i > 0 && '; '}<a href={p.source}>{p.by}</a>, <a href={p.licenseUrl}>{p.license}</a> (cropped)</span>
            ))}
          </span>
        )}
      </figcaption>
    </figure>
  )
}
