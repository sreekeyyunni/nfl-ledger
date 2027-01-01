export const offense = ['passRate', 'pace', 'playAction', 'passEPA', 'runEPA', 'explosive'] as const
export const defense = ['pressure', 'blitz', 'passEPAAllowed', 'runEPAAllowed', 'explosiveAllowed'] as const
export type Metric = typeof offense[number] | typeof defense[number]
export type Profile = Record<Metric, { value: number; rank: number }>
export type Snapshot = {
  teams: Record<string, Profile>
  updatedAt: string
  updatedThrough: string
  chartedThrough: string
  pressureThrough: string
}

const descriptions: Record<Metric, [string, string, string, string]> = {
  passRate: ['Pass rate', 'Pass first', 'Balanced', 'Run heavy'],
  pace: ['Seconds per snap', 'Fast tempo', 'Steady tempo', 'Takes its time'],
  playAction: ['Play action', 'Often fakes the run', 'Mixes in fakes', 'Rarely fakes the run'],
  passEPA: ['EPA per dropback', 'Efficient passing', 'Average passing', 'Struggles to pass'],
  runEPA: ['EPA per run', 'Efficient running', 'Average running', 'Struggles to run'],
  explosive: ['Explosive plays', 'Big-play threat', 'Average big-play rate', 'Few big plays'],
  pressure: ['Pressure rate', 'Disrupts the pocket', 'Average pressure', 'Little pressure'],
  blitz: ['Blitz rate', 'Blitzes often', 'Mixes in blitzes', 'Rarely blitzes'],
  passEPAAllowed: ['EPA allowed per dropback', 'Shuts down passes', 'Average vs. pass', 'Vulnerable to passes'],
  runEPAAllowed: ['EPA allowed per run', 'Stuffs the run', 'Average vs. run', 'Vulnerable to runs'],
  explosiveAllowed: ['Explosives allowed', 'Limits big plays', 'Average vs. big plays', 'Allows big plays'],
}

export function describe(key: Metric, { value, rank }: Profile[Metric]) {
  const labels = descriptions[key]
  const number = key === 'pace' ? value.toFixed(1) + 's'
    : key.includes('EPA') ? (value > 0 ? '+' : '') + value.toFixed(3)
    : (value * 100).toFixed(1) + '%'
  return { name: labels[0], style: labels[rank <= 8 ? 1 : rank <= 24 ? 2 : 3], number }
}

const pairs = [
  ['Passing', 'passEPA', 'passEPAAllowed'],
  ['Rushing', 'runEPA', 'runEPAAllowed'],
  ['Big plays', 'explosive', 'explosiveAllowed'],
] as const

export function matchup(teams: Snapshot['teams'], attack: string, defend: string) {
  return pairs.map(([name, left, right]) => {
    const gap = teams[defend][right].rank - teams[attack][left].rank
    return { attack, defend, name, left, right, gap, winner: gap > 0 ? attack : gap < 0 ? defend : null }
  })
}
