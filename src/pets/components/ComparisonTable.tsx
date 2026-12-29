import { useState } from 'react'
import { Download, Headphones, X } from 'lucide-react'
import { RightSlideout } from '@/broker/shared/RightSlideout'
import { errorText } from '../api'
import { comparisonRows, type CompareColumn } from '../lib/comparison'
import { AssistForm } from './AssistForm'
import { Notice } from './ui'

type Props = {
  cols: CompareColumn[]
  onRemove?: (id: string) => void
  onChoose?: (id: string) => void
  subtitle?: string
  petId?: string
}

export function ComparisonTable({ cols, onRemove, onChoose, subtitle, petId }: Props) {
  const [onlyDiff, setOnlyDiff] = useState(false)
  const [highlight, setHighlight] = useState(true)
  const [assist, setAssist] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const rows = comparisonRows(cols).filter((r) => !onlyDiff || r.differs)
  const groups = [...new Set(rows.map((r) => r.group))]

  const download = async () => {
    setError(null)
    try {
      const { downloadComparisonPdf } = await import('../lib/comparisonPdf')
      await downloadComparisonPdf(cols, { demo: false, subtitle })
    } catch (e) {
      setError(errorText(e))
    }
  }

  return (
    <div className="pets-compare">
      <div className="pets-toolbar">
        <label className="pets-check"><input type="checkbox" checked={highlight} onChange={(e) => setHighlight(e.target.checked)} /> Highlight differences</label>
        <label className="pets-check"><input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} /> Only show differences</label>
        <span className="pets-spacer" />
        <button type="button" className="mig-btn mig-btn-ghost pets-btn-sm" onClick={download}><Download size={16} aria-hidden /> Download PDF</button>
        <button type="button" className="mig-btn mig-btn-navy pets-btn-sm" onClick={() => setAssist(true)}><Headphones size={16} aria-hidden /> Ask a broker</button>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="pets-tablewrap" tabIndex={0} aria-label="Product comparison">
        <table className={`pets-table${highlight ? ' is-highlight' : ''}`}>
          <thead>
            <tr>
              <th scope="col">Product</th>
              {cols.map(({ product }) => (
                <th scope="col" key={product.id}>
                  <div className="pets-colhead">
                    <div>
                      <strong>{product.product_name}</strong>
                      <small>{product.insurer_name}</small>
                    </div>
                    {onRemove && (
                      <button type="button" className="pets-iconbtn" aria-label={`Remove ${product.product_name}`} onClick={() => onRemove(product.id)}>
                        <X size={16} />
                      </button>
                    )}
                  </div>
                  {onChoose && (
                    <button type="button" className="mig-btn mig-btn-mint pets-btn-sm" onClick={() => onChoose(product.id)}>Choose</button>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          {groups.map((g) => (
            <tbody key={g}>
              <tr className="pets-group"><th colSpan={cols.length + 1} scope="colgroup">{g}</th></tr>
              {rows.filter((r) => r.group === g).map((r) => (
                <tr key={r.key} className={r.differs ? 'is-diff' : ''}>
                  <th scope="row">{r.label}</th>
                  {r.values.map((v, i) => {
                    const url = r.key === 'wording' ? cols[i].product.wording_url : null
                    return (
                      <td key={cols[i].product.id}>
                        {v}
                        {url && /^https:\/\//.test(url) && <> <a className="pets-link" href={url} target="_blank" rel="noreferrer">Open wording</a></>}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <p className="pets-fine">Products are listed side by side for you to compare. B-Covered does not rank them or choose one for you.</p>
      <RightSlideout open={assist} onClose={() => setAssist(false)} title="Ask a broker" subtitle="Help comparing these products" footer={null}>
        <AssistForm
          topic="Help comparing pet cover"
          petId={petId}
          context={`Comparing: ${cols.map((c) => `${c.product.product_name} (${c.product.insurer_name})`).join(', ')}`}
        />
      </RightSlideout>
    </div>
  )
}
