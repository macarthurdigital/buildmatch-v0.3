# Bid Process and Tender Comparison

## Overview

The app supports a full bid (tender) flow: **subcontractors** submit bids on **builder** jobs, and **builders** view, compare, and accept or reject bids. The **Tender Comparison** feature lets builders compare multiple pending bids side-by-side (price, scope, timeline, ratings, etc.) before deciding.

---

## 1. Bid Process

### 1.1 Data Model

- **Table:** `bids`
- **Key fields:**
  - `job_id`, `subcontractor_id`, `amount`, `message`, `estimated_days`
  - `pricing_type`: `'fixed'` or `'hourly'`
  - `hourly_rate`, `estimated_hours`, `estimated_workers`, `duration_type` (for hourly)
  - `exclusions`, `inclusions` (scope; used in tender comparison)
  - `is_gst_inclusive`, `swms_url`
  - **Status:** `bid_status` enum: `'pending' | 'accepted' | 'rejected' | 'withdrawn'`
- **Related:** `bid_milestones` — proposed payment milestones for **fixed-price** bids (stored per bid; copied to `job_milestones` when the bid is accepted).

Relevant schema: `DATABASE_SCHEMA.md` (bids and bid_milestones). Migrations: `supabase/migrations/20260205220458_*.sql` (exclusions/inclusions), `20251208102826_*.sql` (bid_status).

---

### 1.2 Subcontractor: Submitting a Bid

**Where:** `src/pages/subcontractor/JobDetail.tsx`

1. **Eligibility**  
   Subcontractor can only bid on jobs they’re allowed to see (open/public or invited). They see job details, builder info, and (optionally) “worked with builder before” (from completed jobs with that builder).

2. **Bid form**  
   - **Pricing:** Fixed price (single amount) or Hourly (hourly rate + estimated hours/workers/duration).
   - **Scope:** Inclusions and exclusions (required in practice: submitting without either triggers a “scope skip” confirmation — `handleBidFormSubmit` / `showScopeSkipDialog`).
   - **Other:** Message, estimated days, GST inclusive toggle, optional SWMS upload.
   - **Fixed price:** Proposed milestones (via `ProposedMilestonesForm`) must sum to the bid total; all milestones need a title.

3. **Submit flow** (`handleSubmitBid`)  
   - Validates milestone total vs bid total (fixed) and milestone titles.
   - Uploads SWMS if a new file is selected.
   - **Update:** If there’s an existing (editable) bid for this job, the row is updated.
   - **New bid:** If there’s a **withdrawn** bid for this job/subcontractor, it’s reactivated with `status = 'pending'` and new data; otherwise a new row is inserted.
   - For **fixed price**, writes/overwrites `bid_milestones` for that bid.
   - Sends a **notification** to the builder (`bid_received`).

4. **Withdraw** (`handleWithdrawBid`)  
   Sets bid `status = 'withdrawn'`. Form is reset so the subcontractor can submit a new bid later.

Relevant types: `src/lib/types.ts` (`Bid`). Subcontractor profile GST comes from `subcontractor_profiles` and is used for display/payout logic.

---

### 1.3 Builder: Viewing and Deciding on Bids

**Where:** `src/pages/builder/JobDetail.tsx`

1. **Loading bids**  
   `fetchJobDetails` loads bids for the job with subcontractor profile (name, company, `subcontractor_profile`: trades, experience, `is_gst_registered`, etc.) and `bid_milestones`. Ratings for all bidding subcontractors are fetched via `fetchProfileRatings` and stored in `subcontractorRatings`.

2. **Derived state**  
   - `pendingBids = bids.filter(b => b.status === 'pending')`
   - `acceptedBid = bids.find(b => b.status === 'accepted')`

3. **UI**  
   The Bids card lists: accepted bid (if any) — `AcceptedBidSection` + `BidCard` with `isAccepted`; pending bids — each with **Accept** and **Reject**; rejected and withdrawn sections (read-only). **Compare Bids** button is shown only when `pendingBids.length >= 2`; it opens `TenderComparisonDialog`.

4. **Accept bid** (`handleAcceptBid`)  
   - Calls Supabase RPC **`accept_bid`** with `_bid_id` and `_job_id`.
   - Backend (see `supabase/migrations/20251217003158_*` and later versions): ensures current user is the job’s builder; job must be `open`; no other bid for that job can be `accepted`. Marks the chosen bid `accepted`, all other **pending** bids `rejected`, and job `in_progress`.
   - **Frontend after success:** If the bid is **fixed price** and has `bid_milestones`, creates `job_milestones` from them (same titles/amounts/order). Notifies the subcontractor (`bid_accepted`). Refreshes job data.

5. **Reject bid** (`handleRejectBid`)  
   Updates the bid to `status = 'rejected'` and notifies the subcontractor (`bid_rejected`).

`BidCard` shows subcontractor name, company, rating, price (with GST handling when `is_gst_registered`), estimated days, and expandable details; for pending bids with `showActions` (job open) it shows Accept/Reject.

---

## 2. Tender Comparison

### 2.1 Purpose

The **Tender Comparison** dialog helps builders compare **pending** bids on a level playing field: same criteria (price, type, timeline, ratings, experience, GST, **exclusions**, **inclusions**, notes). It highlights that a lower price with more exclusions may end up costing more once scope is added back.

### 2.2 Where It Lives

- **Component:** `src/components/bids/TenderComparisonDialog.tsx`
- **Used in:** `src/pages/builder/JobDetail.tsx` — opened when the builder clicks **Compare Bids** (only when there are at least 2 pending bids).

### 2.3 Props

- `open`, `onOpenChange`: dialog visibility.
- `bids`: full list of bids (component filters to `status === 'pending'` for selection and table).
- `ratings`: `Map<subcontractor_id, { avgRating, totalReviews }>`.
- `insuranceRequired`: from the job (passed but not used in the current UI).

### 2.4 Behaviour

1. **Selection**  
   By default, all **pending** bids are selected. If there are more than two bids, checkboxes at the top let the builder include/exclude which bids appear in the table. At least **two** selected bids are required to show the comparison table; otherwise a short “Select at least 2 bids to compare” message is shown.

2. **Comparison table (rows)**  
   - **Price** — For GST-registered subcontractors, price shown is inc GST (via `calculateGST`); “Lowest” badge on the cheapest.
   - **Type** — Fixed price vs Hourly (and hourly rate if applicable).
   - **Timeline** — Estimated days or estimated hours.
   - **Rating** — Average rating and review count, or “New”.
   - **Experience** — Years from `subcontractor_profile`.
   - **GST Registered** — Yes/No.
   - **Exclusions** — Highlighted (amber); “Not Specified” if empty.
   - **Inclusions** — Green tint; “Not Specified” if empty.
   - **Notes** — Bid message.
   - **Submitted** — Bid `created_at` date.

3. **Pricing logic**  
   `getPrice(bid)`: if subcontractor is GST registered, returns inc-GST amount; otherwise returns bid amount. `lowestPrice` is the minimum of these displayed prices among selected bids; the lowest gets the “Lowest” badge.

4. **Warning**  
   If any selected bid has exclusions and at least two are selected, a short warning is shown: a lower-priced bid with exclusions may cost more once missing scope is added — compare inclusions/exclusions before accepting.

### 2.5 Important Details

- Only **pending** bids are selectable and compared; accepted/rejected/withdrawn are not part of the comparison.
- Exclusions and inclusions are the main “level the bid” mechanism; the dialog and schema support this via `bids.exclusions` and `bids.inclusions`.

---


