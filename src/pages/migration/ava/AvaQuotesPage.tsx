import { useState } from 'react'
import { ClipboardList, MessageSquare } from 'lucide-react'
import { SHAREEN_QE_TEST_REQUEST } from '@/data/qe/shareenQeTestRequest'
import { Button } from '@/components/ui/button'
import { MotorRequestForm } from '@/broker/quotes/MotorRequestForm'
import {
  buildMotorRequest,
  formFromRequest,
  toQeExternalGenerateRequest,
  validateMotorForm,
} from '@/lib/qe/sampleQuotes'
import type { MotorFormErrors, MotorQuoteForm } from '@/lib/qe/types'
import { cn } from '@/lib/utils'
import { AvaSideChat } from './components/AvaSideChat'
import { draftSummary } from './services/quoteIntake'

const EMPTY_DRAFT: MotorQuoteForm = {
  name: '',
  surname: '',
  idNumber: '',
  mobile: '',
  email: '',
  street: '',
  suburb: '',
  postalCode: '',
  meadCode: '',
  year: '',
  colour: '',
  cover: '0',
}

/**
 * Ava Quotes — chat-guided intake by default, optional motor form beside chat.
 * Both paths share one draft and submit to QE (Live when Live book + unlocked).
 * Header status is POPI-safe (no ID digits / full names).
 */
export default function AvaQuotesPage() {
  const [showForm, setShowForm] = useState(false)
  const [starter] = useState(() => SHAREEN_QE_TEST_REQUEST)
  const [draft, setDraft] = useState<MotorQuoteForm>(EMPTY_DRAFT)
  const [errors, setErrors] = useState<MotorFormErrors>({})
  const [formBusy, setFormBusy] = useState(false)
  const [formSubmitTick, setFormSubmitTick] = useState(0)

  const change = (field: keyof MotorQuoteForm, value: string) => {
    setDraft((d) => ({ ...d, [field]: value }))
    setErrors((e) => {
      if (!e[field]) return e
      const next = { ...e }
      delete next[field]
      return next
    })
  }

  const submitForm = () => {
    const found = validateMotorForm(draft)
    setErrors(found)
    if (Object.keys(found)[0]) {
      document.getElementById(`qe-${Object.keys(found)[0]}`)?.focus()
      return
    }
    setFormBusy(true)
    setFormSubmitTick((n) => n + 1)
  }

  return (
    <div className={cn('ava-quotes-dual flex h-full min-h-0 flex-col', showForm && 'with-form')}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-100 px-3 py-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-navy-900">Ava Quotes</p>
          <p className="truncate text-[11px] text-navy-600">{draftSummary(draft)}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="sm"
            variant={showForm ? 'outline' : 'accent'}
            className="gap-1.5"
            onClick={() => setShowForm(false)}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat fill
          </Button>
          <Button
            type="button"
            size="sm"
            variant={showForm ? 'accent' : 'outline'}
            className="gap-1.5"
            onClick={() => setShowForm(true)}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            Form
          </Button>
        </div>
      </div>

      <div className={cn('ava-quotes-dual-body flex min-h-0 flex-1', showForm ? 'flex-col lg:flex-row' : 'flex-col')}>
        <div className={cn('ava-chat-simple flex min-h-0 min-w-0 flex-col', showForm ? 'lg:w-[48%] lg:border-r lg:border-navy-100' : 'flex-1')}>
          <AvaSideChat
            variant="quotes"
            quoteDraft={draft}
            onQuoteDraftChange={setDraft}
            showQuoteForm={showForm}
            onToggleQuoteForm={setShowForm}
            formSubmitTick={formSubmitTick}
            onFormSubmitSettled={() => setFormBusy(false)}
            buildQuoteRequest={() => toQeExternalGenerateRequest(buildMotorRequest(draft, starter))}
          />
        </div>

        {showForm && (
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            <p className="mb-2 text-[11px] text-navy-600">
              Optional form — edits sync with chat. ID is used for ITC only and is not shown in chat summaries.
            </p>
            <MotorRequestForm
              form={draft}
              errors={errors}
              starter={starter}
              busy={formBusy}
              submitLabel="Get quotes"
              onChange={change}
              onSubmit={submitForm}
              onLoadApprovedTest={() => {
                setDraft(formFromRequest(SHAREEN_QE_TEST_REQUEST))
                setErrors({})
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
