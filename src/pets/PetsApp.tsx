import { useEffect } from 'react'
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { PawPrint } from 'lucide-react'
import { PETS_BASE, petsPath } from './content'
import ClaimsPage from './pages/ClaimsPage'
import ComparePage from './pages/ComparePage'
import LandingPage from './pages/LandingPage'
import MyPetsPage from './pages/MyPetsPage'
import PetProfilePage from './pages/PetProfilePage'
import QuotePage from './pages/QuotePage'
import ReviewPage from './pages/ReviewPage'
import ServicesPage from './pages/ServicesPage'
import { PetsSessionProvider, usePets } from './PetsSession'
import './pets.css'

const NAV: [string, string][] = [
  [PETS_BASE, 'Overview'],
  [petsPath('quote'), 'Get a quote'],
  [petsPath('compare'), 'Compare'],
  [petsPath('review'), 'Review cover'],
  [petsPath('my'), 'My Pets'],
  [petsPath('claims'), 'Claims'],
  [petsPath('services'), 'Services'],
]

function Shell() {
  const { products } = usePets()
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [pathname, hash])

  const nav = NAV.filter(([to]) => to !== petsPath('compare') || products.length > 0 || pathname === to)

  return (
    <div className="pets">
      <nav className="pets-subnav" aria-label="B-Covered Pets">
        <div className="mig-wrap">
          <span className="pets-subnav-brand"><PawPrint size={18} aria-hidden /> Pets</span>
          <div className="pets-subnav-links">
            {nav.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === PETS_BASE} className={({ isActive }) => (isActive ? 'is-on' : '')}>{label}</NavLink>
            ))}
          </div>
        </div>
      </nav>
      <Routes>
        <Route index element={<LandingPage />} />
        <Route path="quote" element={<QuoteRoute />} />
        <Route path="compare" element={<ComparePage />} />
        <Route path="review" element={<ReviewPage />} />
        <Route path="my" element={<MyPetsPage />} />
        <Route path="my/:id" element={<PetProfilePage />} />
        <Route path="claims" element={<ClaimsPage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="*" element={<Navigate to={PETS_BASE} replace />} />
      </Routes>
    </div>
  )
}

function QuoteRoute() {
  const { search } = useLocation()
  return <QuotePage key={search} />
}

export default function PetsApp() {
  return (
    <PetsSessionProvider>
      <Shell />
    </PetsSessionProvider>
  )
}
