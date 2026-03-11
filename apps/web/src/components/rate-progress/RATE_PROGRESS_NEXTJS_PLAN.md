# Rate-progress components – Next.js update & integration plan

## Current state

### Components (`apps/web/src/components/rate-progress/`)

| File | Purpose | Next.js notes |
|------|---------|---------------|
| **RateProgressList.tsx** | Displays rate progress logs (summary, per-item progress bars, expandable log rows). Builder: approve/reject pending. Uses `useState`, `PaymentPolicyBlurb`, `TimesheetLink`. | Needs `"use client"`. Not imported by any page. |
| **RateProgressForm.tsx** | Dialog to log progress: rate item, work date, quantity, notes, optional receipts. Uses `useState`, `toast`, `validateFile`, Calendar, file input. | Needs `"use client"`. Not imported by any page. |

### Data model (Supabase)

- **rate_progress_logs**: `job_id`, `bid_rate_item_id`, `subcontractor_id`, `quantity_completed`, `work_date`, `notes`, `receipt_urls` (text[]), `status` (pending | approved | rejected), `approved_at`, `rejection_reason`, `created_at`.
- **bid_rate_items**: `bid_id`, `description`, `unit`, `unit_rate`, `estimated_quantity`, etc. Used when bid `pricing_type = 'schedule_of_rates'`.

Rate progress applies only to jobs whose **accepted bid** has `pricing_type = 'schedule_of_rates'` and has at least one `bid_rate_item`.

### Current usage

- **None.** Neither `RateProgressList` nor `RateProgressForm` is imported by any page. They are ready to be wired into builder and subcontractor job detail when the job is a schedule-of-rates job.

---

## Next.js update plan

### 1. Mark components as Client Components

Both components use React state and browser APIs (file input, dialogs). Add at the top of each file:

| File | Action |
|------|--------|
| `RateProgressList.tsx` | Add `"use client";` at line 1. |
| `RateProgressForm.tsx` | Add `"use client";` at line 1. |

No other changes required for Next.js compatibility; existing imports (`@/components/*`, `date-fns`, `lucide-react`, `toast`, `validateFile`) are all client-safe.

### 2. Optional: shared types and barrel export

- **Shared types:** `RateProgressLog` and `RateItemInfo` / `RateItemOption` are already exported from `RateProgressList.tsx` and used by the form. Optionally add `index.ts` in `rate-progress/` that re-exports components and types for cleaner imports (e.g. `from '@/components/rate-progress'`).
- **Naming:** `RateItemInfo` (list) vs `RateItemOption` (form) are compatible (same shape). Can keep as-is or unify to a single type in a small `types.ts` if desired.

### 3. Styling and dependencies

- Use existing UI components and design tokens (Card, Badge, Button, Collapsible, Dialog, etc.). No styling change required for the Next.js update.
- `PaymentPolicyBlurb` is used only inside `RateProgressList` (a client component), so it stays in the client bundle when the list is used; no change needed there.

---

## Integration plan with pages

### Where to show rate progress

Rate progress should appear only when:

1. The job has an **accepted** bid.
2. The accepted bid has **`pricing_type = 'schedule_of_rates'`**.
3. The accepted bid has at least one **bid_rate_item** (so there are rate items to log progress against).

**Builder** sees: list of logs + approve/reject for pending entries (no form to add logs).  
**Subcontractor** sees: list of logs + **RateProgressForm** to submit new progress.

### Pages to integrate

| Page | File | Change |
|------|------|--------|
| Builder job detail | `(admin)/builder/jobs/[id]/BuilderJobDetailClient.tsx` | Add a **Rate progress** section below existing content (e.g. after `JobDetailDisputesClient` or after `JobDocumentsSection`). Section is visible only when the job’s accepted bid is `schedule_of_rates` and has `bid_rate_items`. Render a wrapper that fetches logs + rate items and passes them to `RateProgressList` with `userType="builder"` and `onApprove` / `onReject` handlers. |
| Subcontractor job detail | `(admin)/subcontractor/jobs/[id]/SubcontractorJobDetailClient.tsx` | Same idea: add a **Rate progress** section when the **current user’s** accepted bid is `schedule_of_rates` with rate items. Render list + **RateProgressForm**. Subcontractor does not approve/reject; they only submit new progress. |

### Data flow (recommended)

Introduce a small **data + UI** layer so job detail pages stay simple:

1. **Option A – Single wrapper component (recommended)**  
   Create **`RateProgressSection.tsx`** in `rate-progress/` (or in `jobs/` next to job detail clients):
   - Props: `jobId: string`, `userType: 'builder' | 'subcontractor'`, optional `subcontractorId?: string` (for builder: which accepted sub’s logs to show; for sub, use current user).
   - Inside the component:
     - Fetch accepted bid for job (and for builder, use accepted bid’s `subcontractor_id`; for subcontractor, filter by current user).
     - If `pricing_type !== 'schedule_of_rates'` or no `bid_rate_items`, return `null`.
     - Fetch `rate_progress_logs` for this `job_id` (and optionally `subcontractor_id` for builder).
     - Map `bid_rate_items` to `RateItemInfo` / `RateItemOption` shape.
     - Render `RateProgressList` with logs + rate items; if `userType === 'subcontractor'`, also render `RateProgressForm` and handle submit (insert into `rate_progress_logs`, upload receipts to storage if needed, then refetch).
   - Builder approve/reject: call Supabase `update('rate_progress_logs', { status: 'approved' | 'rejected', approved_at, rejection_reason })`, then refetch.

2. **Option B – Inline in job detail**  
   In `BuilderJobDetailClient` / `SubcontractorJobDetailClient`, extend the existing job+bid fetch to include `bids.pricing_type`, `bids.bid_rate_items(*)`, and optionally fetch `rate_progress_logs` in the same or a separate effect. Then conditionally render `RateProgressList` (+ form for sub) with the fetched data. More logic in the page, but no new component.

Recommendation: **Option A** keeps job detail pages cleaner and centralizes rate-progress logic and types.

### Receipt uploads (RateProgressForm submit)

The form currently passes `receipt_files?: File[]` to `onSubmit`. The parent (or `RateProgressSection`) must:

1. Upload files to Supabase Storage (e.g. `job-documents` or a dedicated `rate-progress-receipts` bucket), get public or signed URLs.
2. Insert into `rate_progress_logs` with `receipt_urls` set to the array of URLs.

If receipt upload is not implemented yet, the section can submit with `receipt_urls: []` until storage is wired up; the form already treats receipts as optional.

### Builder approve/reject

- **Approve:** `supabase.from('rate_progress_logs').update({ status: 'approved', approved_at: new Date().toISOString() }).eq('id', logId)`.
- **Reject:** Typically show a small dialog to collect `rejection_reason`, then `update({ status: 'rejected', rejection_reason })`. If no dialog exists yet, add a simple `RateProgressRejectDialog` (similar to `TimeLogRejectDialog`) or inline input.

---

## Files to touch (summary)

| Step | File | Action |
|------|------|--------|
| 1 | `apps/web/src/components/rate-progress/RateProgressList.tsx` | Add `"use client";` at top. |
| 2 | `apps/web/src/components/rate-progress/RateProgressForm.tsx` | Add `"use client";` at top. |
| 3 | New: `apps/web/src/components/rate-progress/RateProgressSection.tsx` (or under `jobs/`) | Client component: fetch bid + rate items + logs; render list (+ form for sub); handle submit, approve, reject; optional reject dialog. |
| 4 | `apps/web/src/app/(admin)/builder/jobs/[id]/BuilderJobDetailClient.tsx` | Import and render `<RateProgressSection jobId={jobId} userType="builder" />` (and pass accepted sub id if section needs it). Place after disputes or documents. |
| 5 | `apps/web/src/app/(admin)/subcontractor/jobs/[id]/SubcontractorJobDetailClient.tsx` | Import and render `<RateProgressSection jobId={jobId} userType="subcontractor" />`. Place after disputes or documents. |

Optional:

- `apps/web/src/components/rate-progress/index.ts` – barrel export components and types.
- `apps/web/src/components/rate-progress/RateProgressRejectDialog.tsx` – dialog for builder to enter rejection reason when rejecting a log.

---

## Consistency with existing patterns

- **Payments:** Aligns with `PAYMENTS_NEXTJS_PLAN.md`: `RateProgressList` uses `PaymentPolicyBlurb` (hourly) and is marked client; no change to `PaymentPolicyBlurb` itself.
- **Timesheets:** Same idea as `SubcontractorTimesheetsTab` / `BuilderTimesheetsTab` (fetch in wrapper, render list + policy blurb). Rate progress is the “schedule of rates” counterpart to time logs for hourly jobs.
- **Job detail:** Builder and subcontractor job pages already use client components and Supabase in `useEffect`/`useCallback`; adding a `RateProgressSection` follows the same pattern.

---

## Summary

1. **Next.js:** Add `"use client"` to `RateProgressList.tsx` and `RateProgressForm.tsx`; no other code changes required for compatibility.
2. **Integration:** Add a **Rate progress** section to builder and subcontractor job detail pages, shown only when the job’s accepted bid is `schedule_of_rates` with rate items. Use a single **RateProgressSection** (or equivalent) to fetch logs + rate items, render list (+ form for subcontractor), and handle submit/approve/reject.
3. **Data:** Use existing `rate_progress_logs` and `bid_rate_items` tables; RLS already supports builder and subcontractor. Implement receipt upload to storage when submitting new logs if the form is used with attachments.
