import css from './Cover.module.css'
import type { CSSProperties, ReactNode } from 'react'
import { getTeam, textOn } from '@/lib/teams'

export function Page({ title, intro, cover, children }: { cover?: 'road' | 'frozen'; title: string; intro?: ReactNode; children?: ReactNode }) {
  return (
    <div className="page">
      <title>{`${title} | Cover Zero`}</title>
      <header className={cover ? css.cover : 'page-header'}>
        <div className={cover ? css.copy : css.plain}>
          {cover && <span>{cover === 'road' ? 'Road to the Super Bowl' : 'The frozen field'}</span>}
          <h1>{title}</h1>
          {intro && <p>{intro}</p>}
        </div>
        {cover && <img src={`${import.meta.env.BASE_URL}covers/${cover}.webp`} alt="" />}
      </header>
      {children}
    </div>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>
}

/** Team abbreviation on its colors. Put the team name next to it, or pass `named` so screen readers get it. */
export function TeamBadge({ team, size, named }: { team: string; size?: 'lg'; named?: boolean }) {
  const t = getTeam(team)
  const style = { '--team': t.color, '--team-2': t.color2, '--on-team': textOn(t.color) } as CSSProperties
  return (
    <span
      className={`team-badge${size ? ` team-badge--${size}` : ''}`}
      style={style}
      {...(named ? { role: 'img', 'aria-label': `${t.city} ${t.name}` } : { 'aria-hidden': true })}
    >
      {t.abbr}
    </span>
  )
}

export function DataNotice({ status, what }: { status: 'loading' | 'error'; what: string }) {
  return status === 'loading'
    ? <p className="notice" role="status">Loading {what}…</p>
    : <p className="notice" role="alert">Couldn't load {what}. Check your connection, then reload the page.</p>
}

/** `at` is an ISO timestamp. Shown in the reader's own time zone. */
export function UpdatedThrough({ at, source }: { at: string; source?: string }) {
  const when = new Date(at).toLocaleString(undefined, {
    weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  })
  return <p className="updated">Updated <time dateTime={at}>{when}</time>{source && ` · Data: ${source}`}</p>
}

export function ComingSoon({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Page title={title}>
      <p className="notice">{children}</p>
    </Page>
  )
}
