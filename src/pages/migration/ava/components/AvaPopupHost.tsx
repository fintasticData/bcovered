import { useSyncExternalStore } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { avaWorkspaceStore } from '../avaWorkspaceStore'

export function AvaPopupHost() {
  const snap = useSyncExternalStore(avaWorkspaceStore.subscribe, avaWorkspaceStore.getSnapshot, avaWorkspaceStore.getSnapshot)
  if (!snap.popup) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/40 p-4" role="dialog" aria-modal="true" aria-labelledby="ava-popup-title">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <h2 id="ava-popup-title" className="text-base font-semibold text-navy-900">
            {snap.popup.title}
          </h2>
          <Button variant="ghost" size="icon" aria-label="Close" onClick={() => avaWorkspaceStore.closePopup()}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <p className="mt-2 whitespace-pre-wrap text-sm text-navy-700">{snap.popup.body}</p>
      </div>
    </div>
  )
}
