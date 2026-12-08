import { saveBlobToCustomerDocument } from '@/lib/documents/api'
import { resolveDocumentLogoBytes } from '@/lib/documents/logo'
import { buildPolicySchedulePdf, uint8ToBlob } from '@/lib/documents/pdf'
import type { DataCategory } from '@/lib/supabase/category'
import { policyClaimsApi, type PolicyDetail } from '@/copilot/policyClaimsApi'

/** After an endorsement creates a new version, archive issued schedules for the prior and new versions. */
export async function archiveSchedulesAfterEndorsement(a: {
  category: DataCategory
  tenantId: string
  policyId: string
  newVersionId?: string | null
  brokerName?: string | null
}): Promise<{ archived: string[]; errors: string[] }> {
  const archived: string[] = []
  const errors: string[] = []
  let policy: PolicyDetail
  try {
    policy = await policyClaimsApi.policyDetail(a.category, a.policyId)
  } catch (e) {
    return { archived, errors: [e instanceof Error ? e.message : 'Could not load policy for schedule archive'] }
  }

  const versions = [...(policy.versions ?? [])].sort((x, y) => y.version_no - x.version_no)
  const targets = versions.slice(0, 2)
  if (a.newVersionId) {
    const hit = versions.find((v) => v.id === a.newVersionId)
    if (hit && !targets.some((t) => t.id === hit.id)) targets.unshift(hit)
  }

  const logoBytes = await resolveDocumentLogoBytes(a.tenantId)

  for (const ver of targets.slice(0, 2)) {
    try {
      const bytes = await buildPolicySchedulePdf({
        policy,
        versionId: ver.id,
        draft: false,
        brokerName: a.brokerName,
        logoBytes,
      })
      const result = await saveBlobToCustomerDocument({
        category: a.category,
        tenantId: a.tenantId,
        personId: policy.person_id,
        file: uint8ToBlob(bytes),
        fileName: `policy_schedule-${policy.policy_number ?? policy.reference}-v${ver.version_no}-issued.pdf`,
        mimeType: 'application/pdf',
        title: `Policy schedule ${policy.policy_number ?? ''} v${ver.version_no}`.trim(),
        docCategory: 'policy_schedule',
        source: 'archived_issue',
        status: 'issued',
        customerVisible: true,
        policyId: policy.policy_id,
        documentDate: new Date().toISOString().slice(0, 10),
        versionLabel: `v${ver.version_no}`,
        policyVersionId: ver.id,
        issued: true,
        ownerTable: 'policy_covers',
        ownerId: policy.policy_id,
      })
      archived.push(result.document_id)
    } catch (e) {
      errors.push(e instanceof Error ? e.message : `Failed to archive v${ver.version_no}`)
    }
  }
  return { archived, errors }
}
