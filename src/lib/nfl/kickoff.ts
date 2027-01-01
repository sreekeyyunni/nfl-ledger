/** Kickoff in the reader's own time zone. A bare date means the league hasn't set the time. */
export function kickoffLabel(kickoff: string): string {
  const day = { weekday: 'short', month: 'short', day: 'numeric' } as const
  if (!kickoff.includes('T')) return `${new Date(`${kickoff}T12:00:00`).toLocaleDateString(undefined, day)}, time not set`
  return new Date(kickoff).toLocaleString(undefined, { ...day, hour: 'numeric', minute: '2-digit' })
}
