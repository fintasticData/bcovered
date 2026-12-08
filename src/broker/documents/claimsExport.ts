import { downloadCsv, type CsvColumn } from '../shared/DataGrid'
import { downloadBlob } from '@/lib/documents/api'
import { resolveDocumentLogoBytes } from '@/lib/documents/logo'
import { buildClaimsRegisterPdf, uint8ToBlob } from '@/lib/documents/pdf'
import type { ClaimRow } from '@/copilot/policyClaimsApi'

const CSV_COLUMNS: CsvColumn<ClaimRow & { currency?: string }>[] = [
  { header: 'claim_reference', value: (r) => r.reference },
  { header: 'customer', value: (r) => r.customer_name },
  { header: 'policy', value: (r) => r.insurer_name },
  { header: 'incident_date', value: (r) => r.incident_at?.slice(0, 10) ?? '' },
  { header: 'status', value: (r) => r.status },
  { header: 'amount_claimed', value: (r) => r.amount_claimed ?? '' },
  { header: 'amount_approved', value: (r) => r.approved_settlement ?? '' },
  { header: 'amount_paid', value: (r) => r.confirmed_payments ?? '' },
  { header: 'currency', value: (r) => r.currency ?? 'ZAR' },
]

export async function exportClaimsRegister(a: {
  rows: ClaimRow[]
  filtersLabel: string
  dateBasis?: string
  periodLabel?: string
  format: 'csv' | 'pdf' | 'both'
  filenameBase?: string
  organisationId?: string | null
}) {
  const base = a.filenameBase ?? `claims-register-${new Date().toISOString().slice(0, 10)}`
  const enriched = a.rows.map((r) => ({ ...r, currency: 'ZAR' as const }))

  if (a.format === 'csv' || a.format === 'both') {
    downloadCsv(enriched, CSV_COLUMNS, `${base}.csv`)
  }
  if (a.format === 'pdf' || a.format === 'both') {
    const logoBytes = await resolveDocumentLogoBytes(a.organisationId)
    const bytes = await buildClaimsRegisterPdf({
      rows: a.rows,
      filtersLabel: a.filtersLabel,
      dateBasis: a.dateBasis ?? 'incident_date',
      periodLabel: a.periodLabel ?? 'All matching',
      logoBytes,
    })
    downloadBlob(uint8ToBlob(bytes), `${base}.pdf`)
  }
}
