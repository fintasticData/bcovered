import { articleCoverUrl, articleHref } from '../content/seo'
import { SITE_ORIGIN } from '../content/website'

export type SharePayload = {
  title: string
  text: string
  url?: string
  imageUrl?: string
}

/** Public article address that anyone can open, including imported /result/Articles paths. */
export function articleShareUrl(path: string, origin = SITE_ORIGIN) {
  const clean = path.startsWith('/') ? path : `/${path}`
  return `${origin.replace(/\/+$/, '')}${articleHref(clean)}`
}

export function articleSharePayload(input: { title: string; excerpt?: string; path?: string; text?: string; imageUrl?: string | null }): SharePayload {
  const title = input.title.trim() || 'BCovered article'
  const excerpt = (input.excerpt ?? input.text ?? '').trim()
  const url = input.path ? articleShareUrl(input.path) : undefined
  const text = excerpt && excerpt !== title ? excerpt : title
  const imageUrl = input.path
    ? (typeof window !== 'undefined' ? `/api/share-cover?path=${encodeURIComponent(input.path.startsWith('/') ? input.path : `/${input.path}`)}` : articleCoverUrl(input.path))
    : input.imageUrl?.trim() || undefined
  return { title, text, url, imageUrl }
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

function shareData(payload: SharePayload, files?: File[]): ShareData {
  const data: ShareData = payload.url
    ? { title: payload.title, text: payload.text, url: payload.url }
    : { title: payload.title, text: payload.text }
  if (files?.length) data.files = files
  return data
}

export function canNativeShare(payload: SharePayload) {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false
  if (typeof navigator.canShare === 'function') {
    try {
      return navigator.canShare(shareData(payload))
    } catch {
      return true
    }
  }
  return true
}

async function coverFile(imageUrl: string) {
  const res = await fetch(imageUrl, { mode: 'cors' })
  if (!res.ok) throw new Error('Cover image could not be loaded.')
  const blob = await res.blob()
  if (!blob.size) throw new Error('Cover image could not be loaded.')
  const type = blob.type.startsWith('image/') ? blob.type : 'image/jpeg'
  const ext = type.includes('png') ? 'png' : type.includes('webp') ? 'webp' : 'jpg'
  return new File([blob], `bcovered-article.${ext}`, { type })
}

async function tryShareWithCover(payload: SharePayload): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!payload.imageUrl || typeof navigator === 'undefined' || typeof navigator.share !== 'function') return 'unsupported'
  try {
    const file = await coverFile(payload.imageUrl)
    const data = shareData(payload, [file])
    if (typeof navigator.canShare === 'function' && !navigator.canShare(data)) return 'unsupported'
    await navigator.share(data)
    return 'shared'
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'cancelled'
    return 'unsupported'
  }
}

export async function nativeShare(payload: SharePayload) {
  if (!canNativeShare(payload) && typeof navigator?.share !== 'function') throw new Error('Sharing is not available in this browser.')
  const withImage = await tryShareWithCover(payload)
  if (withImage === 'shared' || withImage === 'cancelled') return withImage
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') throw new Error('Sharing is not available in this browser.')
  await navigator.share(shareData(payload))
  return 'shared' as const
}

/** Prefer handing WhatsApp the article picture, then fall back to the preview link. */
export async function shareOnWhatsApp(payload: SharePayload) {
  const withImage = await tryShareWithCover(payload)
  if (withImage === 'shared' || withImage === 'cancelled') return withImage
  window.open(whatsappShareHref(payload), '_blank', 'noopener,noreferrer')
  return 'opened' as const
}
