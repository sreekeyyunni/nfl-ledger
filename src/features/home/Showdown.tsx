import type { CSSProperties } from 'react'
import { kickoffLabel } from '@/lib/nfl/kickoff'
import type { PlayerData } from '@/features/players'
import type { Game } from '@/lib/nfl/types'
import { getTeam } from '@/lib/teams'
import { useFavoriteTeam } from '@/lib/theme'
import { coverStar, type Star } from './coverStar'
import css from './home.module.css'

/** A star from the team when one is available, otherwise the team's city print. */
function Portrait({ team, star }: { team: string; star?: Star }) {
  const t = getTeam(team)
  return (
    <div className={css.portrait} style={{ '--primary': t.color, '--secondary': t.color2 } as CSSProperties}>
      <img src={`${import.meta.env.BASE_URL}${star ? `players/${star.id}` : `covers/${team}`}.webp`} width="304" height="304" alt="" />
    </div>
  )
}

export function Showdown({ games, featured, players, injured }: {
  games: Game[]; featured?: Game; players: PlayerData | null; injured: (gameId: string) => string[]
}) {
  const favorite = useFavoriteTeam()
  const upcoming = games.filter(g => g.homeScore === null).sort((a, b) =>
    a.week - b.week || a.kickoff.localeCompare(b.kickoff))
  const game = favorite
    ? upcoming.find(g => g.home === favorite || g.away === favorite)
    : featured ?? upcoming[0]
  const left = favorite ?? game?.away
  const right = game && (game.home === left ? game.away : game.home)
  if (!left) return <img className={css.fallback} src={`${import.meta.env.BASE_URL}covers/road.webp`} alt="" />
  const out = game ? injured(game.id) : []
  const leftStar = coverStar(left, game, players, out)
  const rightStar = right ? coverStar(right, game, players, out) : undefined
  const names = [leftStar, rightStar].flatMap((s) => s ? [s.name] : [])
  return (
    <figure className={css.showdown}>
      <div className={css.print}>
        <Portrait team={left} star={leftStar} />
        {right && <Portrait team={right} star={rightStar} />}
      </div>
      <figcaption>
        {favorite && game && <span className={css.yours}>Your team’s next game</span>}
        <strong>{getTeam(left).name}{right && ` ${left === game?.away ? 'at' : 'vs.'} ${getTeam(right).name}`}</strong>
        {game && <span>{kickoffLabel(game.kickoff)}</span>}
        {names.length > 0 && <span className={css.pictured}>Pictured: {names.join(' and ')}</span>}
      </figcaption>
    </figure>
  )
}
