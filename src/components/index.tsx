import css from './Cover.module.css'
import type { CSSProperties, ReactNode } from 'react'
import { getTeam } from '@/lib/teams'

export function Page({ title, intro, cover, children }: { cover?: 'road' | 'frozen'; title: string; intro?: ReactNode; children?: ReactNode }) {
  return (
    <div className="page">
      <title>{`${title} | Cover Zero`}</title>
      <header className={cover ? css.cover : 'page-header'}>
        <div className={cover ? css.copy : css.plain}>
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

/**
 * A swatch of the team's colors, to sit next to its name. Where the name isn't there, pass `named`: it adds the
 * abbreviation and tells screen readers the team. `abbr` only adds the abbreviation.
 */
export function TeamBadge({ team, size, stacked, abbr, named }: { team: string; size?: 'lg'; stacked?: boolean; abbr?: boolean; named?: boolean }) {
  const t = getTeam(team)
  const style = { '--team': t.color, '--team-2': t.color2 } as CSSProperties
  return (
    <span
      className={`team-badge${size ? ` team-badge--${size}` : ''}${stacked ? ' team-badge--stacked' : ''}`}
      style={style}
      {...(named ? { role: 'img', 'aria-label': `${t.city} ${t.name}` } : { 'aria-hidden': true })}
    >
      {(named || abbr) && <span>{t.abbr}</span>}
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
