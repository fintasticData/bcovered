import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { conciergeApi, newConciergeKey } from '@/api/concierge'
import { signInPath } from '@/lib/routes'
import { calculatorApi, type SavedCalculation } from '../api'
import { getCalculator, calculatorsForRole, searchCalculators } from '../definitions'
import { formatOutput } from '../engine/formatters'
import { linkedDeltas, latestLinkedInputs } from '../engine/linked'
import type { CalculationMode, CalculatorCategory, CalculatorRole, DisplayMode, InputValues, PrefillContext } from '../engine/types'
import { clearGuestDraft, readGuestDraft, writeGuestDraft } from '../guestDraft'
import { Arrow } from '@/pages/migration/profile/shared'
import { CalculatorBlock } from './CalculatorBlock'
import { CalculatorRecordRow } from './CalculatorRecordRow'
import '../calculators.css'

const CATEGORY_LABEL: Record<CalculatorCategory, string> = {
  insurance: 'Insurance',
  generic: 'Money',
  business: 'Business',
  brokerage: 'Brokerage',
}

const CATEGORY_MARK: Record<CalculatorCategory, string> = {
  insurance: 'In',
  generic: 'R',
  business: 'Bu',
  brokerage: 'Br',
}

export function CalculatorWorkspace({
  role,
  signedIn,
  category = 'live',
  library = true,
  context,
  itemIds,
  initialCalculatorId,
  saved,
  displayMode = 'workspace',
  readOnly = false,
  pickerIds,
  appearance = 'default',
}: {
  role: CalculatorRole
  signedIn: boolean
  category?: 'sample' | 'live'
  library?: boolean
  context?: PrefillContext | null
  itemIds?: string[]
  initialCalculatorId?: string
  saved?: SavedCalculation | null
  displayMode?: DisplayMode
  readOnly?: boolean
  pickerIds?: string[]
  appearance?: 'default' | 'account'
}) {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(saved?.calculator_id ?? initialCalculatorId ?? '')
  const [rows, setRows] = useState<SavedCalculation[]>([])
  const [status, setStatus] = useState('')
  const [mode, setMode] = useState<CalculationMode>(saved?.calculation_mode ?? (context ? 'linked' : 'snapshot'))
  const [seed, setSeed] = useState<InputValues | undefined>(saved?.inputs)
  const [blockKey, setBlockKey] = useState(0)
  const [shareOpen, setShareOpen] = useState(false)
  const [shareId, setShareId] = useState<string | null>(saved?.id ?? null)
  const [permission, setPermission] = useState<'view' | 'comment' | 'scenario'>('view')
  const [activeShares, setActiveShares] = useState<Array<{ id: string; permission: string; status: string }>>([])
  const [compareBoth, setCompareBoth] = useState(false)
  const [categoryFilter, setCategoryFilter] = useState<'all' | CalculatorCategory>('all')
  const [checked, setChecked] = useState<string[]>([])
  const [expanded, setExpanded] = useState<string | null>(
    saved?.id ? `saved:${saved.id}` : initialCalculatorId ? `lib:${initialCalculatorId}` : null,
  )
  const [compareOnOpen, setCompareOnOpen] = useState(false)
  const [howOnOpen, setHowOnOpen] = useState(false)

  const list = useMemo(() => {
    const found = searchCalculators(query, role)
    const scoped = pickerIds?.length ? found.filter((item) => pickerIds.includes(item.id)) : found
    return categoryFilter === 'all' ? scoped : scoped.filter((item) => item.category === categoryFilter)
  }, [query, role, pickerIds, categoryFilter])
  const categories = useMemo(() => {
    const found = searchCalculators('', role)
    const scoped = pickerIds?.length ? found.filter((item) => pickerIds.includes(item.id)) : found
    return [...new Set(scoped.map((item) => item.category))]
  }, [role, pickerIds])
  const checkedSaved = checked.filter((id) => id.startsWith('saved:')).map((id) => id.slice(6))
  const libraryTotal = useMemo(() => {
    const found = searchCalculators('', role)
    return pickerIds?.length ? found.filter((item) => pickerIds.includes(item.id)).length : found.length
  }, [role, pickerIds])
  const definition = selectedId ? getCalculator(selectedId) : undefined
  const deltas = definition && saved && mode === 'linked' ? linkedDeltas(definition, saved.inputs, context) : []

  useEffect(() => {
    if (!signedIn) {
      const draft = readGuestDraft()
      if (draft) {
        setSelectedId(draft.calculatorId)
        setSeed(draft.inputs)
        setExpanded(`lib:${draft.calculatorId}`)
      }
      return
    }
    calculatorApi
      .list(category)
      .then((data) => setRows(Array.isArray(data) ? data : []))
      .catch((err: Error) => setStatus(err.message))
  }, [signedIn, category])

  useEffect(() => {
    if (saved?.id) {
      calculatorApi
        .get(saved.id)
        .then((detail) => setActiveShares((detail.shares ?? []).filter((s) => s.status === 'active')))
        .catch(() => undefined)
    }
  }, [saved?.id])

  const openSaved = async (row: SavedCalculation) => {
    try {
      const detail = await calculatorApi.get(row.id)
      setSelectedId(detail.calculation.calculator_id)
      setSeed(detail.calculation.inputs)
      setMode(detail.calculation.calculation_mode)
      setShareId(detail.calculation.id)
      setActiveShares((detail.shares ?? []).filter((s) => s.status === 'active'))
      setExpanded(`saved:${detail.calculation.id}`)
      setCompareOnOpen(false)
      setHowOnOpen(false)
      setBlockKey((n) => n + 1)
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not open that calculation.')
    }
  }

  const askAva = (defName: string, inputs: InputValues) => {
    const q = new URLSearchParams({
      q: `Calculate ${defName}${context?.itemLabel ? ` for ${context.itemLabel}` : ''}. Current inputs: ${JSON.stringify(inputs)}.`,
    })
    navigate(`/ava?${q.toString()}`)
  }

  const request = async (kind: 'quote' | 'review', calcName: string) => {
    if (readOnly) {
      setStatus('This preview cannot send requests. Sign in as the customer to ask for a quote or review.')
      return
    }
    if (!signedIn) {
      writeGuestDraft({ calculatorId: definition?.id ?? '', inputs: seed ?? {} })
      navigate(signInPath('/account/calculators'))
      return
    }
    if (!window.confirm(`Send a ${kind} request? This does not change your policy.`)) return
    try {
      await conciergeApi.create(category, {
        kind: kind === 'quote' ? 'quote' : 'assist',
        title: `${kind === 'quote' ? 'Quote' : 'Review'} request: ${calcName}`,
        itemId: context?.itemId ?? itemIds?.[0] ?? null,
        message: `Please ${kind} the ${calcName} calculation${context?.itemLabel ? ` for ${context.itemLabel}` : ''}.`,
        details: { source: 'calculator', calculatorId: definition?.id, itemIds },
        key: newConciergeKey(),
      })
      setStatus('Request sent. A share or request is not a policy change.')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'The request could not be sent.'
      setStatus(/forbidden/i.test(message) ? 'Sign in as the customer to send this request. It does not change the policy.' : message)
    }
  }

  const save = async (inputs: InputValues, outputs: Record<string, number | null>) => {
    if (!definition) return
    if (readOnly) {
      setStatus('This preview cannot save calculations.')
      return
    }
    if (!signedIn) {
      writeGuestDraft({ calculatorId: definition.id, inputs, name: definition.name })
      navigate(signInPath('/account/calculators'))
      return
    }
    if (!window.confirm(`Save “${definition.name}”? This does not change cover or claims.`)) return
    try {
      const links = (itemIds?.length ? itemIds : context?.itemId ? [context.itemId] : []).map((id) => ({
        entity_type: 'insured_item',
        entity_id: id,
        field_mappings: definition.fieldMappings ?? {},
      }))
      const row = await calculatorApi.save({
        id: shareId,
        calculatorId: definition.id,
        name: context?.itemLabel ? `${definition.name} · ${context.itemLabel}` : definition.name,
        inputs,
        outputs,
        fieldMappings: definition.fieldMappings ?? {},
        mode,
        links,
        category,
      })
      setShareId(row.id)
      clearGuestDraft()
      setStatus('Saved.')
      const next = await calculatorApi.list(category)
      setRows(Array.isArray(next) ? next : [])
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not save.')
    }
  }

  const share = async () => {
    if (readOnly) {
      setStatus('This preview cannot share calculations.')
      return
    }
    if (!shareId) {
      setStatus('Save the calculation before sharing.')
      return
    }
    if (!window.confirm('Share this calculation with your broker? They cannot overwrite your original.')) return
    try {
      const row = await calculatorApi.share(shareId, permission)
      setActiveShares((prev) => [...prev, row])
      setStatus('Shared. You can revoke this at any time.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not share.')
    }
  }

  const revoke = async (id: string) => {
    if (!window.confirm('Revoke this share?')) return
    try {
      await calculatorApi.revokeShare(id)
      setActiveShares((prev) => prev.filter((s) => s.id !== id))
      setStatus('Share revoked.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not revoke.')
    }
  }

  const applyDelta = (choice: 'latest' | 'original' | 'both') => {
    if (!definition || !saved) return
    const latest = latestLinkedInputs(definition, context)
    if (choice === 'latest') setSeed({ ...saved.inputs, ...latest })
    if (choice === 'original') {
      setSeed({ ...saved.inputs })
      setMode('snapshot')
    }
    setCompareBoth(choice === 'both')
    setBlockKey((n) => n + 1)
  }

  const toggleChecked = (key: string) => {
    setChecked((current) => current.includes(key) ? current.filter((id) => id !== key) : [...current, key])
  }

  const openLibrary = (id: string, options?: { compare?: boolean; how?: boolean }) => {
    setSelectedId(id)
    setSeed(undefined)
    setShareId(null)
    setExpanded(`lib:${id}`)
    setCompareOnOpen(Boolean(options?.compare))
    setHowOnOpen(Boolean(options?.how))
    setBlockKey((n) => n + 1)
  }

  const closeWork = () => {
    setExpanded(null)
    setShareOpen(false)
    setCompareOnOpen(false)
    setHowOnOpen(false)
    setCompareBoth(false)
  }

  const refreshSaved = async () => {
    const next = await calculatorApi.list(category)
    setRows(Array.isArray(next) ? next : [])
  }

  const archiveChecked = async () => {
    if (!checkedSaved.length) return
    if (!window.confirm(`Archive ${checkedSaved.length} saved calculation${checkedSaved.length === 1 ? '' : 's'}? This does not change cover.`)) return
    try {
      for (const id of checkedSaved) await calculatorApi.setStatus(id, 'archived')
      setChecked((current) => current.filter((id) => !id.startsWith('saved:')))
      if (expanded && checkedSaved.includes(expanded.slice(6))) {
        setExpanded(null)
        setSelectedId('')
      }
      await refreshSaved()
      setStatus('Archived.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not archive those calculations.')
    }
  }

  const favouriteChecked = async () => {
    if (!checkedSaved.length) return
    try {
      for (const id of checkedSaved) await calculatorApi.setStatus(id, null, true)
      await refreshSaved()
      setStatus('Marked as favourite.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not update favourites.')
    }
  }

  const workingBlock = definition ? (
    <>
      {context?.itemLabel && (
        <p className="bc-calc-banner">
          Prefill for {context.itemLabel}. Missing record values stay empty and are labelled not supplied.
        </p>
      )}
      {context && (
        <div className="bc-calc-toolbar">
          <button type="button" className={`bc-calc-chip${mode === 'linked' ? ' is-on' : ''}`} onClick={() => setMode('linked')}>
            Use item values
          </button>
          <button type="button" className={`bc-calc-chip${mode === 'snapshot' ? ' is-on' : ''}`} onClick={() => setMode('snapshot')}>
            Use my figures
          </button>
        </div>
      )}
      {deltas.length > 0 && (
        <div className="bc-calc-banner">
          <p>Linked values have changed since this calculation was saved.</p>
          <div className="bc-calc-actions">
            <button type="button" className="bc-calc-btn" onClick={() => applyDelta('latest')}>Use Latest</button>
            <button type="button" className="bc-calc-btn" onClick={() => applyDelta('original')}>Keep Original</button>
            <button type="button" className="bc-calc-btn" onClick={() => applyDelta('both')}>Compare Both</button>
          </div>
        </div>
      )}
      <CalculatorBlock
        key={`${definition.id}-${blockKey}-${compareOnOpen}-${howOnOpen}`}
        definition={definition}
        initialInputs={seed}
        context={mode === 'linked' ? context : null}
        displayMode={displayMode}
        work
        defaultCompare={compareOnOpen}
        defaultHow={howOnOpen}
        signedIn={signedIn}
        saveStatus={status}
        onSave={readOnly ? undefined : save}
        onAskAva={(def, inputs) => askAva(def.name, inputs)}
        onRequestQuote={readOnly ? undefined : () => request('quote', definition.name)}
        onRequestReview={readOnly ? undefined : () => request('review', definition.name)}
        onShare={readOnly ? undefined : () => setShareOpen(true)}
      />
      {compareBoth && saved && (
        <CalculatorBlock
          definition={definition}
          initialInputs={latestLinkedInputs(definition, context)}
          context={context}
          displayMode="drawer"
          signedIn={signedIn}
          defaultOpen
        />
      )}
      {shareOpen && signedIn && !readOnly && (
        <div className="bc-calc-banner">
          <p>Share with your broker. Alternatives they add never overwrite your original.</p>
          <label>
            Permission{' '}
            <select value={permission} onChange={(e) => setPermission(e.target.value as typeof permission)}>
              <option value="view">View</option>
              <option value="comment">Comment</option>
              <option value="scenario">Alternative scenario</option>
            </select>
          </label>
          <div className="bc-calc-actions">
            <button type="button" className="bc-calc-btn bc-calc-btn--primary" onClick={share}>Share</button>
            {activeShares.map((s) => (
              <button key={s.id} type="button" className="bc-calc-btn" onClick={() => revoke(s.id)}>
                Revoke {s.permission}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  ) : null

  const showLibrary = library || Boolean(pickerIds && pickerIds.length > 1)
  const showInlineWork = Boolean(
    definition &&
      calculatorsForRole(role).some((item) => item.id === definition.id) &&
      !showLibrary &&
      (saved || !pickerIds?.length),
  )
  const filtersOn = Boolean(query.trim()) || categoryFilter !== 'all'
  const savedVisibleKeys = rows.map((row) => `saved:${row.id}`)
  const savedAllChecked = savedVisibleKeys.length > 0 && savedVisibleKeys.every((key) => checked.includes(key))

  const toggleAll = (keys: string[], allOn: boolean) => {
    setChecked((current) => (allOn ? current.filter((id) => !keys.includes(id)) : [...new Set([...current, ...keys])]))
  }

  const toggleFavouriteRow = async (row: SavedCalculation) => {
    try {
      await calculatorApi.setStatus(row.id, null, !row.is_favourite)
      await refreshSaved()
      setStatus(row.is_favourite ? 'Removed from favourites.' : 'Marked as favourite.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not update favourite.')
    }
  }

  const archiveRow = async (row: SavedCalculation) => {
    if (!window.confirm(`Archive ${row.name}? This does not change cover.`)) return
    try {
      await calculatorApi.setStatus(row.id, 'archived')
      if (expanded === `saved:${row.id}`) {
        setExpanded(null)
        setSelectedId('')
      }
      setChecked((current) => current.filter((id) => id !== `saved:${row.id}`))
      await refreshSaved()
      setStatus('Archived.')
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not archive that calculation.')
    }
  }

  const shareRow = async (row: SavedCalculation) => {
    await openSaved(row)
    setShareOpen(true)
  }

  const workTitle = expanded?.startsWith('saved:')
    ? rows.find((row) => `saved:${row.id}` === expanded)?.name ?? definition?.name
    : definition?.name
  const showWork = Boolean(showLibrary && expanded && definition && workingBlock)

  useEffect(() => {
    if (appearance !== 'account' || !showWork) return
    document.querySelector('.bc-calc--account .bc-calc-work')?.scrollIntoView({ block: 'start' })
  }, [appearance, showWork, selectedId, expanded])

  return (
    <div className={`bc-calc${appearance === 'account' ? ' bc-calc--account' : ''}`}>
      {showWork && definition && (
        <section className="bc-calc-work" aria-label={workTitle ?? definition.name}>
          <button type="button" className="bc-calc-work__back" onClick={closeWork}>
            {appearance === 'account' ? <Arrow back /> : '← '}
            All calculators
          </button>
          <header className="bc-calc-work__head">
            <p className="bc-calc-note">{CATEGORY_LABEL[definition.category]}</p>
            <h2>{workTitle}</h2>
            <p className="bc-calc-note">{definition.description}</p>
          </header>
          {workingBlock}
        </section>
      )}

      {showLibrary && !showWork && (
        <section className="bc-calc-queue" aria-label="Calculators">
          <div className="bc-calc-toolbar">
            <input
              className="bc-calc-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search calculators"
              aria-label="Search calculators"
            />
          </div>
          <div className="bc-calc-toolbar bc-calc-filters" role="group" aria-label="Calculator type">
            <button
              type="button"
              className={`bc-calc-chip${categoryFilter === 'all' ? ' is-on' : ''}`}
              onClick={() => setCategoryFilter('all')}
            >
              All
            </button>
            {categories.map((categoryId) => (
              <button
                key={categoryId}
                type="button"
                className={`bc-calc-chip${categoryFilter === categoryId ? ' is-on' : ''}`}
                onClick={() => setCategoryFilter(categoryId)}
              >
                {CATEGORY_LABEL[categoryId]}
              </button>
            ))}
            {filtersOn && (
              <button
                type="button"
                className="bc-calc-chip"
                onClick={() => {
                  setQuery('')
                  setCategoryFilter('all')
                }}
              >
                Clear filters
              </button>
            )}
          </div>
          <p className="bc-calc-queue__count">
            {list.length} of {libraryTotal} calculator{libraryTotal === 1 ? '' : 's'}
          </p>
          {list.length === 0 ? (
            <div className="bc-calc-empty">
              <p>{filtersOn ? 'No calculators match these filters.' : 'No calculators yet.'}</p>
              {filtersOn && (
                <button
                  type="button"
                  className="bc-calc-btn"
                  onClick={() => {
                    setQuery('')
                    setCategoryFilter('all')
                  }}
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <div className="bc-calc-records" role="list">
              {list.map((item) => (
                <CalculatorRecordRow
                  key={item.id}
                  title={item.name}
                  meta={`${CATEGORY_LABEL[item.category]} · ${item.description}`}
                  mark={CATEGORY_MARK[item.category]}
                  primaryLabel="Calculate"
                  appearance={appearance}
                  onOpen={() => openLibrary(item.id)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {signedIn && library && !showWork && (
        <section className="bc-calc-queue" aria-label="Saved calculations">
          <h2>Saved calculations</h2>
          <p className="bc-calc-note">Saved work stays here. These calculations never change cover.</p>
          {!rows.length ? (
            <div className="bc-calc-empty">
              <p>No saved calculations yet. Open a calculator above and save your working.</p>
            </div>
          ) : (
            <>
              <div className="bc-calc-queue__bar">
                <label className="bc-calc-record__check">
                  <input
                    type="checkbox"
                    checked={savedAllChecked}
                    onChange={() => toggleAll(savedVisibleKeys, savedAllChecked)}
                    aria-label="Select visible saved calculations"
                  />
                </label>
                <p className="bc-calc-queue__count">
                  {rows.length} saved
                  {checkedSaved.length ? ` · ${checkedSaved.length} selected` : ''}
                </p>
              </div>
              {checkedSaved.length > 0 && !readOnly && (
                <div className="bc-calc-bulk">
                  <p>{checkedSaved.length} saved calculation{checkedSaved.length === 1 ? '' : 's'} selected.</p>
                  <button type="button" className="bc-calc-btn" onClick={favouriteChecked}>Favourite</button>
                  <button type="button" className="bc-calc-btn" onClick={archiveChecked}>Archive</button>
                </div>
              )}
              <div className={appearance === 'account' ? 'bc-calc-records bc-calc-records--saved' : 'bc-calc-records'} role="list">
                {rows.map((row) => {
                  const key = `saved:${row.id}`
                  const def = getCalculator(row.calculator_id)
                  const primary = def?.outputs.find((output) => output.primary)
                  return (
                    <CalculatorRecordRow
                      key={key}
                      title={row.name}
                      meta={`${def?.name ?? row.calculator_id} · ${row.calculation_mode === 'linked' ? 'Uses item values' : 'Your figures'}`}
                      mark={row.is_favourite ? '★' : 'S'}
                      amount={primary ? formatOutput(row.outputs[primary.id], primary.format) : undefined}
                      status={row.is_favourite ? 'Favourite' : row.status === 'draft' ? 'Draft' : 'Saved'}
                      statusTone={row.is_favourite ? 'favourite' : row.calculation_mode === 'linked' ? 'linked' : 'saved'}
                      checked={checked.includes(key)}
                      checkLabel={`Select ${row.name}`}
                      primaryLabel="Open"
                      appearance={appearance}
                      more={readOnly ? [] : [
                        { id: 'share', label: 'Share', onSelect: () => void shareRow(row) },
                        { id: 'favourite', label: row.is_favourite ? 'Unfavourite' : 'Favourite', onSelect: () => void toggleFavouriteRow(row) },
                        { id: 'archive', label: 'Archive', onSelect: () => void archiveRow(row) },
                      ]}
                      onCheck={() => toggleChecked(key)}
                      onOpen={() => void openSaved(row)}
                    />
                  )
                })}
              </div>
            </>
          )}
        </section>
      )}

      {showInlineWork && workingBlock}
      {status && <p className="bc-calc-status">{status}</p>}
    </div>
  )
}
