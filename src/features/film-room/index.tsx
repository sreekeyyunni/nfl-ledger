import { Card, DataNotice, Page, TeamBadge, UpdatedThrough } from '@/components'
import { getTeam } from '@/lib/teams'
import { useData } from '@/lib/useData'
import { ordinal } from '@/features/previews/format'
import { Definition, Explain, Guide } from '@/features/style-lab/Concept'
import { mentioned, terms } from '@/features/style-lab/concepts'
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
  matchup: string
  hook: string
  plays: Play[]
}

type Snapshot = { updatedAt: string; films: Film[] }
const timestamp = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const name = (team: string) => getTeam(team).name

function Clip({ play: p, url }: { play: Play; url: string }) {
  const time = timestamp(p.second)
  const text = [p.offense, p.defense, p.why].join(' ')
  const examples = mentioned(text)
  const vocabulary = terms.filter(([, pattern]) => pattern.test(text))
  return (
    <Card className={css.clip}>
      <div className={css.line}>
        <a className="button button--primary" href={`${url}&t=${p.second}s`}
          aria-label={`Watch ${p.attack} ${p.result} at ${time} on YouTube`}>
          <span aria-hidden>▶</span> {time}
        </a>
        <span className={css.meta}>{p.quarter === 5 ? 'OT' : `Q${p.quarter}`} · {p.clock.replace(/^0/, '')} · {ordinal(p.down)} &amp; {p.distance}</span>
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
      {(examples.length > 0 || vocabulary.length > 0) && <div>
        <h4>Terms in these notes</h4>
        {examples.map(topic => <Explain key={topic} topic={topic} />)}
        {vocabulary.map(term => <Definition key={term[0]} term={term} />)}
      </div>}
      <p className={css.confidence}>Film read · {p.confidence} confidence</p>
    </Card>
  )
}

function Breakdown({ film }: { film: Film }) {
  const [year, , away, home] = film.game.split('_')
  const [, week, visitor, host] = film.matchup.split('_')
  const url = `https://www.youtube.com/watch?v=${film.video}`
  return (
    <article className={css.film}>
      <header className={css.header}>
        <div>
          <p className={css.meta}>{year} season · {film.title}</p>
          <h2 className={css.line}>
            <span><TeamBadge team={away} /> {name(away)}</span>
            <span>vs.</span>
            <span><TeamBadge team={home} /> {name(home)}</span>
          </h2>
          <p>{film.summary}</p>
        </div>
        <a className="button" href={url}>Watch the highlights ↗</a>
      </header>
      <aside className={css.watch}>
        <strong>Week {week} · {name(visitor)} at {name(host)}</strong>
        <p>{film.hook}</p>
      </aside>
      <ol className={css.clips}>
        {film.plays.map(play => <li key={play.playId}><Clip play={play} url={url} /></li>)}
      </ol>
    </article>
  )
}

export function FilmRoomPage() {
  const state = useData<Snapshot>('film-room')
  return (
    <Page title="Film Room" intro="Watch the snap, then look for the same idea in this week’s matchups.">
      <p className={css.notice}>AI film notes, may contain mistakes</p>
      {state.status !== 'ready' ? <DataNotice status={state.status} what="film notes" />
        : !state.data?.films?.length ? <p className="notice" role="status">No film breakdowns are available this week.</p>
        : <>
          {state.data.films.map(film => <Breakdown key={film.video} film={film} />)}
          <p className={css.meta}>Timestamps open the official NFL or team video on YouTube. Scores, downs and results come from nflverse. Confidence describes the AI’s interpretation of the footage.</p>
          <UpdatedThrough at={state.data.updatedAt} source="nflverse · official YouTube highlights" />
        </>}
      <Guide />
    </Page>
  )
}
