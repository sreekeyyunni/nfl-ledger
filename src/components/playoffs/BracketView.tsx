import { useFavoriteTeam } from '@/lib/theme'
import { TeamBadge } from '@/components'
import type { Bracket, Matchup, Round } from '@/lib/nfl/bracket'
import { percent } from '@/lib/nfl/outlook'
import { getTeam, type Conference } from '@/lib/teams'
import css from './BracketView.module.css'

interface Props {
  bracket: Bracket
  /** Makes the matchups pickable */
  onPick?: (round: Round, winner: string, loser: string) => void
  /** Real results can't be changed */
  isFinal?: (m: Matchup) => boolean
  /** Chance that the first team wins */
  chance?: (round: Round, home: string, away: string) => number
}

export function BracketView({ bracket, ...rest }: Props) {
  return (
    <div className={css.bracket}>
      {(['AFC', 'NFC'] as const).map((conf) => <ConferenceSide key={conf} conf={conf} bracket={bracket} {...rest} />)}
      <section className={css.final} aria-label="Super Bowl">
        <h4 className={css.round}>Super Bowl</h4>
        {bracket.SB
          ? <Game m={bracket.SB} bracket={bracket} {...rest} />
          : <p className={css.waiting}>AFC champion against NFC champion</p>}
      </section>
    </div>
  )
}

/** Sits under the seed, so long names keep their full width. */
function Star() {
  return <span className={css.star}><span aria-hidden="true">★</span><span className="visually-hidden"> your team</span></span>
}

function ConferenceSide({ conf, bracket, ...rest }: Props & { conf: Conference }) {
  const favorite = useFavoriteTeam()
  const top = getTeam(bracket.seeds[conf][0])
  return (
    <section className={`${css.side} ${css[conf]}`} aria-label={`${conf} bracket`}>
      <h3 className={css.conf}>{conf}</h3>
      <div className={css.column}>
        <h4 className={css.round}>Wild card</h4>
        <p className={css.bye} data-favorite={top.abbr === favorite}>
          <span className={css.seed}>1{top.abbr === favorite && <Star />}</span><TeamBadge team={top.abbr} /><span className={css.name}>{top.name}</span><span className={css.chance}>Bye</span>
        </p>
        {bracket.WC[conf].map((m) => <Game key={m.home} m={m} bracket={bracket} {...rest} />)}
      </div>
      <div className={css.column}>
        <h4 className={css.round}>Divisional</h4>
        {bracket.DIV[conf].length
          ? bracket.DIV[conf].map((m) => <Game key={m.home} m={m} bracket={bracket} {...rest} />)
          : <>
              <p className={css.waiting}>{top.name} host the lowest seed left</p>
              <p className={css.waiting}>The other two winners meet</p>
            </>}
      </div>
      <div className={css.column}>
        <h4 className={css.round}>{conf} title game</h4>
        {bracket.CON[conf]
          ? <Game m={bracket.CON[conf]} bracket={bracket} {...rest} />
          : <p className={css.waiting}>Divisional winners; the higher seed hosts</p>}
      </div>
    </section>
  )
}

function Game({ m, bracket, onPick, isFinal, chance }: Props & { m: Matchup }) {
  const favorite = useFavoriteTeam()
  const final = isFinal?.(m) ?? false
  const home = chance?.(m.round, m.home, m.away)
  const side = (team: string, other: string, p?: number) => {
    const t = getTeam(team)
    const won = m.winner === team
    const body = (
      <>
        <span className={css.seed}>{bracket.seeds[t.conf].indexOf(team) + 1}{team === favorite && <Star />}</span>
        <TeamBadge team={team} />
        <span className={css.name}>{t.name}</span>
        {won && <span className={css.chance}>✓<span className="visually-hidden"> wins</span></span>}
        {!m.winner && p !== undefined && <span className={`${css.chance} ${css.odds}`}>{percent(p)}</span>}
      </>
    )
    const className = `${css.team} ${team === favorite ? css.favorite : ''} ${won ? css.won : m.winner ? css.lost : ''}`
    return onPick && !final
      ? <button type="button" className={className} aria-pressed={won} onClick={() => onPick(m.round, team, other)}>{body}</button>
      : <div className={className}>{body}</div>
  }
  return (
    <div className={css.game}>
      {side(m.away, m.home, home === undefined ? undefined : 1 - home)}
      {side(m.home, m.away, home)}
    </div>
  )
}
