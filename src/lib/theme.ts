import { useSyncExternalStore } from 'react'
import { getTeam, luminance, TEAMS, textOn } from './teams.ts'

/**
 * The visitor's favorite team, kept in their browser, and the brand tokens it sets.
 * With no team picked, the black, white and green defaults in tokens.css apply.
 */
const KEY = 'cover-zero:team'

/** These lead with their second color in dark mode, where their first is close to black. */
const SECOND_LEADS_IN_DARK = new Set(['CHI', 'CLE', 'GB', 'LV', 'PIT', 'SEA'])

/** The surface in each mode that is hardest to read against: --surface-2 in tokens.css. */
export const HARDEST = { light: '#efefec', dark: '#242424' }

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2
  if (!d) return [0, 0, l]
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l]
}

function toHex([h, s, l]: [number, number, number]): string {
  const a = s * Math.min(l, 1 - l)
  return '#' + [0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0')
  }).join('')
}

/** The same hue, made lighter or darker only as far as it takes to stand out from `on`. */
function readable(hex: string, on: string, min: number): string {
  const [h, s, l] = toHsl(hex)
  const step = luminance(on) > 0.18 ? -0.01 : 0.01
  let out = hex
  for (let at = l; contrast(out, on) < min && at > 0 && at < 1; at += step) {
    out = toHex([h, step > 0 ? Math.min(s, 0.85) : s, Math.min(1, Math.max(0, at + step))])
  }
  return out
}

/** Silver, black and white make poor highlights on a page: they look switched off. */
const isNeutral = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return Math.max(...c) - Math.min(...c) < 32
}

export function teamPalette(abbr: string) {
  const { color, color2 } = getTeam(abbr)
  const light = readable(color, HARDEST.light, 4.5)
  const dark = readable(SECOND_LEADS_IN_DARK.has(abbr) ? color2 : color, HARDEST.dark, 4.5)
  const pop = (accent: string, on: string) => (isNeutral(color2) ? accent : readable(color2, on, 3))
  const bandPop = readable(color2, color, 2)
  return {
    accent: { light, dark },
    pop: { light: pop(light, HARDEST.light), dark: pop(dark, HARDEST.dark) },
    band: color,
    bandPop,
  }
}

export function teamTokens(abbr: string): Record<string, string> {
  const p = teamPalette(abbr)
  const both = (c: { light: string; dark: string }) => `light-dark(${c.light}, ${c.dark})`
  const textOnBoth = (c: { light: string; dark: string }) => both({ light: textOn(c.light), dark: textOn(c.dark) })
  return {
    '--accent': both(p.accent), '--on-accent': textOnBoth(p.accent),
    '--pop': both(p.pop), '--on-pop': textOnBoth(p.pop),
    '--band': p.band, '--on-band': textOn(p.band),
    '--band-pop': p.bandPop, '--on-band-pop': textOn(p.bandPop),
    '--field': p.band, '--on-field': textOn(p.band),
  }
}

const TOKENS = Object.keys(teamTokens('BUF'))
const DEFAULT_BAND = '#0c0c0c'

export function applyTheme(team: string | null) {
  const root = document.documentElement
  const tokens = team ? teamTokens(team) : {}
  for (const name of TOKENS) {
    if (tokens[name]) root.style.setProperty(name, tokens[name])
    else root.style.removeProperty(name)
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', tokens['--band'] ?? DEFAULT_BAND)
}

let current: string | null = read()
const listeners = new Set<() => void>()

function read(): string | null {
  try {
    const saved = localStorage.getItem(KEY)
    return saved && Object.hasOwn(TEAMS, saved) ? saved : null
  } catch { return null }
}

function update(team: string | null) {
  current = team
  applyTheme(team)
  listeners.forEach((f) => f())
}

export const favoriteTeam = () => current

export function setFavoriteTeam(team: string | null) {
  try {
    if (team) localStorage.setItem(KEY, team)
    else localStorage.removeItem(KEY)
  } catch { /* private mode: the pick lasts until the tab closes */ }
  update(team)
}

// Picked in another tab
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) update(read()) })
}

export function useFavoriteTeam(): string | null {
  return useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f) }, favoriteTeam)
}
