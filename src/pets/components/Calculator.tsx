import { useState } from 'react'
import { calculateClaim } from '../lib/calculator'
import { rand } from '../lib/format'
import { usePets } from '../PetsSession'
import type { ExcessRule } from '../types'
import { Field, SelectField } from './ui'

type Form = {
  bill: string
  excluded: string
  kind: ExcessRule['kind']
  amount: string
  pct: string
  minimum: string
  reimburse: string
  incident: string
  remaining: string
}

const START: Form = { bill: '15000', excluded: '0', kind: 'fixed', amount: '500', pct: '10', minimum: '300', reimburse: '80', incident: '', remaining: '' }
const num = (s: string) => (s.trim() === '' ? 0 : Number(s))
const opt = (s: string) => (s.trim() === '' ? null : Number(s))

export function Calculator() {
  const { products } = usePets()
  const [productId, setProductId] = useState('')
  const [f, setF] = useState<Form>(START)
  const set = (k: keyof Form) => (v: string) => {
    setF((p) => ({ ...p, [k]: v }))
    if (k !== 'bill' && k !== 'excluded' && k !== 'remaining') setProductId('')
  }

  const apply = (id: string) => {
    setProductId(id)
    const p = products.find((x) => x.id === id)
    if (!p) return
    const e = p.excess_rule
    setF((prev) => ({
      ...prev,
      kind: e.kind,
      amount: e.kind === 'fixed' ? String(e.amount) : prev.amount,
      pct: e.kind === 'percent' ? String(e.pct) : prev.pct,
      minimum: e.kind === 'percent' ? String(e.minimum) : prev.minimum,
      reimburse: String(p.reimbursement_pct),
      incident: p.per_incident_limit != null ? String(p.per_incident_limit) : '',
      remaining: p.annual_limit != null ? String(p.annual_limit) : '',
    }))
  }

  const excess: ExcessRule = f.kind === 'fixed' ? { kind: 'fixed', amount: num(f.amount) } : { kind: 'percent', pct: num(f.pct), minimum: num(f.minimum) }
  const r = calculateClaim({
    bill: num(f.bill),
    excluded: num(f.excluded),
    excess,
    reimbursementPct: num(f.reimburse),
    perIncidentLimit: opt(f.incident),
    remainingLimit: opt(f.remaining),
  })
  const pct = Math.round(r.insurerShare * 100)

  const money = (k: keyof Form, label: string, hint?: string, max?: number) => (
    <Field label={label} hint={hint}>
      {(id) => <input id={id} type="number" inputMode="decimal" min={0} max={max} value={f[k]} onChange={(e) => set(k)(e.target.value)} />}
    </Field>
  )

  return (
    <div className="pets-calc">
      <div className="pets-card">
        <div className="pets-grid2">
          {products.length > 0 && (
            <SelectField
              wide
              label="Use a product’s rules"
              value={productId}
              onChange={apply}
              placeholder="Custom example"
              options={products.map((p) => [p.id, `${p.product_name} · ${p.insurer_name}`])}
            />
          )}
          {money('bill', 'Vet bill (R)')}
          {money('excluded', 'Amount not covered (R)')}
          <SelectField label="Excess type" value={f.kind} onChange={set('kind')} options={[['fixed', 'Fixed amount'], ['percent', 'Percentage']]} />
          {f.kind === 'fixed' ? money('amount', 'Excess (R)') : money('pct', 'Excess (%)', undefined, 100)}
          {f.kind === 'percent' && money('minimum', 'Minimum excess (R)')}
          {money('reimburse', 'Insurer pays (%)', undefined, 100)}
          {money('incident', 'Per-incident limit (R)', 'Leave blank for no limit')}
          {money('remaining', 'Remaining annual cover (R)', 'Leave blank for no limit')}
        </div>
        <button type="button" className="pets-link" onClick={() => { setF(START); setProductId('') }}>Reset example</button>
      </div>

      <div className="pets-card pets-calc-result" aria-live="polite">
        <div className="pets-split" role="img" aria-label={`Insurer pays ${pct}% of the bill, you pay ${100 - pct}%`}>
          <span style={{ width: `${r.insurerShare * 100}%` }} />
        </div>
        <div className="pets-calc-totals">
          <div>
            <span><i className="is-insurer" /> Insurer pays</span>
            <strong>{rand(r.insurerPays)}</strong>
          </div>
          <div>
            <span><i className="is-you" /> You pay</span>
            <strong>{rand(r.customerPays)}</strong>
          </div>
        </div>
        <dl className="pets-dl">
          <div><dt>Vet bill</dt><dd>{rand(r.bill)}</dd></div>
          {r.excluded > 0 && <div><dt>Not covered</dt><dd>− {rand(r.excluded)}</dd></div>}
          <div><dt>Excess</dt><dd>− {rand(r.excess)}</dd></div>
          <div><dt>Amount after excess</dt><dd>{rand(r.afterExcess)}</dd></div>
          <div><dt>Insurer share ({Math.min(100, Math.max(0, num(f.reimburse) || 0))}%)</dt><dd>{rand(r.beforeLimits)}</dd></div>
          {r.limitShortfall > 0 && <div><dt>Above policy limits</dt><dd>− {rand(r.limitShortfall)}</dd></div>}
        </dl>
        <p className="pets-fine">Illustrative only. Actual claim payments depend on the insurer’s assessment and the policy wording.</p>
      </div>
    </div>
  )
}
