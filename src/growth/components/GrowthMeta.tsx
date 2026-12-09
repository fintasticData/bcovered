import { useEffect } from 'react'

type Props = {
  title: string
  description: string
  canonicalPath: string
  jsonLd?: Record<string, unknown> | Record<string, unknown>[]
}

/** Sets document head for Growth public pages (CSR hydrate + prerender mirrors these). */
export function GrowthMeta({ title, description, canonicalPath, jsonLd }: Props) {
  useEffect(() => {
    document.title = title
    const ensure = (attr: string, key: string, content: string) => {
      let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null
      if (!el) {
        el = document.createElement('meta')
        el.setAttribute(attr, key)
        document.head.appendChild(el)
      }
      el.content = content
    }
    ensure('name', 'description', description)
    ensure('property', 'og:title', title)
    ensure('property', 'og:description', description)
    ensure('property', 'og:type', 'website')

    let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null
    if (!link) {
      link = document.createElement('link')
      link.rel = 'canonical'
      document.head.appendChild(link)
    }
    link.href = `${window.location.origin}${canonicalPath}`

    const scriptId = 'growth-jsonld'
    let script = document.getElementById(scriptId) as HTMLScriptElement | null
    if (jsonLd) {
      if (!script) {
        script = document.createElement('script')
        script.type = 'application/ld+json'
        script.id = scriptId
        document.head.appendChild(script)
      }
      script.textContent = JSON.stringify(jsonLd)
    } else if (script) {
      script.remove()
    }

    return () => {
      document.getElementById(scriptId)?.remove()
    }
  }, [title, description, canonicalPath, jsonLd])

  return null
}
