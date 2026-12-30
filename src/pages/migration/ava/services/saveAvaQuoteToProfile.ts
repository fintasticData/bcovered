import { supabase } from '@/lib/supabase/client'
import { buildProfileQuotePack } from '@/pages/migration/profile/avaQuotePack'
import type { AvaQuoteInline } from './qeViaAva'

export async function saveAvaQuoteToProfile(inline: AvaQuoteInline): Promise<{
  saved: boolean
  message: string
}> {
  if (!supabase) return { saved: false, message: 'Sign in to keep these quotes on your profile.' }
  const { data: session } = await supabase.auth.getSession()
  if (!session.session) {
    return { saved: false, message: 'Sign in to keep these quotes on your profile. Personal details stay hidden.' }
  }

  const pack = buildProfileQuotePack(inline)
  if (!pack.quotes.some((q) => q.quoted && q.monthlyPremium > 0)) {
    return { saved: false, message: 'There were no priced offers to save to your profile.' }
  }

  const { error } = await supabase.rpc('customer_profile_save_ava_quote', {
    p_comparison: pack,
    p_source: pack.source,
    p_description: pack.vehicleSummary,
    p_idempotency_key: null,
  })
  if (error) {
    return { saved: false, message: error.message || 'The quotes could not be saved to your profile.' }
  }
  return {
    saved: true,
    message: `${pack.demoLabel} Saved to Profile → Quotes. Personal details were redacted.`,
  }
}
