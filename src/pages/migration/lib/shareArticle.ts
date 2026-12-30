import { articleHref } from '../content/seo'
import { SITE_ORIGIN } from '../content/website'

export type SharePayload = {
  title: string
  text: string
  url?: string
}

/** Public article address that anyone can open, including imported /result/Articles paths. */
export function articleShareUrl(path: string, origin = SITE_ORIGIN) {
  const clean = path.startsWith('/') ? path : `/${path}`
  return `${origin.replace(/\/+$/, '')}${articleHref(clean)}`
}

export function articleSharePayload(input: { title: string; excerpt?: string; path?: string; text?: string }): SharePayload {
  const title = input.title.trim() || 'BCovered article'
  const excerpt = (input.excerpt ?? input.text ?? '').trim()
  const url = input.path ? articleShareUrl(input.path) : undefined
  const text = excerpt && excerpt !== title ? excerpt : title
  return { title, text, url }
}

export function shareMessage(payload: SharePayload) {
  return payload.url ? `${payload.title}\n${payload.url}` : `${payload.title}\n\n${payload.text}`
}

export function whatsappShareHref(payload: SharePayload) {
  return `https://wa.me/?text=${encodeURIComponent(shareMessage(payload))}`
}

export function emailShareHref(payload: SharePayload) {
  const body = payload.url ? `${payload.text}\n\n${payload.url}` : payload.text
  return `mailto:?subject=${encodeURIComponent(payload.title)}&body=${encodeURIComponent(body)}`
}

export async function copyShareText(value: string) {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value)
      return
    } catch {
      /* Some browsers block the clipboard API; fall back to a hidden field. */
    }
  }
  if (typeof document === 'undefined') throw new Error('Copy is not available in this browser.')
  const field = document.createElement('textarea')
  field.value = value
  field.setAttribute('readonly', '')
  field.style.position = 'fixed'
  field.style.left = '-9999px'
  document.body.appendChild(field)
  field.select()
  const ok = document.execCommand('copy')
  field.remove()
  if (!ok) throw new Error('Copy is not available in this browser.')
}

export function canNativeShare(payload: SharePayload) {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false
  if (typeof navigator.canShare === 'function') {
    try {
      return navigator.canShare(payload.url ? { title: payload.title, text: payload.text, url: payload.url } : { title: payload.title, text: payload.text })
    } catch {
      return true
    }
  }
  return true
}

export async function nativeShare(payload: SharePayload) {
  if (!canNativeShare(payload)) throw new Error('Sharing is not available in this browser.')
  await navigator.share(payload.url ? { title: payload.title, text: payload.text, url: payload.url } : { title: payload.title, text: payload.text })
}
