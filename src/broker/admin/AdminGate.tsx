import { Link } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'

/** Shown when the signed-in user has no effective Admin Trix authority grant. */
export function AdminGate() {
  return (
    <div className="grid min-h-[40vh] place-items-center px-5">
      <div className="panel max-w-md p-8 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-amber-500" />
        <h1 className="mt-4 text-xl font-semibold text-navy-900">Administration needs System Admin authority</h1>
        <p className="mt-2 text-sm text-navy-600">
          Sign in as <strong>clinton@fintasticdata.com</strong> (platform System Admin) or a user with a delegated
          authority grant. Platform onboarding stays at{' '}
          <Link to="/platform/brokerages" className="font-semibold text-brand-700 underline">
            /platform
          </Link>
          .
        </p>
      </div>
    </div>
  )
}
