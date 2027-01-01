/** Rebuilds public/data/final-stakes.json from public/data/season.json. Run with `npm run data:stakes`. */
import { readFileSync, writeFileSync } from 'node:fs'
import { analyze, rankNext, type StakesFile } from '../../src/features/final-stakes/stakes.ts'

const DATA = new URL('../../public/data/', import.meta.url)
const season = JSON.parse(readFileSync(new URL('season.json', DATA), 'utf8'))
const round = (_key: string, v: unknown) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)
const last = analyze(season)
const file: StakesFile = { ...last, weights: rankNext(season, last) }
writeFileSync(new URL('final-stakes.json', DATA), `${JSON.stringify(file, round)}\n`)
console.log('Wrote final-stakes.json')
