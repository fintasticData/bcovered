import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)

// Use vitest/vite-node style: dynamic import via tsx if available is ideal; fall back to compiling through vitest setup.
async function main() {
  const { buildQeQuoteComparisonPdf } = await import('../src/lib/documents/pdf.ts')
  const { QE246927_REQUEST, QE246927_RESULT, QE246927_VEHICLE_LINE } = await import('../src/data/qe/qe246927Reference.ts')
  const logo = new Uint8Array(readFileSync(resolve(root, 'public/branding/bcovered-logo.png')))
  const bytes = await buildQeQuoteComparisonPdf({
    request: QE246927_REQUEST,
    result: QE246927_RESULT,
    generatedAt: new Date('2026-12-09T21:24:00'),
    vehicleSummaryOverride: QE246927_VEHICLE_LINE,
    sampleLabel: 'Demo · Sample quotes',
    logoBytes: logo,
  })
  const outDir = resolve(root, 'docs/insurance/fixtures')
  mkdirSync(outDir, { recursive: true })
  const out = resolve(outDir, 'QE246927-bcovered-comparison.pdf')
  writeFileSync(out, bytes)
  console.log(`Wrote ${out} (${bytes.byteLength} bytes)`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
