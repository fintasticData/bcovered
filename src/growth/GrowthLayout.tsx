import { Link, Outlet } from 'react-router-dom'
import Logo from '@/components/Logo'

export default function GrowthLayout() {
  return (
    <div className="min-h-screen bg-mist text-navy-900">
      <header className="border-b border-navy-900/10 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <Logo variant="landscape" to="/growth/cover/car-insurance" />
            <span className="text-xs font-medium uppercase tracking-wider text-navy-500">Growth</span>
          </div>
          <nav className="flex flex-wrap items-center gap-3 text-sm font-medium text-navy-700">
            <Link to="/growth/b/naledi" className="hover:text-brand-500">
              Brokers
            </Link>
            <Link to="/growth/cover/car-insurance" className="hover:text-brand-500">
              Car insurance
            </Link>
            <Link to="/growth/tools/excess-compare" className="hover:text-brand-500">
              Tools
            </Link>
            <Link to="/legal" className="text-navy-500 hover:text-navy-800">
              Privacy
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        <Outlet />
      </main>
      <footer className="border-t border-navy-900/10 bg-white py-6 text-center text-xs text-navy-600">
        Public Growth pages are searchable. Staff tools live under the signed-in broker workspace.
        <span className="mx-2">·</span>
        <Link to="/sign-in" className="underline-offset-2 hover:underline">
          Broker sign-in
        </Link>
      </footer>
    </div>
  )
}
