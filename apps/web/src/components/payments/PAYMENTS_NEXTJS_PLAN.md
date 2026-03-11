# Payments components – Next.js update plan

## Current state

### Payments folder (`apps/web/src/components/payments/`)

| File | Purpose |
|------|---------|
| `PaymentPolicyBlurb.tsx` | Renders payment & rating policy text for fixed (milestones) or hourly (time logs) jobs. Props: `paymentType: 'fixed' \| 'hourly'`, `userType: 'builder' \| 'subcontractor'`. Pure presentational, no hooks or browser APIs. |

### Where `PaymentPolicyBlurb` is used

| Consumer | Usage | Page / route |
|----------|--------|---------------|
| **MilestoneList** | `<PaymentPolicyBlurb paymentType="fixed" userType={userType} />` | Via **JobDetailDisputesClient** → **BuilderJobDetailClient** or **SubcontractorJobDetailClient** |
| **TimeLogList** | `<PaymentPolicyBlurb paymentType="hourly" userType={userType} />` | Used by SubcontractorTimesheetsTab & BuilderTimesheetsTab (see below) |
| **RateProgressList** | `<PaymentPolicyBlurb paymentType="hourly" userType={userType} />` | RateProgressList is not currently imported by any page |

### Page integration (actual and potential)

- **Already integrated**
  - **Builder job detail**: `(admin)/builder/jobs/[id]` → `BuilderJobDetailClient` → `JobDetailDisputesClient` → `MilestoneList` → `PaymentPolicyBlurb`.
  - **Subcontractor job detail**: `(admin)/subcontractor/jobs/[id]` → `SubcontractorJobDetailClient` → `JobDetailDisputesClient` → `MilestoneList` → `PaymentPolicyBlurb`.

- **Not wired to any page**
  - **SubcontractorTimesheetsTab** (uses `TimeLogList` → `PaymentPolicyBlurb`): not imported anywhere. Natural place: subcontractor project/job detail (e.g. `subcontractor/projects/[id]` or job detail tabs).
  - **BuilderTimesheetsTab** (uses `TimeLogList` → `PaymentPolicyBlurb`): not imported anywhere. Natural place: builder project detail (e.g. `builder/projects/[id]`). Currently `ProjectDetailClient` has Overview, Documents, Invoices, Defects only.
  - **RateProgressList** (uses `PaymentPolicyBlurb`): not imported anywhere. Would fit in job detail or project views for rate-schedule (progress) jobs.

---

## Next.js update plan

### 1. Update `PaymentPolicyBlurb.tsx`

- **Keep as Server Component.** No state, no hooks, no event handlers – only props and static content. Do **not** add `"use client"`.
- **Optional:** Export a named type for the props (e.g. `PaymentPolicyBlurbProps`) for reuse and consistency.
- **Optional:** Add a short JSDoc describing when to use fixed vs hourly.
- No changes required to `@/components/ui/alert` usage; already compatible with Next.js.

### 2. Ensure consumers are correctly client/server

- **MilestoneList**: Uses `useState`, `useEffect` → must be a Client Component. It has no `"use client"` today; add `"use client"` at the top so it (and thus `PaymentPolicyBlurb`) renders correctly when used from `JobDetailDisputesClient` (which already has `"use client"`).
- **TimeLogList**: Uses `useState` → add `"use client"` if not already present (so any parent that imports it doesn’t break).
- **RateProgressList**: Uses `useState` → add `"use client"` if not already present.

Because `PaymentPolicyBlurb` is used only inside these client components, it will be part of the client bundle for those trees; no need to change its implementation.

### 3. Integration checklist with pages

- **No change required** for:
  - `(admin)/builder/jobs/[id]` (BuilderJobDetailClient)
  - `(admin)/subcontractor/jobs/[id]` (SubcontractorJobDetailClient)
- **Optional follow-up** (integrate payments-related UI into more views):
  - Add a **Timesheets** tab to builder project detail that renders `BuilderTimesheetsTab` (e.g. in `ProjectDetailClient.tsx`).
  - Add project/job detail for subcontractor that includes **SubcontractorTimesheetsTab** (and optionally **RateProgressList** for rate jobs) so `TimeLogList` and `PaymentPolicyBlurb` are reachable there too.

### 4. Consistency and styling

- Use existing design tokens and `Alert`/`AlertDescription` from `@/components/ui/alert` (already used).
- Keep copy and structure of `PaymentPolicyBlurb` as-is unless product requests changes; no styling change required for the Next.js update.

### 5. Files to touch (summary)

| Action | File |
|--------|------|
| Optional: export props type, JSDoc | `apps/web/src/components/payments/PaymentPolicyBlurb.tsx` |
| Add `"use client"` if missing | `apps/web/src/components/milestones/MilestoneList.tsx` |
| Add `"use client"` if missing | `apps/web/src/components/time-tracking/TimeLogList.tsx` |
| Add `"use client"` if missing | `apps/web/src/components/rate-progress/RateProgressList.tsx` |
| Optional: add Timesheets tab | `apps/web/src/app/(admin)/builder/projects/[id]/ProjectDetailClient.tsx` |
| Optional: use tabs in project/job detail | `apps/web/src/app/(admin)/subcontractor/projects/[id]/page.tsx` (and any job-level tabs) |

---

## Summary

- **Payments components**: Only `PaymentPolicyBlurb`; it’s already Next-friendly. Keep it as a Server Component and optionally tighten types/docs.
- **Integration**: Already used on builder and subcontractor **job detail** pages via **MilestoneList**. **TimeLogList** and **RateProgressList** use it but are not yet mounted on any page; adding a Timesheets (and optionally rate progress) tab to project/job detail pages would complete integration.
