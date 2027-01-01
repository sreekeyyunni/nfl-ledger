import { Card, DataNotice, Page, TeamBadge, UpdatedThrough } from '@/components'
import { getTeam } from '@/lib/teams'
import { useData } from '@/lib/useData'
import { ordinal } from '@/features/previews/format'
import css from './FilmRoom.module.css'

interface Play {
  playId: number
  second: number
  quarter: number
  clock: string
  attack: string
  defend: string
  score: string
  down: number
  distance: number
  players: string[]
  result: string
  offense: string
  defense: string
  why: string
  confidence: 'high' | 'medium' | 'low'
}

interface Film {
  video: string
  game: string
  title: string
  summary: string
  plays: Play[]
}

interface Focus {
  matchup: string
  video: string
  playId: number
  hook: string
}

type Snapshot = { updatedAt: string; films: Film[]; focus: Focus[] }
const timestamp = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const name = (team: string) => getTeam(team).name

function WatchList({ data }: { data: Snapshot }) {
  return (
    <section className={css.watch} aria-label="Matchups to watch">
      {data.focus.map(item => {
        const [season, week, away, home] = item.matchup.split('_')
        const film = data.films.find(f => f.video === item.video)
        const clip = film?.plays.find(p => p.playId === item.playId)
        if (!film || !clip) return null
        return (
          <Card key={item.matchup} className={css.focus}>
            <p className={css.eyebrow}>{season} · Week {week}</p>
            <h2>{name(away)} at {name(home)}</h2>
            <p>{item.hook}</p>
            <a href={`#snap-${item.video}-${item.playId}`}>
              {clip.attack} vs. {clip.defend} · {timestamp(clip.second)} ↓
            </a>
          </Card>
        )
      })}
    </section>
  )
}

function Clip({ play: p, url }: { play: Play; url: string }) {
  const time = timestamp(p.second)
  return (
    <Card className={css.clip}>
      <div className={css.line}>
        <a className="button button--primary" href={`${url}&t=${p.second}s`}
          aria-label={`Watch ${p.attack} ${p.result} at ${time} on YouTube`}>
          <span aria-hidden>▶︎</span> {time}
        </a>
        <span className={css.meta}>{p.quarter === 5 ? 'OT' : `Q${p.quarter}`} · {p.clock} · {ordinal(p.down)} &amp; {p.distance}</span>
      </div>
      <div>
        <h3>{p.result}</h3>
        <p className={css.meta}>{p.attack} {p.score} {p.defend} before snap</p>
        <p>{p.players.map(n => n.replace('.', '. ')).join(' → ')}</p>
      </div>
      <dl>
        <dt>{p.attack} offense</dt><dd>{p.offense}</dd>
        <dt>{p.defend} defense</dt><dd>{p.defense}</dd>
        <dt>Why it happened</dt><dd>{p.why}</dd>
      </dl>
      <p className={css.confidence}>Film read · {p.confidence} confidence</p>
    </Card>
  )
}

function Breakdown({ film }: { film: Film }) {
  const [year, , away, home] = film.game.split('_')
  const url = `https://www.youtube.com/watch?v=${film.video}`
  return (
    <article className={css.film}>
      <header className={css.header}>
        <div>
          <p className={css.eyebrow}>{year} season · {film.title}</p>
          <h2 className={css.line}>
            <span><TeamBadge team={away} /> {name(away)}</span>
            <span>vs.</span>
            <span><TeamBadge team={home} /> {name(home)}</span>
          </h2>
          <p>{film.summary}</p>
        </div>
        <a className="button" href={url}>Watch NFL highlights ↗</a>
      </header>
      <ol className={css.clips}>
        {film.plays.map(play => <li key={play.playId} id={`snap-${film.video}-${play.playId}`} tabIndex={-1}><Clip play={play} url={url} /></li>)}
      </ol>
    </article>
  )
}

export function FilmRoomPage() {
  const state = useData<Snapshot>('film-room')
  return (
    <Page title="Film Room" intro="Week 17’s three biggest matchups by playoff impact, paired with plays from two classic playoff games.">
      <p className={css.notice}>AI film notes, may contain mistakes</p>
      {state.status !== 'ready' ? <DataNotice status={state.status} what="film notes" />
        : !state.data?.films?.length ? <p className="notice" role="status">No film breakdowns are available this week.</p>
        : <>
          <WatchList data={state.data} />
          {state.data.films.map(film => <Breakdown key={film.video} film={film} />)}
          <p className={css.meta}>Timestamps open the NFL’s original YouTube videos. Scores, downs and results come from nflverse. Confidence describes the AI’s interpretation of the footage.</p>
          <UpdatedThrough at={state.data.updatedAt} source="nflverse · NFL on YouTube" />
        </>}
    </Page>
  )
}
