/** Human-readable filter summary for pursuits and working context. */
export function formatFilters(filters: Record<string, string>) {
  const entries = Object.entries(filters)
  if (!entries.length) return 'None active'
  return entries.map(([k, v]) => `${k.replace(/([A-Z])/g, ' $1').toLowerCase()}: ${v}`).join(' · ')
}
