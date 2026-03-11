# Time-tracking components – Next.js update & page integration plan

## Current state

### Time-tracking folder (`apps/web/src/components/time-tracking/`)

| File | Purpose | Next.js notes |
|------|---------|----------------|
| **TimeLogList.tsx** | Renders time logs (pending/approved/rejected), worker/materials breakdown, approve/reject for builder, PaymentPolicyBlurb, TimesheetLink. | Uses `useState`; no `"use client"` → **add `"use client"`**. |
| **TimeLogForm.tsx** | Dialog form: log time (detailed workers/hours or total value), materials + margin, timesheet/attachment uploads. | Uses `useState`, `toast`, file inputs, Dialog → **add `"use client"`**. Not imported by any page yet. |
| **TimesheetLink.tsx** | Button that creates Supabase signed URL and opens timesheet in new tab. | Uses `useState`, `supabase`, `toast` → **add `"use client"`** (if missing). |
| **TimeLogRejectDialog.tsx** | Dialog to select rejection reason and notes for a time log. | Uses `useState` → **add `"use client"`** (if missing). |

### Consumers of time-tracking components

| Consumer | Uses | Has "use client" | Used by page? |
|----------|------|------------------|---------------|
| **BuilderTimesheetsTab** | TimeLogList, TimeLogRejectDialog | Yes | Yes → `(admin)/builder/projects/[id]` (ProjectDetailTabContent, tab "timesheets") |
| **SubcontractorTimesheetsTab** | TimeLogList | No | **No** – not imported by any page |
| **RateProgressList** | TimesheetLink | Yes (per RATE_PROGRESS_NEXTJS_PLAN) | No |
| **TimeLogForm** | — | No | **No** – not imported anywhere (subcontractors have no UI to log time on BuildMatch jobs yet) |

### Pages that use time-tracking (direct or via tabs)

| Page / route | What uses time-tracking | Notes |
|--------------|-------------------------|--------|
| **Builder project detail** | `ProjectDetailTabContent` → `BuilderTimesheetsTab` (tab "timesheets") | Already integrated. Tabs live in `ProjectDetailClient.tsx`; content in `ProjectDetailTabContent.tsx`. |
| **Subcontractor project detail** | — | `(admin)/subcontractor/projects/[id]/page.tsx` is minimal (title + back link). No tabs; **SubcontractorTimesheetsTab** not used. |
| **Subcontractor job detail** | — | `SubcontractorJobDetailClient` has disputes, documents, activity, defects. No timesheets section; **SubcontractorTimesheetsTab** and **TimeLogForm** not used. |

---

## Next.js update plan

### 1. Add `"use client"` to time-tracking components

All four components use React state and/or browser APIs and must be Client Components so they work when composed under Next.js App Router.

| Action | File |
|--------|------|
| Add `"use client";` at top | `TimeLogList.tsx` |
| Add `"use client";` at top | `TimeLogForm.tsx` |
| Add `"use client";` at top (if missing) | `TimesheetLink.tsx` |
| Add `"use client";` at top (if missing) | `TimeLogRejectDialog.tsx` |

No other code changes required for Next.js compatibility in these files.

### 2. Ensure SubcontractorTimesheetsTab is a Client Component

`SubcontractorTimesheetsTab` uses `useEffect`, `useState`, and `useAuth` → add `"use client"` at the top if not already present.

### 3. Optional: shared types / barrel

- **TimeLog**, **WorkerDetail**, **MaterialDetail** are exported from `TimeLogList.tsx` and used by `TimeLogRejectDialog` and consumers. No change required.
- Optionally add `index.ts` in `time-tracking/` that re-exports components and types for cleaner imports (e.g. `from '@/components/time-tracking'`).

---

## Page integration plan

### Already integrated

- **Builder project detail**  
  - Route: `(admin)/builder/projects/[id]`.  
  - `ProjectDetailClient` has a "Timesheets" tab; `ProjectDetailTabContent` renders `BuilderTimesheetsTab` for that tab.  
  - No change required for the time-tracking Next.js update.

### Integration to do

#### A. Subcontractor job detail – Timesheets section (hourly jobs)

- **Route:** `(admin)/subcontractor/jobs/[id]`
- **File:** `SubcontractorJobDetailClient.tsx`
- **Goal:** For accepted **hourly** jobs, show a "Time logs" section where the subcontractor can:
  1. **View** existing time logs → use **SubcontractorTimesheetsTab** (needs `jobId`).
  2. **Add** new time logs → use **TimeLogForm** with `onSubmit` that:
     - Gets `bid_id` for this job + current user (accepted bid).
     - Inserts into `time_logs` (and uploads timesheet/attachments to storage if used).
     - Refetches so **SubcontractorTimesheetsTab** updates.

**Steps:**

1. In `SubcontractorJobDetailClient`, fetch the accepted bid for this job + profile to get `hourly_rate`, `margin_percent`, `bid_id`.
2. If the job has an accepted bid with `hourly_rate` (or equivalent “hourly” pricing), render:
   - A section heading, e.g. "Time logs".
   - **TimeLogForm** with `hourlyRate`, `marginPercent`, `onSubmit` that calls an API or Supabase to create the time log (and handle file uploads), then refetch.
   - **SubcontractorTimesheetsTab** with `jobId={jobId}` (it already fetches logs and hourly rate by job + profile).
3. Ensure **SubcontractorTimesheetsTab** has `"use client"` and is only mounted when `isAcceptedSub` and job is hourly so data is available.

**Data:** `TimeLogForm`’s `onSubmit` payload includes `hours_worked`, `workers_count`, `work_date`, `description`, `timesheet_file`, `attachment_files`, `total_amount`, `worker_details`, `material_items`, `materials_margin_applied`. The page (or a small helper) must map this to `time_logs` row + storage for files and optionally to `worker_details` / `material_items` JSON.

#### B. Subcontractor project detail – optional Timesheets tab

- **Route:** `(admin)/subcontractor/projects/[id]`
- **Current:** Page is minimal (title + back link).
- **Option:** When building out subcontractor project detail (e.g. with tabs for Overview, Jobs, Documents, **Timesheets**), add a "Timesheets" tab that either:
  - Lists jobs under the project and, per job, uses **SubcontractorTimesheetsTab** + **TimeLogForm** (same as job detail), or
  - Reuses a single job context if the project detail is focused on one job.

Defer until project detail is expanded; the main integration is **subcontractor job detail** (A).

### Summary of integration

| Page | Component(s) to integrate | When |
|------|---------------------------|------|
| Builder project detail | Already uses BuilderTimesheetsTab | No change |
| Subcontractor job detail | SubcontractorTimesheetsTab + TimeLogForm | Add "Time logs" section for hourly jobs |
| Subcontractor project detail | SubcontractorTimesheetsTab (optional) | When project detail gets tabs/content |

---

## Consistency and styling

- Use existing design tokens and UI components (`Card`, `Button`, `Dialog`, `Badge`, etc.) already used in time-tracking components.
- **PaymentPolicyBlurb** is used inside **TimeLogList**; no change needed (already aligned with PAYMENTS_NEXTJS_PLAN).
- **TimesheetLink** uses `toast` from `sonner`; keep as-is unless the app standardises on another toast API.

---

## Files to touch (summary)

| # | File | Action |
|---|------|--------|
| 1 | `apps/web/src/components/time-tracking/TimeLogList.tsx` | Add `"use client";` at line 1. |
| 2 | `apps/web/src/components/time-tracking/TimeLogForm.tsx` | Add `"use client";` at line 1. |
| 3 | `apps/web/src/components/time-tracking/TimesheetLink.tsx` | Add `"use client";` at line 1 if missing. |
| 4 | `apps/web/src/components/time-tracking/TimeLogRejectDialog.tsx` | Add `"use client";` at line 1 if missing. |
| 5 | `apps/web/src/components/subcontractor-projects/SubcontractorTimesheetsTab.tsx` | Add `"use client";` at line 1 if missing. |
| 6 | `apps/web/src/app/(admin)/subcontractor/jobs/[id]/SubcontractorJobDetailClient.tsx` | Add "Time logs" section for hourly jobs: fetch accepted bid (hourly_rate, margin_percent, bid_id), render TimeLogForm + SubcontractorTimesheetsTab; implement onSubmit (insert time_logs + uploads, then refetch). |

Optional:

- Add `apps/web/src/components/time-tracking/index.ts` re-exporting components and types.
- When building subcontractor project detail, add a Timesheets tab using SubcontractorTimesheetsTab (and optionally TimeLogForm per job).

---

## Dependencies

- **Payments:** TimeLogList uses `PaymentPolicyBlurb` (hourly); no change to PaymentPolicyBlurb (see PAYMENTS_NEXTJS_PLAN).
- **Rate progress:** RateProgressList uses TimesheetLink; adding `"use client"` to TimesheetLink does not affect it.
- **External jobs:** ExternalTimesheetsTab is separate (external job time logs); no change from this plan.
