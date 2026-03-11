# Calendar Components – Next.js Update Plan

## Summary

Calendar components under `apps/web/src/components/calendar/` have been updated for Next.js App Router and integrated with the pages that use them.

---

## 1. Changes Made

### 1.1 Router: React Router → Next.js

- **`EventDetailSheet.tsx`**
  - Replaced `useNavigate` from `react-router-dom` with `useRouter` from `next/navigation`.
  - "View Job" now uses `router.push(jobPath)`.
  - Job paths unchanged: `/builder/jobs/:id` and `/subcontractor/jobs/:id` (correct for App Router under `(admin)`).

### 1.2 Client Components

All calendar components that use hooks or browser APIs now have `"use client"` at the top:

| Component | Notes |
|-----------|--------|
| `CalendarView.tsx` | useState, useCalendar |
| `EventDetailSheet.tsx` | useRouter |
| `EventDialog.tsx` | useState, useEffect |
| `SiteDiaryDialog.tsx` | useState, useEffect, useAuth, useSiteDiary |
| `ShareSiteDiaryDialog.tsx` | useState, useEffect, useAuth, useToast |
| `ShareSubSiteDiaryDialog.tsx` | useState, useEffect, useAuth, useToast |
| `SubSiteDiaryDialog.tsx` | useState, useEffect, useAuth, useToast |
| `SiteDiaryPhotoUploader.tsx` | useState, useRef, useToast |
| `SiteDiaryNoteTemplates.tsx` | useState, useEffect, useAuth |

### 1.3 Page Integration

- **Builder calendar** (`app/(admin)/builder/calendar/page.tsx`)
  - Already used: `CalendarView`, `SiteDiaryDialog`, `ShareSiteDiaryDialog`.
  - No changes required; page already has `"use client"` and correct imports.

- **Subcontractor calendar** (`app/(admin)/subcontractor/calendar/page.tsx`)
  - **Before:** Stub with title and description only.
  - **After:** Full calendar experience:
    - `CalendarView` with `userRole="subcontractor"`.
    - `SubSiteDiaryDialog` for creating/editing site diary entries.
    - `ShareSubSiteDiaryDialog` for sharing site diary.
    - Wrapped in `FeatureGate` (feature `"calendar"`) to match builder.
    - Refreshes calendar after site diary save via `calendarKey`.

---

## 2. Where Calendar Components Are Used

| Consumer | Components used |
|----------|------------------|
| `(admin)/builder/calendar/page.tsx` | CalendarView, SiteDiaryDialog, ShareSiteDiaryDialog |
| `(admin)/subcontractor/calendar/page.tsx` | CalendarView, SubSiteDiaryDialog, ShareSubSiteDiaryDialog |
| `components/projects/BuilderSiteDiaryTab.tsx` | SiteDiaryDialog |
| `components/subcontractor-projects/SubcontractorSiteDiaryTab.tsx` | SiteDiaryPhotoUploader |

`EventDialog` and `EventDetailSheet` are used only inside `CalendarView`.  
`SiteDiaryNoteTemplates` is used inside `SiteDiaryDialog` and `SubSiteDiaryDialog`.

---

## 3. Optional Follow-ups

- **Dynamic import:** If you want to reduce initial JS for the calendar route, consider `next/dynamic` for `CalendarView` (and optionally the dialogs) with a small loading state.
- **Server data:** Calendar events are still loaded client-side via `useCalendar` (Supabase). For better TTFB you could add a server component that prefetches or passes initial month data and keep mutations client-side.
- **Subcontractor project filter:** Builder calendar has project tabs; subcontractor does not. If needed, add a job filter and pass `selectedJobId` into `CalendarView`.

---

## 4. Files Touched

- `apps/web/src/components/calendar/EventDetailSheet.tsx` – Next.js router + `"use client"`.
- `apps/web/src/components/calendar/CalendarView.tsx` – `"use client"`.
- `apps/web/src/components/calendar/EventDialog.tsx` – `"use client"`.
- `apps/web/src/components/calendar/SiteDiaryDialog.tsx` – `"use client"`.
- `apps/web/src/components/calendar/ShareSiteDiaryDialog.tsx` – `"use client"`.
- `apps/web/src/components/calendar/ShareSubSiteDiaryDialog.tsx` – `"use client"`.
- `apps/web/src/components/calendar/SubSiteDiaryDialog.tsx` – `"use client"`.
- `apps/web/src/components/calendar/SiteDiaryPhotoUploader.tsx` – `"use client"`.
- `apps/web/src/components/calendar/SiteDiaryNoteTemplates.tsx` – `"use client"`.
- `apps/web/src/app/(admin)/subcontractor/calendar/page.tsx` – Full calendar + site diary integration.
