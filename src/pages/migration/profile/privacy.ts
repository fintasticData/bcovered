/** Shared community and news copy must stay free of personal details. */
const POLICY_REFERENCE =
  /\b(?:policy|claim|quote)\s*(no\.?|number|#)?\s*([A-Z0-9-]{5,})\b/gi

function hasPolicyReference(text: string): boolean {
  for (const match of text.matchAll(POLICY_REFERENCE)) {
    const marker = match[1]
    const id = match[2]
    if (marker || /\d/.test(id)) return true
  }
  return false
}

export function communityPrivacyProblem(text: string): string | null {
  const value = text.trim()
  if (!value) return 'Write the post before publishing.'
  if (/\b\d{13}\b/.test(value)) return 'Leave ID numbers out of community posts.'
  if (/(?:\+27|0)[6-8]\d{8}/.test(value.replace(/[\s-]/g, ''))) return 'Leave phone numbers out of community posts.'
  const emails = value.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) ?? []
  if (emails.some((email) => !/@(?:mail\.)?bcovered\.co\.za$/i.test(email))) {
    return 'Leave personal email addresses out of community posts.'
  }
  if (hasPolicyReference(value)) {
    return 'Leave policy, claim and quote numbers out of community posts.'
  }
  return null
}

/** Strip personal numbers before saved chats or mailbox hints are sent to Ava. */
export function redactForAva(text: string): string {
  return text
    .replace(/\b\d{13}\b/g, '[ID removed]')
    .replace(/(?:\+27|0)[\s-]*[6-8](?:[\s-]*\d){8}/g, '[phone removed]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, (email) => (
      /@(?:mail\.)?bcovered\.co\.za$/i.test(email) ? email : '[email removed]'
    ))
}
