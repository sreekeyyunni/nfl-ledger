import { useFavoriteTeam } from '@/lib/theme'
import { useState } from 'react'
import { Card, DataNotice, Page, TeamBadge, UpdatedThrough } from '@/components'
import { formatRecord, ordinal, type Record3 } from '@/features/previews/format'
import { StatusTag, type Status } from '@/features/previews/StatusTag'
import { getTeam, type Conference } from '@/lib/teams'
import { useData } from '@/lib/useData'
import { Gallery } from './Gallery'
import { printRank } from './prints'
import styles from './players.module.css'

interface Stat { label: string; value: number; rank: number | null }
interface Player { id: string; name: string; pos: string; why: string; games: number; stats: Stat[]; status: Status | null }
export interface PlayerData { updatedAt: string; week: number; teams: { team: string; record: Record3; players: Player[] }[] }

const FILTERS: ('All' | Conference)[] = ['All', 'AFC', 'NFC']

export function PlayersPage() {
  const favorite = useFavoriteTeam()
  const state = useData<PlayerData>('players')
  const [conf, setConf] = useState<'All' | Conference>('All')
  const intro = 'Three names to know on every team still in the race, and why they matter.'
  if (state.status !== 'ready') return <Page cover="frozen" title="Players to watch" intro={intro}><DataNotice status={state.status} what="players" /></Page>
  const { data } = state
  const visible = data.teams.filter(t => conf === 'All' || getTeam(t.team).conf === conf)
  visible.sort((a, b) => Number(b.team === favorite) - Number(a.team === favorite))
  return (
    <Page cover="frozen" title="Players to watch" intro={intro}>
      <div className={styles.bar}>
        <div className={styles.filters} role="group" aria-label="Conference">
          {FILTERS.map((f) => <button key={f} className="button" aria-pressed={conf === f} onClick={() => setConf(f)}>{f}</button>)}
        </div>
        <UpdatedThrough at={data.updatedAt} source="nflverse" />
        <Gallery teams={data.teams} conf={conf} />
      </div>
      {visible.map((t) => (
        <section key={t.team} className={styles.team}>
          <h2><TeamBadge team={t.team} size="lg" /> {getTeam(t.team).name} <span className={styles.record}>{formatRecord(t.record)}</span></h2>
          <div className={styles.grid}>{t.players.map((p) => <PlayerCard key={p.id} team={t.team} player={p} />)}</div>
        </section>
      ))}
      <p className={styles.foot}>Season totals. A league rank shows when the player is in the top 10. Who made the list and why is our opinion.</p>
    </Page>
  )
}

function PlayerCard({ player: p, team }: { player: Player; team: string }) {
  const rank = printRank(p.id, team)
  return (
    <Card className={styles.card}>
      <div>
        <h3 id={`player-${p.id}`} tabIndex={-1}>{p.name} <span className={styles.pos}>{p.pos}</span></h3>
        {rank && <span className={styles.vote}>2026 NFL Top 100 · #{rank}</span>}
        {p.status && <StatusTag status={p.status} note />}
      </div>
      <p>{p.why}</p>
      <dl className={styles.stats}>
        {p.stats.map((s) => (
          <div key={s.label}>
            <dt>{s.label}</dt>
            <dd>{s.value.toLocaleString()}{s.rank && <span className={styles.rank}>{ordinal(s.rank)} in NFL</span>}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}
