import { useEffect } from 'react'
import { dataCategory, type DataCategory } from '@/lib/supabase/category'

/**
 * Migration App is a demo area until live cutover.
 * Force `sample` (UI: Demo) while mounted; restore previous category on leave.
 */
export function useLockDemoCategory() {
  useEffect(() => {
    const previous: DataCategory = dataCategory.get()
    if (previous !== 'sample') dataCategory.set('sample')
    return () => {
      // Leave previous preference intact only if user had live elsewhere;
      // do not flip to live automatically — stay sample unless they left on live.
      if (previous === 'live') dataCategory.set('live')
    }
  }, [])
}
