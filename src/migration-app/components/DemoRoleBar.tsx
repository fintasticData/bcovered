import { useNavigate } from 'react-router-dom'
import { clearPersistentConversations } from '@/api/conversations'
import { session } from '@/api/client'
import { useMe } from '@/api/hooks'
import { supabaseAuth } from '@/lib/supabase/client'
import { cn } from '@/lib/utils'
import { DEMO_ROLE_PRESETS } from '../config/demoRoles'

/** One-tap role switch for Migration App demos — stays inside `/migration/app`. */
export function DemoRoleBar({ className }: { className?: string }) {
  const { data: me } = useMe()
  const navigate = useNavigate()
  const activeId = me?.id ?? null

  function switchTo(preset: (typeof DEMO_ROLE_PRESETS)[number]) {
    if (preset.userId === activeId) {
      navigate(preset.homeInApp)
      return
    }
    clearPersistentConversations()
    session.set(preset.userId)
    if (preset.connectDemo) {
      void supabaseAuth.connectDemo(preset.email)
    }
    navigate(preset.homeInApp)
  }

  return (
    <div className={cn('mig-role-bar', className)} role="group" aria-label="Demo role">
      <span className="mig-role-bar-label">Try as</span>
      <div className="mig-role-chips">
        {DEMO_ROLE_PRESETS.map((p) => {
          const active = activeId === p.userId
          return (
            <button
              key={p.key}
              type="button"
              className={cn('mig-role-chip', active && 'active')}
              title={p.hint}
              aria-pressed={active}
              onClick={() => switchTo(p)}
            >
              <span className="name">{p.label}</span>
              <span className="hint">{p.hint.split('·')[0]?.trim()}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
