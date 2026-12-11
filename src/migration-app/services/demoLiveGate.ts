import type { DataCategory } from '@/lib/supabase/category'

/**
 * Refuse silent demo→live fallback (fd-mcp / Surface rule).
 * Demo-only execution paths must not run when category is live.
 */
export function assertDemoAllowed(category: DataCategory, implementation: 'live' | 'demo' | 'browser_demo'): void {
  if (category === 'live' && implementation !== 'live') {
    throw new Error(
      'This capability is demo-only and cannot run in live mode. Enable the Edge MCP job or switch to sample.',
    )
  }
}

export function labelUnverified(text: string, verified: boolean): string {
  return verified ? text : `${text} (unverified estimate — not an established fact)`
}
