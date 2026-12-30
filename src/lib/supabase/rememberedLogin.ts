/** Last successful live login email. Passwords stay with the browser password manager and Supabase session storage. */
const LAST_EMAIL_KEY = 'bcovered_last_login_email'

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/** Email to prefill on sign-in and password-reset forms. */
export function rememberedLoginEmail(): string {
  try {
    return storage()?.getItem(LAST_EMAIL_KEY)?.trim() ?? ''
  } catch {
    return ''
  }
}

/** Keep the last live login email. Seeded `.demo` identities are ignored. */
export function rememberLoginEmail(email: string | null | undefined) {
  const value = email?.trim().toLowerCase() ?? ''
  if (!value || /\.demo$/i.test(value)) return
  try {
    storage()?.setItem(LAST_EMAIL_KEY, value)
  } catch {
    /* storage blocked */
  }
}
