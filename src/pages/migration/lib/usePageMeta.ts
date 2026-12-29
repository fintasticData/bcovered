import { useEffect } from 'react'
import { headTags, type PageMeta } from '../content/seo'

const MARK = 'data-bc-head'

export function applyPageMeta(meta: PageMeta) {
  document.title = meta.title
  document.head.querySelectorAll(`[${MARK}], meta[name="description"]`).forEach((el) => el.remove())
  for (const t of headTags(meta)) {
    const el = document.createElement(t.tag)
    el.setAttribute(MARK, '')
    for (const [k, v] of Object.entries(t.attrs)) el.setAttribute(k, v)
    document.head.appendChild(el)
  }
  if (meta.jsonLd) {
    const s = document.createElement('script')
    s.type = 'application/ld+json'
    s.setAttribute(MARK, '')
    s.textContent = JSON.stringify(meta.jsonLd)
    document.head.appendChild(s)
  }
}

export function clearPageMeta() {
  document.head.querySelectorAll(`[${MARK}]`).forEach((el) => el.remove())
  if (!document.head.querySelector('meta[name="description"]')) {
    const el = document.createElement('meta')
    el.name = 'description'
    el.content = 'BCovered – compare car, home and business insurance and get help from Ava.'
    document.head.appendChild(el)
  }
}

export function usePageMeta(meta: PageMeta | null | undefined) {
  const key = meta ? JSON.stringify(meta) : ''
  useEffect(() => {
    if (key) applyPageMeta(JSON.parse(key) as PageMeta)
  }, [key])
}
