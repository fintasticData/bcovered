import { Link } from 'react-router-dom'
import { BCOVERED_BRAND } from '@/themes/bcovered/brand.config'

type LogoVariant = 'landscape' | 'stacked' | 'symbol'

const VARIANT_SRC: Record<LogoVariant, string> = {
  landscape: BCOVERED_BRAND.logos.landscape,
  stacked: BCOVERED_BRAND.logos.stacked,
  symbol: BCOVERED_BRAND.logos.symbol,
}

export default function Logo({
  light = false,
  variant = 'landscape',
  to = '/',
  className = '',
}: {
  light?: boolean
  variant?: LogoVariant
  to?: string
  className?: string
}) {
  const src = light ? BCOVERED_BRAND.logos.darkBackground : VARIANT_SRC[variant]
  const height = variant === 'symbol' ? 'h-9 w-9' : 'h-9'

  return (
    <Link to={to} className={`flex items-center gap-2.5 ${className}`} aria-label="B Covered home">
      <img
        src={src}
        alt="B Covered"
        className={`${height} w-auto max-w-[11rem] object-contain object-left`}
        width={variant === 'symbol' ? 36 : 160}
        height={36}
      />
    </Link>
  )
}
