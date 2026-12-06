// Times as people read them: `just now`, `5 min ago`, `3 h ago`, `2 d ago`, then the date.

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** How long ago an ISO time was, from `now`. An empty or bad time gives `just now`. */
export function timeAgo(iso: string | null | undefined, now = Date.now()): string {
  const time = iso ? Date.parse(iso) : NaN
  if (Number.isNaN(time)) return 'just now'
  const ago = Math.max(0, now - time)
  if (ago < MINUTE) return 'just now'
  if (ago < HOUR) return `${Math.floor(ago / MINUTE)} min ago`
  if (ago < DAY) return `${Math.floor(ago / HOUR)} h ago`
  if (ago < 30 * DAY) return `${Math.floor(ago / DAY)} d ago`
  return new Date(time).toISOString().slice(0, 10)
}

/** The age of an ISO time in ms, for a sort: the oldest is the biggest. No time is 0. */
export function ageOf(iso: string | null | undefined, now = Date.now()): number {
  const time = iso ? Date.parse(iso) : NaN
  return Number.isNaN(time) ? 0 : Math.max(0, now - time)
}
