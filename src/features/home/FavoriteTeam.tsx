import { useRef, useState } from 'react'
import { TeamBadge } from '@/components'
import { percent, status, type OutlookData } from '@/lib/nfl/outlook'
import { getTeam, TEAM_LIST } from '@/lib/teams'
import { setFavoriteTeam, useFavoriteTeam } from '@/lib/theme'
import css from './home.module.css'
import { stake } from './stake'

const BY_ABBR = [...TEAM_LIST].sort((a, b) => a.abbr.localeCompare(b.abbr))

/** Pick a team and the whole site takes on its colors. */
export function FavoriteTeam({ outlook }: { outlook: OutlookData | null }) {
  const team = useFavoriteTeam()
  const [picking, setPicking] = useState(false)
  const section = useRef<HTMLElement>(null)
  // The button just pressed is about to go away, so keep keyboard focus here
  const stay = () => section.current?.focus({ preventScroll: true })
  const pick = (next: string | null) => {
    setFavoriteTeam(next)
    setPicking(false)
    stay()
  }

  return (
    <section ref={section} tabIndex={-1} className={css.favorite} aria-label="Your team">
      {team && !picking
        ? <Mine team={team} outlook={outlook} onChange={() => { setPicking(true); stay() }} onClear={() => pick(null)} />
        : <>
            <div>
              <h2>Pick your team</h2>
              <p>The site takes on its colors. We'll remember it on this device.</p>
            </div>
            <ul className={css.teams}>
              {BY_ABBR.map((t) => (
                <li key={t.abbr}>
                  <button type="button" title={`${t.city} ${t.name}`} aria-pressed={t.abbr === team} onClick={() => pick(t.abbr)}>
                    <TeamBadge team={t.abbr} stacked named />
                  </button>
                </li>
              ))}
            </ul>
          </>}
    </section>
  )
}

function Mine({ team, outlook, onChange, onClear }: {
  team: string; outlook: OutlookData | null; onChange: () => void; onClear: () => void
}) {
  const t = getTeam(team)
  const o = outlook?.teams[team]
  const week = o && outlook.week !== null ? stake(team, o) : null
  return (
    <div className={css.mine}>
      <h2 className={css.who}><TeamBadge team={team} size="lg" /> <span><small>{t.city}</small>{t.name}</span></h2>
      {o && (
        <dl className={css.numbers}>
          <div><dt>Playoffs</dt><dd>{percent(o.odds.berth)}</dd></div>
          <div><dt>Reach Super Bowl</dt><dd>{percent(o.odds.superBowl)}</dd></div>
        </dl>
      )}
      {o && <p className={css.week}>{[o.out.includes('berth') ? 'Out of the playoff race' : status(team, o), week && `Week ${outlook.week}: ${week}`].filter(Boolean).join('. ')}</p>}
      <div className={css.change}>
        <button type="button" className="button" onClick={onChange}>Change team</button>
        <button type="button" className="button" onClick={onClear}>Use the default colors</button>
      </div>
    </div>
  )
}
