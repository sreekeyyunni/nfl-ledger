import type { CSSProperties } from 'react'
import { kickoffLabel } from '@/lib/nfl/kickoff'
import type { Game } from '@/lib/nfl/types'
import { getTeam } from '@/lib/teams'
import { useFavoriteTeam } from '@/lib/theme'
import css from './home.module.css'

function Portrait({ team }: { team: string }) {
  const t = getTeam(team)
  return (
    <div className={css.portrait} style={{ '--primary': t.color, '--secondary': t.color2 } as CSSProperties}>
      <img src={`${import.meta.env.BASE_URL}covers/${team}.webp`} width="304" height="304" alt="" />
    </div>
  )
}

export function Showdown({ games, featured }: { games: Game[]; featured?: Game }) {
  const favorite = useFavoriteTeam()
  const upcoming = games.filter(g => g.homeScore === null).sort((a, b) =>
    a.week - b.week || a.kickoff.localeCompare(b.kickoff))
  const game = favorite
    ? upcoming.find(g => g.home === favorite || g.away === favorite)
    : featured ?? upcoming[0]
  const left = favorite ?? game?.away
  const right = game && (game.home === left ? game.away : game.home)
  if (!left) return <img className={css.fallback} src={`${import.meta.env.BASE_URL}covers/road.webp`} alt="" />
  return (
    <figure className={css.showdown}>
      <div className={css.print}>
        <Portrait team={left} />
        {right && <Portrait team={right} />}
      </div>
      <figcaption>
        {favorite && game && <span className={css.yours}>Your team’s next game</span>}
        <strong>{getTeam(left).name}{right && ` ${left === game?.away ? 'at' : 'vs.'} ${getTeam(right).name}`}</strong>
        {game && <span>{kickoffLabel(game.kickoff)}</span>}
      </figcaption>
    </figure>
  )
}
