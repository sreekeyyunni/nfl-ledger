import { pairKey, type Round } from '@/lib/nfl/bracket'
import { Schedule } from '@/lib/nfl/seeding'
import { simulate, type Odds } from '@/lib/nfl/simulate'
import type { SeasonData } from '@/lib/nfl/types'

export interface OddsRequest {
  id: number
  season?: SeasonData
  codes: Int8Array
  /** Winners already settled, by pairKey */
  settled: [string, string][]
  picks: Record<Round, string[]>
}
export interface OddsReply { id: number; odds: Record<string, Odds> }

let season: SeasonData
let schedule: Schedule

self.onmessage = ({ data }: MessageEvent<OddsRequest>) => {
  if (data.season) { season = data.season; schedule = new Schedule(season.games) }
  const settled = new Map(data.settled)
  const odds = simulate(schedule, data.codes, season, (round, home, away) => {
    const real = settled.get(pairKey(round, home, away))
    if (real) return real
    const h = data.picks[round].includes(home), a = data.picks[round].includes(away)
    return h === a ? null : h ? home : away
  }, 5000)
  self.postMessage({ id: data.id, odds } satisfies OddsReply)
}
