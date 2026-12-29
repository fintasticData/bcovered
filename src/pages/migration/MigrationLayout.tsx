import { Suspense, useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { documentTitleFor } from '@/lib/routes'
import { CookieBanner } from './components/CookieBanner'
import { MigrationAccountButton } from './components/MigrationAccountButton'
import { MigrationFooter } from './components/MigrationFooter'
import { MigrationHeader } from './components/MigrationHeader'
import { Icon } from './components/site'
import { NOT_FOUND_META, pageMeta } from './content/seo'
import { LEGACY_ROOTS, PRODUCTS, QUOTE_LINK, WHATSAPP } from './content/website'
import { applyPageMeta, clearPageMeta } from './lib/usePageMeta'
import './migration.css'
import './website.css'

const CONSENT_KEY = 'cookieConsent'

function storedConsent() {
  try {
    return localStorage.getItem(CONSENT_KEY)
  } catch {
    return null
  }
}

export default function MigrationLayout() {
  const { pathname, hash, key } = useLocation()
  const [menu, setMenu] = useState(false)
  const [cookie, setCookie] = useState(() => !storedConsent())
  const [typing, setTyping] = useState(false)

  const legacy = LEGACY_ROOTS.some((r) => pathname === r || pathname.startsWith(`${r}/`))
  const article = pathname.startsWith('/news/') || pathname.startsWith('/result/Articles/')
  const product = PRODUCTS.find((p) => pathname === `/${p.slug}`)

  useEffect(() => {
    document.documentElement.classList.add('bc-html')
    return () => {
      document.documentElement.classList.remove('bc-html')
      clearPageMeta()
    }
  }, [])

  useEffect(() => {
    setMenu(false)
    setTyping(false)
  }, [key])

  useEffect(() => {
    if (legacy) {
      clearPageMeta()
      document.title = documentTitleFor(pathname)
    } else if (!article) {
      applyPageMeta(pageMeta(pathname) ?? NOT_FOUND_META)
    }
  }, [pathname, legacy, article])

  useEffect(() => {
    if (!menu) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(false)
        document.querySelector<HTMLButtonElement>('.bc-site .burger')?.focus()
      }
    }
    const wide = window.matchMedia('(min-width: 980px)')
    const onWide = () => setMenu(false)
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    wide.addEventListener('change', onWide)
    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', onKey)
      wide.removeEventListener('change', onWide)
    }
  }, [menu])

  const acceptCookies = () => {
    try {
      localStorage.setItem(CONSENT_KEY, '1')
      localStorage.setItem('cookieConsentDate', String(new Date()))
    } catch {
      /* storage unavailable */
    }
    setCookie(false)
  }

  const quoteTo = product ? `/${product.slug}#quote-form` : QUOTE_LINK
  const shell = ['bc-shell', menu && 'menu', cookie && 'has-cookie', typing && 'typing'].filter(Boolean).join(' ')

  return (
    <div
      data-site="bcovered-public"
      className={shell}
      onFocus={(e) => setTyping(Boolean((e.target as HTMLElement).closest?.('form')))}
    >
      <div className="bc-site bc-chrome">
        <a className="skip" href="#main">
          Skip to content
        </a>
        <MigrationHeader open={menu} onToggle={() => setMenu((m) => !m)} />
      </div>
      <main id="main" tabIndex={-1} className={legacy ? 'mig-main outline-none' : 'bc-site'}>
        {legacy && pathname !== '/sign-in' && (
          <div className="bc-legacy-bar">
            <div className="mig-wrap">
              <Link to="/other">Other</Link>
              <MigrationAccountButton />
            </div>
          </div>
        )}
        <Suspense fallback={<div style={{ minHeight: '70vh' }} />}>
          <Outlet />
        </Suspense>
      </main>
      <div className="bc-site bc-chrome">
        <MigrationFooter />
        <div className="dock">
          <Link
            className="bc-btn cmp"
            to={quoteTo}
            onClick={() => {
              if (hash === '#quote-form' && quoteTo === `${pathname}#quote-form`) document.getElementById('quote-form')?.scrollIntoView()
            }}
          >
            Compare quotes <Icon name="arrow" />
          </Link>
          <a className="bc-btn wa" href={WHATSAPP}>
            <Icon name="chat" />
            <span className="vh">Chat with us</span>
          </a>
        </div>
        {cookie && <CookieBanner onAccept={acceptCookies} />}
      </div>
    </div>
  )
}
