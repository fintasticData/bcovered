# Document management review

Goal: one shared document service across policies, claims, customers, and assets — not per-module silos.

Related: [END_TO_END_PLATFORM_AUDIT.md](./END_TO_END_PLATFORM_AUDIT.md) · migrations `0090` / `0091` · [`src/lib/documents/`](../../src/lib/documents/)

---

## 1. Shared service (preferred)

| Piece | Implementation |
|---|---|
| Metadata table | `customer_documents` (RLS, `tenant_id`, `data_category`) |
| List / register / auth | `pc_list_customer_documents`, `pc_register_customer_document`, `pc_authorize_document_access` |
| Policy wording link | `policies.wording_document_id`, `pc_set_policy_wording`, `pc_policy_wording_status` |
| Client API | [`src/lib/documents/api.ts`](../../src/lib/documents/api.ts) |
| UI reuse | [`CustomerDocumentsPanel.tsx`](../../src/broker/documents/CustomerDocumentsPanel.tsx) on client, policy, claim, `/my` |
| PDF generators | [`src/lib/documents/pdf.ts`](../../src/lib/documents/pdf.ts) + policy/claim workbenches |
| Access | Authorise RPC → **signed URL** (not permanent public URL for confidential docs) |

**Live DB:** table applied; **0 rows** as of audit (schema ready, no seed docs).

---

## 2. Storage buckets

| Bucket | Privacy | Used by |
|---|---|---|
| `media-docs` | Private | Default for `customer_documents` |
| `media-images` | Public (images) | Claim evidence photos, item photos |
| `media-videos` | Private | Media assets |
| `tenant-documents` | Private | Onboarding migration; **not referenced** by PAS document API |

Media registry: `media_assets` + `register_media_asset`. Path ACL via `app.can_access_media_path`.

---

## 3. Metadata coverage vs brief

| Brief field | Status |
|---|---|
| Document ID, tenant, customer, type, filename, bucket, path, MIME, size, uploaded by/date | Present / supported in register flow |
| Policy / claim / asset links | Supported via register params / owner patterns |
| Version / status / access classification | Partial — extend carefully on same table |
| Business ID | Via person/business page contexts |

---

## 4. Actions

| Action | Status |
|---|---|
| Upload / register | Working (code) |
| Download via signed URL | Working (code) |
| Preview | Partial (browser/PDF) |
| Replace with version history | Partial / Missing as first-class version chain |
| Classify / search | Partial |
| Link to records | Working via panel contexts |
| Generate PDF → save back | Partial (generate + register pattern exists) |
| Archive | Missing / weak |
| Print / export tabular | Partial (claims register export etc.) |

---

## 5. Parallel stores (do not grow)

| Store | Location | Risk |
|---|---|---|
| Onboarding `documents` | 17 rows; local onboarding UI | Second metadata model |
| `business_documents` | 0 rows | Unused twin — avoid |
| localStorage invoice/booking | Browser only | Not documents register |

**Rule:** New insurance document features must use `customer_documents` + `media-docs` (or images bucket for photos).

---

## 6. AI document processing

Russ/Ava aspirational: classify, extract policy numbers, schedules, renewals, missing docs.  
Today: claim Russ helpers (evidence/cover) — **not** general document extraction into authoritative fields without review.

**Rule:** AI-extracted values must be distinguishable and require approval before writing PAS fields.

---

## 7. Gaps / actions

| Gap | Sev | Action |
|---|---|---|
| Zero sample documents | P1 | Seed schedules/claim docs for demo Journey A |
| Generation types incomplete | P2 | Portfolio, renewal, commission PDFs later |
| Version history UX | P2 | Replace/version on same register |
| Onboarding vs PAS dual store | P2 | Bridge or freeze onboarding store |
| `tenant-documents` unused by PAS | P3 | Leave; do not add third client path |

---

## 8. Where to review

1. Policy detail → Documents tab  
2. Claim detail → Documents / evidence  
3. Customer Area client → Documents  
4. `/my` → Documents  
5. Generate schedule PDF from policy workbench → confirm register row (after seed/upload)

## Database

No DDL in Phase 0. Open: [`supabase/migrations/20261123_0090_customer_documents.sql`](../../supabase/migrations/20261123_0090_customer_documents.sql), [`0091`](../../supabase/migrations/20261123_0091_customer_documents_rpc_p_category.sql).
