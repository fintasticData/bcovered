import { useEffect, useState } from 'react'
import { calculatorApi, type SavedCalculation } from '../api'
import { getCalculator } from '../definitions'
import { CalculatorRecordRow } from './CalculatorRecordRow'
import { CalculatorWorkspace } from './CalculatorWorkspace'
import '../calculators.css'

export function BrokerSharedCalculations({ personId, category = 'sample' }: { personId: string; category?: 'sample' | 'live' }) {
  const [rows, setRows] = useState<SavedCalculation[]>([])
  const [open, setOpen] = useState<SavedCalculation | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    calculatorApi
      .listShared(personId, category)
      .then((data) => setRows(Array.isArray(data) ? data : []))
      .catch((err: Error) => setError(err.message))
  }, [personId, category])

  if (open) {
    return (
      <div className="bc-calc space-y-3">
        <button type="button" className="bc-calc-work__back" onClick={() => setOpen(null)}>
          ← Shared calculations
        </button>
        <CalculatorWorkspace
          key={open.id}
          role="broker"
          signedIn
          category={category}
          library={false}
          saved={open}
          displayMode="drawer"
          readOnly
        />
      </div>
    )
  }

  return (
    <div className="bc-calc space-y-3">
      <h3 className="text-sm font-semibold text-navy-900">Shared calculations</h3>
      <p className="text-xs text-navy-600">Only calculations the customer shared. Private calculations stay private. Alternatives never overwrite the original.</p>
      {error && <p className="text-xs text-navy-600">{error}</p>}
      {!rows.length && !error && <p className="text-xs text-navy-600">No shared calculations yet.</p>}
      {rows.length > 0 && (
        <div className="bc-calc-records" role="list">
          {rows.map((row) => {
            const def = getCalculator(row.calculator_id)
            return (
              <CalculatorRecordRow
                key={row.id}
                title={row.name}
                meta={`${def?.name ?? row.calculator_id} · Shared`}
                mark="Sh"
                status="Shared"
                statusTone="saved"
                primaryLabel="Open"
                onOpen={() => setOpen(row)}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
