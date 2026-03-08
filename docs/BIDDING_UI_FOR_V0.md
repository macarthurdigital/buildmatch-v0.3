# Bidding UI — Reference for v0.dev

Use this document to redesign or update the bidding UI in v0.dev. It describes layout, components, copy, and states for both **builder** and **subcontractor** flows.

---

## 1. Overview

- **Builders** see a **Bids** section on the job detail page: list of bids (accepted, pending, rejected, withdrawn), **Compare Bids** when 2+ pending, and **BidCard** per bid with Accept/Reject and expandable details.
- **Subcontractors** use a **Submit a Bid** / **Your Bid** card on the job detail page (pricing, scope, milestones, insurance, contract preview) and a **My Bids** page to track all submitted bids with status filter.

---

## 2. Builder: Bids Section

**Location:** Job detail page (builder), right-hand or main content area.

### 2.1 Container

- **Title:** `Bids (N)` where N = total number of bids.
- **Empty state (no bids):**  
  Centered text: `No bids received yet`
- **When there are bids:** Sections below in order.

### 2.2 Accepted Bid (if any)

- Wrapper: Rounded box, primary border (e.g. 2px), light primary background (e.g. primary/5).
- Header row: Check icon + label **Accepted Bid** (primary color, semibold).
- Then render one **BidCard** for the accepted bid with `isAccepted` (see BidCard below).

### 2.3 Pending Bids

- **Heading:** `Pending Bids` (muted).
- **Action:** If `pendingBids.length >= 2`, show a button: **Compare Bids** (outline, small). Click opens **Tender Comparison** dialog.
- List: One **BidCard** per pending bid with **Accept** and **Reject** actions (only when job status is "open").

### 2.4 Rejected Bids

- **Heading:** `Rejected Bids` (muted).
- List: One **BidCard** per rejected bid, read-only (no actions), slightly muted (e.g. opacity 60%).

### 2.5 Withdrawn Bids

- **Heading:** `Withdrawn Bids` (muted).
- List: One **BidCard** per withdrawn bid, read-only, with a small **Withdrawn** badge; slightly muted.

---

## 3. Builder: BidCard (single bid)

**Used in:** Bids section for each bid (accepted, pending, rejected, withdrawn).

### 3.1 Layout

- Card with border; if accepted: accent background + ring. If rejected/withdrawn: reduced opacity.
- **Withdrawn:** Show badge at top: `Withdrawn` (outline, muted).

### 3.2 Header (always visible)

- **Row 1:** Subcontractor name (link to profile), star icon + rating (e.g. "4.2"), review count in parentheses, or **New** badge if no reviews. If accepted: **Accepted** badge (accent).
- **Row 2 (optional):** Company name (muted, link to profile).
- **Link:** "View full profile" with user icon.
- **Row 3:**  
  - **Price:** Bold; if GST registered show amount + "(inc GST)". Else show amount only.  
  - **Timeline:** Clock icon + "X days" if `estimated_days`.  
  - If cost-plus: "Cost + X% margin". If schedule of rates: "N rate item(s), est. total $X".
- **Actions:**  
  - **View** / **Hide** (outline, small) toggles expanded section.  
  - If pending and job open: **Accept** (primary green, e.g. emerald-600) and **Reject** (red).

### 3.3 Expanded section (when "View" clicked)

- **Message** (if any): Muted text.
- **GST:** If GST registered, show GST breakdown (subtotal ex GST, GST 10%, total inc GST) and GST badge.
- **Fixed price:** Proposed milestones list (titles + amounts, total).
- **Hourly:** Box with hourly rate, workers, estimated hours, total estimate.
- **Cost plus:** Est. cost + margin %, est. total.
- **Schedule of rates:** Table — Description, Unit, Rate, Qty, Total; then "Est. total $X".
- **Experience:** Badge e.g. "X yrs exp" if available.
- **Footer:** "Submitted X ago" (relative time) + **Message** button (outline) + (if pending) **Reject** button (red) with confirmation.

### 3.4 Accept bid dialog

- **Title:** `Accept this bid?`
- **Body:**  
  - "You are about to accept the bid from **{name}**. This will notify the subcontractor and begin the project setup process."  
  - GST breakdown box (subtotal ex GST, GST 10%, total inc GST) when applicable.  
  - Button: "Preview draft contract" (outline).  
  - Small print: "By clicking 'Yes, Accept bid', you confirm that you have reviewed the Subcontractor Agreement and agree to be bound by its terms. This engagement will be contracted and paid exclusively through BuildMatch in accordance with the Master Terms of Service." (link to /terms)
- **Footer:** **Cancel** | **Yes, Accept bid** (green).

### 3.5 Reject bid dialog

- **Title:** `Reject this bid?`
- **Body:** "Are you sure you want to reject the bid from **{name}**? They will be notified that their bid was not accepted."
- **Footer:** **Cancel** | **Yes, Reject Bid** (red).

---

## 4. Builder: Tender Comparison Dialog

**Trigger:** "Compare Bids" button when there are at least 2 pending bids.

### 4.1 Dialog

- **Title:** Icon (warning/alert, amber) + `Tender Comparison`
- **Description:** "Compare bids side-by-side to level the playing field. Pay attention to exclusions — a cheaper bid may cost more once you add back missing scope."

### 4.2 Bid selector (when more than 2 pending bids)

- Row of checkboxes; each label = subcontractor company name or full name (link to profile).
- At least two bids must be selected to show the table.

### 4.3 Empty state

- If fewer than 2 selected: Centered text: `Select at least 2 bids to compare.`

### 4.4 Comparison table

- **Columns:** One per selected bid. Header per column: User icon + company/full name; optional second line = full name if company shown.
- **Rows (criteria):**
  1. **Price** — Amount (inc GST if applicable). "Lowest" badge (emerald) on cheapest.
  2. **Type** — Badge: Fixed Fee / Timesheet / Cost Plus / Rate schedule; if hourly show "$X/hr", if cost-plus show "+ X% margin".
  3. **Timeline** — "X days" or "Est. X hrs" or "Not specified".
  4. **Rating** — Star + average + (count), or **New** badge.
  5. **Experience** — "X years" or "—".
  6. **GST Registered** — Checkmark (green) or "No".
  7. **Exclusions** — Amber-tinted row; text or "Not Specified" (emphasized).
  8. **Inclusions** — Green-tinted row; text or "Not Specified" (emphasized).
  9. **Notes** — Bid message or "—".
  10. **Submitted** — Date (e.g. "dd MMM yyyy").

### 4.5 Warning (when any selected bid has exclusions)

- Box: Amber background/border, alert icon.  
  **Copy:** "**Level the bid:** A lower-priced bid with exclusions may cost more once you add back missing scope items. Compare what's included before accepting."

---

## 5. Subcontractor: Submit / Your Bid Card

**Location:** Job detail page (subcontractor), main column or sidebar.

### 5.1 Header

- **Title:** `Submit a Bid` or `Your Bid` (if already bid).
- If existing bid: **Badge** — Pending (secondary) / Accepted (default) / Rejected (destructive) / Withdrawn.

### 5.2 States

- **Job not open, bid not accepted:** Centered text: `This job is no longer accepting bids`
- **Bid accepted:**  
  - "Congratulations! Your bid was accepted."  
  - Large amount: e.g. "$50,000"  
  - "X of Y milestones paid" or "Waiting for builder to set up payment milestones"
- **Withdrawn:** "You have withdrawn your bid for this job"
- **Otherwise:** Show the bid form below.

### 5.3 Bid form — Pricing type

- **Label:** `Pricing Type`
- **Options (radio, 2x2 grid):**
  - **Fixed Fee** — "Lump sum with milestones"
  - **Timesheet** — "Hourly rate; submit weekly timesheets, paid on approved actuals"
  - **Cost Plus** — "Actual costs + margin; weekly timesheets and receipts, paid on approved actuals"
  - **Rate schedule** — "Agreed rate list: unit rates × actual quantities (no fixed total upfront)"
- Selected option: border primary, light primary background.

### 5.4 Fixed Fee

- **Label:** `Your Bid Amount ($)`  
- **Input:** number, placeholder "Enter your bid amount", min 1, required.
- **Estimated Days:** `Estimated Days to Complete`, placeholder "e.g. 5", number, min 1.

### 5.5 Timesheet (hourly)

- **Hourly Rate ($ per worker)** — number, placeholder "e.g. 75", required.
- **Number of Workers** — number, placeholder "e.g. 3", required.
- **Estimated Duration** — number, placeholder "e.g. 40", required.
- **Unit** — Select: Hours | Days (8hrs) | Weeks (40hrs).
- **Summary box:** "$X/hr × N workers" → "$Y/hr", "× Z hours/days/weeks (total hours)", "Total Estimate $W".

### 5.6 Cost Plus

- **Estimated Cost ($)** — placeholder "e.g. 50000", required. Helper: "Your estimated cost base. Final amount = cost + margin%."
- **Margin (%)** — placeholder "e.g. 15", min 0, max 100, step 0.5.

### 5.7 Rate schedule

- **Rate schedule form:** List of items; each: Description, Unit, Unit rate, Estimated quantity; line total; add/remove rows. (Est. total derived from sum of line totals.)
- **Optional proposed milestones:** After the rate schedule, subcontractors may add payment milestones (same as Fixed Fee); amounts must sum to the rate schedule estimated total. If provided, the builder sees them and they are used on accept; otherwise one milestone is created for the full amount.

### 5.8 Common (after amount > 0)

- **GST (if registered):**  
  - Toggle: "Amount includes GST".  
  - Helper: "Your quote includes 10% GST" or "GST will be added to your quote".  
  - **Payout summary:** Builder pays (inc GST), BuildMatch fee (inc GST), You get paid (net). Optional breakdown list.
- **Non-GST:** Message: "No GST applies to your quotes" + GST badge.
- **Fixed only:** **Proposed milestones** — list of milestones (title + amount); must sum to bid total; all titles required.
- **Rate schedule (optional):** **Proposed milestones** — optional payment milestones (title + amount); if provided, must sum to the estimated total from the rate schedule; all titles required. If provided, they are used on accept; otherwise a single milestone is created.

### 5.9 Scope & message

- **Inclusions (optional)** — Textarea, placeholder "e.g. labour, materials, permits covered by this price". Helper: "Builders use this to compare bids. Listing inclusions helps your bid stand out."
- **Exclusions (optional)** — Textarea, placeholder "e.g. materials supplied by builder, council permits". Helper: "Items not covered by your quote. Helps avoid scope creep."
- **Message to Builder (optional)** — Textarea, placeholder "Describe your experience, approach, or any questions..."

### 5.10 Quote validity

- **Label:** `Quote Valid For`
- **Select:** 14 days | 30 days | 60 days.
- Helper: "Your quoted price is valid for this many days from submission."

### 5.11 Insurance & compliance

- **Section title:** Shield icon + "Insurance & Compliance".
- If insurance expired: Warning box — "Your insurance has expired. Please update your profile to continue bidding."
- **Public Liability Insurance** — Toggle; if on, show policy number, expiry, "View Certificate" link.
- **Workers Compensation** — Same pattern.
- **Professional Indemnity (PI)** — Read-only: "Declared" or "Not Declared / Held"; if declared, policy/expiry/link.
- If job requires insurance and PL not ticked: "This job requires insurance. Your bid may be rejected without it."
- **Checkbox:** "I warrant that my insurance policies are current, provide adequate coverage for this specific scope of work, and I will maintain this coverage for the duration of the project."

### 5.12 Contract & terms

- **Button:** "Preview Draft Contract" (outline). If not done yet: "You must preview the Draft Contract before submitting your bid."
- **Checkbox:** "I have reviewed the Draft Contract and agree that if accepted, this will form a binding contract as per the Terms of Service." (link to /terms). Disabled until preview done.

### 5.13 Documents

- **Label:** `Additional Documents (SWMS / Insurance etc.)`
- Helper: "Attach relevant documents for this job (optional)"
- File input: PDF, Word, or image. "Click to upload document", "PDF, Word, or image files". When file selected: show name + remove (X).

### 5.14 Submit actions

- **Primary button:** "Submit Bid" or "Update Bid" (if editing). Disabled when: submitting, or preview not done, or terms not accepted, or expired insurance, or warranty not accepted.
- If existing pending bid: **Withdraw Bid** (outline, full width below).

### 5.15 Dialogs

- **Missing scope:** Title "Missing Inclusions & Exclusions" (alert icon). Body: "Bids with clear inclusions/exclusions are less likely to be disputed and more likely to be accepted. Are you sure you want to skip?" Footer: "Go Back & Add Details" | "Submit Without".
- **Confirm submit/update:** Title "Submit Bid?" or "Update Bid?". Body: Short confirmation + box with Total Bid Amount, quote validity, BuildMatch fee %. Then agreement text and bullet list (contract via BuildMatch, milestone schedule, Terms of Service). Footer: **Cancel** | **Confirm Submission** or **Confirm Update**.

---

## 6. Subcontractor: My Bids page

**Location:** Dedicated page "My Bids" — "Track the status of all your submitted bids".

### 6.1 Filter

- **Select:** "Filter by status", width ~180px.  
  Options: **All Bids** | **Pending** | **Accepted** | **Unsuccessful** | **Withdrawn**.

### 6.2 Empty (no bids)

- Icon (e.g. clipboard), "You haven't submitted any bids yet", button **Browse Available Jobs** (link to jobs list).

### 6.3 Empty (filter no match)

- "No bids match this filter".

### 6.4 Bid list (cards)

Each card:

- **Header:**  
  - **Title:** Job title.  
  - **Badges:** Trade (e.g. Carpentry); optional "Site Visit Pending/Accepted/Rejected".  
  - **Status badge:** Pending (accent) / Accepted (green) / Unsuccessful (red) / Withdrawn (muted).
- **Grid (2–4 cols):**  
  - Amount (dollar icon + "$X")  
  - Estimated days (clock + "X days") if set  
  - Location (map pin + text) if set  
  - Date (calendar + "dd MMM yyyy")
- **If accepted:** Payout summary (BuildMatch fee rate, quote before GST, GST, builder pays, fee, you get paid net).
- **Message:** If present, line-clamp 2, quoted: "{message}".
- **Button:** "View Job Details" (outline, small) → job detail page.

---

## 7. Copy checklist (for v0)

- **Bids section:** "Bids (N)", "No bids received yet", "Accepted Bid", "Pending Bids", "Compare Bids", "Rejected Bids", "Withdrawn Bids".
- **BidCard:** "View" / "Hide", "Accept", "Reject", "View full profile", "(inc GST)", "New", "Accepted", "Withdrawn", "Message", "Yes, Accept bid", "Yes, Reject Bid", "Preview draft contract", "Generating preview…".
- **Tender comparison:** "Tender Comparison", "Select at least 2 bids to compare.", "Level the bid: A lower-priced bid with exclusions…", "Lowest", "Not Specified", "Criteria" column, "Price", "Type", "Timeline", "Rating", "Experience", "GST Registered", "Exclusions", "Inclusions", "Notes", "Submitted".
- **Subcontractor form:** "Submit a Bid", "Your Bid", "This job is no longer accepting bids", "Congratulations! Your bid was accepted.", "You have withdrawn your bid for this job", "Pricing Type", "Fixed Fee", "Timesheet", "Cost Plus", "Rate schedule", "Update Bid", "Withdraw Bid", "Submit Bid", "Submitting...", "Preview Draft Contract", "You must preview the Draft Contract before submitting your bid.", "Confirm Submission", "Confirm Update", "Go Back & Add Details", "Submit Without".
- **My Bids:** "My Bids", "Track the status of all your submitted bids", "All Bids", "Pending", "Accepted", "Unsuccessful", "Withdrawn", "You haven't submitted any bids yet", "Browse Available Jobs", "No bids match this filter", "View Job Details".

---

## 8. Data / types (for reference)

- **Bid status:** `pending` | `accepted` | `rejected` | `withdrawn`.
- **Pricing type:** `fixed` | `hourly` | `cost_plus` | `schedule_of_rates`.
- **Bid fields:** amount, message, estimated_days, inclusions, exclusions, pricing_type, hourly_rate, estimated_hours, estimated_workers, duration_type (hours|days|weeks), margin_percent, is_gst_inclusive, quote_validity_days, swms_url, insurance toggles, bid_milestones (fixed), bid_rate_items (schedule_of_rates).
- **Display:** GST handling for GST-registered subs (show inc GST); ratings and review count or "New"; proposed milestones must sum to fixed total.

Use this doc in v0.dev to regenerate or refine the bidding UI while keeping behaviour and copy aligned with the app.
