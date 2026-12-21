import type { ProspectBriefPresentation } from './types'

export function prospectBriefEmailDraft(view: ProspectBriefPresentation, fileName: string) {
  const greeting = 'Good day,'
  const body = [
    greeting,
    '',
    `Please find attached a short B Covered briefing on ${view.businessName}.`,
    'It summarises publicly available information about the business and the cover areas we would like to discuss.',
    '',
    'This is not a quotation. We can walk through the points together at a time that suits you.',
    '',
    `Attachment: ${fileName}`,
    '',
    'Kind regards',
    view.brokerName || view.brokerageName,
  ].join('\n')

  return {
    to: view.email ?? '',
    subject: `B Covered · Business cover briefing for ${view.businessName}`,
    body,
  }
}

export function mailtoHref(draft: { to: string; subject: string; body: string }): string {
  const params = new URLSearchParams()
  params.set('subject', draft.subject)
  params.set('body', draft.body)
  const to = draft.to.trim()
  return `mailto:${to}?${params.toString()}`
}

/**
 * Download is already done by the caller.
 * Share the PDF when the browser can attach files; otherwise open the mail client
 * so the broker can attach the downloaded file.
 */
export async function shareProspectBriefPdf(opts: {
  blob: Blob
  fileName: string
  draft: { to: string; subject: string; body: string }
}): Promise<'shared' | 'mailto'> {
  const file = new File([opts.blob], opts.fileName, { type: 'application/pdf' })
  const canShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })

  if (canShareFiles && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        files: [file],
        title: opts.draft.subject,
        text: opts.draft.body,
      })
      return 'shared'
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'shared'
    }
  }

  window.location.href = mailtoHref(opts.draft)
  return 'mailto'
}
