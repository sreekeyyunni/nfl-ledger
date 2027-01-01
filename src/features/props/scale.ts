/** A round number at or above the largest value, so a strip's right edge is easy to read. */
export function scaleMax(values: number[]): number {
  const top = Math.max(...values, 1)
  const step = top > 150 ? 50 : top > 30 ? 20 : top > 10 ? 5 : 2
  return Math.ceil(top / step) * step
}

/** Position along the strip, kept inside it. */
export const percent = (value: number, max: number) => Math.min(100, Math.max(0, (value / max) * 100))
