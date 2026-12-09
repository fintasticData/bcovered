import { useEffect, useSyncExternalStore } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { surfaceStore } from '../engine/surfaceStore'

/** Back / forward for presentation history — does not undo business writes. */
export function WorkspaceHistoryNav({ className = '' }: { className?: string }) {
  const snap = useSyncExternalStore(surfaceStore.subscribe, surfaceStore.getSnapshot, surfaceStore.getSnapshot)
  const canBack = snap.historyPast.length > 0
  const canFwd = snap.historyFuture.length > 0
  const backLabel = canBack ? snap.historyPast[snap.historyPast.length - 1]?.label : 'Nothing behind'
  const fwdLabel = canFwd ? snap.historyFuture[0]?.label : 'Nothing ahead'

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault()
        surfaceStore.goBack()
      }
      if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault()
        surfaceStore.goForward()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className={`sf-history-nav ${className}`.trim()} role="group" aria-label="Workspace history">
      <button
        type="button"
        className="sf-btn sf-history-btn"
        disabled={!canBack}
        title={`Back · ${backLabel} (Alt+←)`}
        aria-label={`Go back to ${backLabel}`}
        onClick={() => surfaceStore.goBack()}
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
        <span className="sf-history-btn-label">Back</span>
      </button>
      <button
        type="button"
        className="sf-btn sf-history-btn"
        disabled={!canFwd}
        title={`Forward · ${fwdLabel} (Alt+→)`}
        aria-label={`Go forward to ${fwdLabel}`}
        onClick={() => surfaceStore.goForward()}
      >
        <span className="sf-history-btn-label">Forward</span>
        <ChevronRight className="h-4 w-4" aria-hidden />
      </button>
    </div>
  )
}
