import { surfaceStore } from './surfaceStore'

type UtterHandler = (text: string) => void | Promise<void>

let override: UtterHandler | null = null

/** Amazenga (and other shells) can own utterance handling while reusing SurfaceRenderer. */
export function setUtterDispatchOverride(handler: UtterHandler | null) {
  override = handler
}

export function dispatchUtter(text: string) {
  if (override) {
    void override(text)
    return
  }
  surfaceStore.submit(text)
}
