/** Rebuilds public/data/draft.json from public/data/season.json and board.json. Run with `npm run data:draft`. */
import { readFileSync, writeFileSync } from 'node:fs'
import { buildRace } from '../../src/features/draft/race.ts'

const DATA = new URL('../../public/data/', import.meta.url)
const read = (url: URL) => JSON.parse(readFileSync(url, 'utf8'))
const round = (_key: string, v: unknown) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)
const draft = buildRace(read(new URL('season.json', DATA)), read(new URL('board.json', import.meta.url)))
writeFileSync(new URL('draft.json', DATA), `${JSON.stringify(draft, round)}\n`)
console.log('Wrote draft.json')
