/** Rebuilds public/data/final-stakes.json from public/data/season.json. Run with `npm run data:stakes`. */
import { readFileSync, writeFileSync } from 'node:fs'
import { analyze } from '../../src/features/final-stakes/stakes.ts'

const DATA = new URL('../../public/data/', import.meta.url)
const season = JSON.parse(readFileSync(new URL('season.json', DATA), 'utf8'))
const round = (_key: string, v: unknown) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)
writeFileSync(new URL('final-stakes.json', DATA), `${JSON.stringify(analyze(season), round)}\n`)
console.log('Wrote final-stakes.json')
