import type { CSSProperties } from 'react'
import { TeamBadge } from '@/components'
import { percent } from '@/lib/nfl/outlook'
import { getTeam } from '@/lib/teams'
import css from './DriveChart.module.css'

/** Chances as drives down a field: the yard lines are percentages. */
export function DriveChart({ rows, label }: { rows: { team: string; value: number }[]; label: string }) {
  const max = Math.max(...rows.map((r) => r.value)) > 0.5 ? 1 : 0.5
  const lines = [1, 2, 3, 4].map((n) => (n * max) / 5)
  return (
    <figure className={css.chart}>
      <figcaption className={css.caption}>{label}</figcaption>
      <div className={css.axis} aria-hidden>
        {lines.map((x) => <span key={x} style={{ left: `${(x / max) * 100}%` }}>{Math.round(x * 100)}%</span>)}
      </div>
      <ol className={css.rows}>
        {rows.map(({ team, value }) => (
          <li key={team} className={css.row}>
            <span className={css.name}>{getTeam(team).name}</span>
            <span className={css.track} style={{ '--x': `${Math.min(1, value / max) * 100}%` } as CSSProperties}>
              <span className={css.bar} />
              <span className={css.tip}><TeamBadge team={team} abbr /></span>
            </span>
            <span className={css.value}>{percent(value)}</span>
          </li>
        ))}
      </ol>
    </figure>
  )
}
