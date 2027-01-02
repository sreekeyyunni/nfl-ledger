import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { TeamBadge } from '@/components'
import { formatRecord, recapHeadline, roundName, type Record3 } from '@/features/previews/format'
import { percent, status, type OutlookData } from '@/lib/nfl/outlook'
import type { Game, SeasonData } from '@/lib/nfl/types'
import { getTeam, textOn } from '@/lib/teams'
import { useFavoriteTeam } from '@/lib/theme'
import { useData } from '@/lib/useData'
import { coverArt } from './coverArt'
import css from './home.module.css'
import { lastNight } from './nextDay'
import { useNow } from './NextMatchups'

/** The parts of a recap in previews.json shown here */
interface Recap {
  id: string; overtime: boolean; comeback: number; story: string | null
  /** The biggest box score on the winning team. Null until the play-by-play is in. */
  star: Star | null
}
interface Star { id: string; name: string; team: string; pos: string; stats: { value: string; label: string }[] }

/** Nights with more games than this get one short entry each */
const FEW = 3
const SIDES = ['away', 'home'] as const
const nick = (team: string) => getTeam(team).name

/** What happened the last time anyone played: see lastNight for when it shows. */
export function LastNight({ season, outlook }: { season: SeasonData; outlook: OutlookData | null }) {
  const now = useNow()
  const favorite = useFavoriteTeam()
  const previews = useData<{ recaps: Recap[] }>('previews')
  const films = useData<{ films: { game: string }[] }>('film-room')
  const night = lastNight(season.games, now)
  // Without recaps we still have the scores
  if (!night || previews.status === 'loading') return null
  const recaps = new Map(previews.status === 'ready' ? previews.data.recaps.map((r) => [r.id, r]) : [])
  const plays = (g: Game) => g.away === favorite || g.home === favorite
  const games = [...night.games].sort((a, b) => Number(plays(b)) - Number(plays(a)))
  const few = games.length <= FEW
  const filmed = films.status === 'ready' && games.some((g) => films.data.films.some((f) => f.game === g.id))
  return (
    <section className={css.section}>
      <h2>{night.title}</h2>
      <ul className={few ? css.night : css.nights}>
        {games.map((g) => few
          ? <Told key={g.id} g={g} recap={recaps.get(g.id)} season={season} outlook={outlook} />
          : <Brief key={g.id} g={g} recap={recaps.get(g.id)} />)}
      </ul>
      <p className={css.links}><Link to="/previews?view=results">{games.length > 1 ? 'Read the full recaps' : 'Read the full recap'}</Link>{filmed && <Link to="/film-room">Watch the film breakdown</Link>}<Link to="/picture">See the playoff picture now</Link></p>
    </section>
  )
}

const headline = (g: Game, recap?: Recap) => recapHeadline({
  away: g.away, home: g.home, awayScore: g.awayScore!, homeScore: g.homeScore!,
  overtime: recap?.overtime ?? false, comeback: recap?.comeback ?? 0,
})

function Score({ g }: { g: Game }) {
  return SIDES.map((side) => (
    <p key={side} className={css.team} data-lost={side === 'away' ? g.awayScore! < g.homeScore! : g.homeScore! < g.awayScore!}>
      <TeamBadge team={g[side]} size="lg" /> <span>{nick(g[side])}</span> <b>{side === 'away' ? g.awayScore : g.homeScore}</b>
    </p>
  ))
}

function Told({ g, recap, season, outlook }: { g: Game; recap?: Recap; season: SeasonData; outlook: OutlookData | null }) {
  const after = g.type === 'REG' ? SIDES.flatMap((side) => standing(g[side], season, outlook) ?? []) : playoff(g)
  return (
    <li>
      {recap?.star && <KeyPlayer star={recap.star} />}
      <div className={css.score}>
        <p className={css.when}>Final{recap?.overtime && ', overtime'}</p>
        <Score g={g} />
        {after.map((line) => <p key={line} className={css.quiet}>{line}</p>)}
      </div>
      <div className={css.story}>
        <h3>{headline(g, recap)}</h3>
        {recap?.story && <p>{recap.story}</p>}
        {!recap?.star && <p className={css.quiet}>The full recap follows when the play-by-play is in, usually the next morning.</p>}
      </div>
    </li>
  )
}

/** A real photo first, then our drawn portrait, then the team's city print, in the team's colors. */
function Picture({ star }: { star: Star }) {
  const art = coverArt(star.team, [star])
  const t = getTeam(star.team)
  const style = { '--primary': t.color, '--secondary': t.color2 } as CSSProperties
  return <div className={`${css.portrait} ${art ? css.photo : ''}`} style={style}><img src={`${import.meta.env.BASE_URL}${art?.src ?? `covers/${star.team}.webp`}`} width="408" height="408" alt="" loading="lazy" /></div>
}

function KeyPlayer({ star }: { star: Star }) {
  const t = getTeam(star.team)
  const photo = coverArt(star.team, [star])?.photo
  return (
    <figure className={css.star} style={{ '--team': t.color, '--team-2': t.color2, '--on-team': textOn(t.color) } as CSSProperties}>
      <div className={css.poster}>
        <Picture star={star} />
        <div>
          <p>Key player</p>
          <p className={css.starName}>{star.name}</p>
          <p>{t.name} {star.pos}</p>
          <ul>{star.stats.map((s) => <li key={s.label}><b>{s.value}</b> {s.label}</li>)}</ul>
        </div>
      </div>
      {photo && <figcaption>Photo: <a href={photo.source}>{photo.by}</a>, <a href={photo.licenseUrl}>{photo.license}</a> (cropped)</figcaption>}
    </figure>
  )
}

function Brief({ g, recap }: { g: Game; recap?: Recap }) {
  const photo = recap?.star && coverArt(recap.star.team, [recap.star])?.photo
  return (
    <li>
      <h3>{headline(g, recap)}</h3>
      {recap?.star && (
        <div className={css.starLine}>
          <Picture star={recap.star} />
          <p><b>{recap.star.name}</b><br />{recap.star.stats.map((s) => `${s.value} ${s.label}`).join(', ')}</p>
        </div>
      )}
      {photo && <p className={css.credit}>Photo: <a href={photo.source}>{photo.by}</a>, <a href={photo.licenseUrl}>{photo.license}</a> (cropped)</p>}
    </li>
  )
}

/** "Bengals (11-5): won the AFC North" */
function standing(team: string, season: SeasonData, outlook: OutlookData | null): string | null {
  const o = outlook?.teams[team]
  if (!o) return null
  const record: Record3 = [0, 0, 0]
  for (const g of season.games) {
    if (g.type !== 'REG' || g.homeScore === null || g.awayScore === null || (g.home !== team && g.away !== team)) continue
    const diff = (g.homeScore - g.awayScore) * (g.home === team ? 1 : -1)
    record[diff > 0 ? 0 : diff < 0 ? 1 : 2]++
  }
  const s = status(team, o)
  const text = s === 'Out' ? 'out of the playoff race'
    : s ? s[0].toLowerCase() + s.slice(1).replace(/^on /, 'on the ')
      : `make the playoffs in ${percent(o.odds.berth)} of our simulations`
  return `${nick(team)} (${formatRecord(record)}): ${text}`
}

function playoff(g: Game): string[] {
  const [winner, loser] = g.homeScore! > g.awayScore! ? [g.home, g.away] : [g.away, g.home]
  if (g.type === 'SB') return [`The ${nick(winner)} are champions.`]
  const next = { WC: 'DIV', DIV: 'CON', CON: 'SB' }[g.type as 'WC' | 'DIV' | 'CON']
  const round = roundName(next, g.week + 1)
  return [`The ${nick(winner)} go on to the ${round === 'Super Bowl' ? round : round.toLowerCase()}. The ${nick(loser)} are out.`]
}
