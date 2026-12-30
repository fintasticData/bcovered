import { zar } from '@/lib/money'
import type { InputKind, OutputFormat } from './types'

export function formatZar(n: number | null | undefined, exact = false): string {
  if (n == null || Number.isNaN(n)) return 'Not supplied'
  return zar(n, exact)
}

export function formatPercent(n: number | null | undefined, digits = 1): string {
  if (n == null || Number.isNaN(n)) return 'Not supplied'
  const rounded = Number(n.toFixed(digits))
  return `${rounded.toLocaleString('en-ZA')}%`
}

export function formatNumber(n: number | null | undefined, digits = 2): string {
  if (n == null || Number.isNaN(n)) return 'Not supplied'
  return n.toLocaleString('en-ZA', { maximumFractionDigits: digits })
}

export function formatOutput(value: number | null | undefined, format: OutputFormat): string {
  if (value == null || Number.isNaN(value)) return '—'
  if (format === 'currency') return formatZar(value)
  if (format === 'percentage') return formatPercent(value)
  if (format === 'months') return `${formatNumber(value, 1)} months`
  if (format === 'years') return `${formatNumber(value, 1)} years`
  return formatNumber(value)
}

export function formatInput(value: number | null | undefined, kind: InputKind): string {
  if (value == null || Number.isNaN(value)) return ''
  if (kind === 'currency') return String(value)
  if (kind === 'percentage') return String(value)
  if (kind === 'integer') return String(Math.round(value))
  return String(value)
}

export function parseNumeric(raw: string): number | null {
  const cleaned = raw.replace(/[R%\s,]/gi, '').trim()
  if (!cleaned) return null
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : null
}

export function monthlyFromFrequency(amount: number | null | undefined, frequency: string | null | undefined): number | null {
  if (amount == null || Number.isNaN(amount)) return null
  const f = (frequency ?? 'monthly').toLowerCase()
  if (f === 'annually' || f === 'annual' || f === 'yearly') return amount / 12
  if (f === 'quarterly') return amount / 3
  return amount
}
