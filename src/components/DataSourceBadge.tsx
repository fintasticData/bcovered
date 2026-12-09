import { CATEGORY_LABEL, useDataCategory } from '@/lib/supabase/category'
import { useSupabaseAuth } from '@/lib/supabase/client'
import { MODULES, useSupabaseSync } from '@/lib/supabase/sync'
import { cn } from '@/lib/utils'

/** Where the broker area's records come from right now, and which mode they are in. */
export function DataSourceBadge({
  className,
  alwaysShow = false,
}: {
  className?: string
  /** Show even below lg breakpoints (sidebars need this). */
  alwaysShow?: boolean
}) {
  const auth = useSupabaseAuth()
  const sync = useSupabaseSync()
  const category = useDataCategory()
  const mode = CATEGORY_LABEL[category]
  const onSupabase = auth.status === 'signed_in' && (sync.status === 'synced' || sync.status === 'hydrating' || sync.status === 'error')
  const label = onSupabase
    ? `${mode}${sync.status === 'hydrating' ? ' · loading' : sync.pending ? ` · saving ${sync.pending}` : ''}`
    : `Browser · ${mode}`
  const title = onSupabase
    ? `Workspace mode: ${mode}. Modules on Supabase: ${sync.modules.map((m) => MODULES[m].label).join('; ')}. ${sync.rows} rows loaded${sync.syncedAt ? ` at ${new Date(sync.syncedAt).toLocaleTimeString()}` : ''}.${sync.lastError ? ` Last error: ${sync.lastError}` : ''} Onboarding and identity stay in this browser.`
    : auth.status === 'unconfigured'
      ? 'No Supabase connection in this build. Synthetic data in this browser only.'
      : 'Not signed in to Supabase. Choose a brokerage staff identity under “Signed in as” to load records from the database.'
  return (
    <span
      className={cn(
        'box-border max-w-full cursor-help truncate rounded-md px-2 py-0.5 text-[10px] font-semibold ring-1',
        alwaysShow ? 'inline-flex min-w-0' : 'hidden lg:inline-flex',
        !onSupabase
          ? 'bg-amber-50 text-amber-900 ring-amber-200'
          : sync.status === 'error'
            ? 'bg-red-50 text-red-800 ring-red-200'
            : category === 'live'
              ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
              : 'bg-amber-50 text-amber-900 ring-amber-200',
        className,
      )}
      title={title}
    >
      {label}
    </span>
  )
}
