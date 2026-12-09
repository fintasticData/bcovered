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
  const height = variant === 'symbol' ? 'h-8 w-8 sm:h-9 sm:w-9' : 'h-8 sm:h-9'

  return (
    <Link to={to} className={`flex min-w-0 items-center gap-2 sm:gap-2.5 ${className}`} aria-label="B Covered home">
      <img
        src={src}
        alt="B Covered"
        className={`${height} w-auto max-w-[min(9.5rem,46vw)] object-contain object-left sm:max-w-[11rem]`}
        width={variant === 'symbol' ? 36 : 160}
        height={36}
      />
    </Link>
  )
}
