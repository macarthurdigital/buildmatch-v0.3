# Stripe Connect Implementation Plan

## Overview
This document breaks down the Stripe Connect (Express) integration into logical stages/buckets of work. Each stage builds upon the previous one and can be developed and tested independently.

**Payment options in scope:** Card payments and **bank transfers** (e.g. BECS Direct Debit for Australia, or ACH/SEPA where applicable). Bank transfers are asynchronous and may require mandate acceptance and delayed confirmation; the plan includes handling for both card and bank transfer flows.

---

## Stage 1: Foundation & Database Schema

### 1.1 Database Migrations

**Priority:** Critical - Must be done first

**Tasks:**
- [x] Create `stripe_accounts` table for subcontractors
  - `id` (UUID, PK)
  - `profile_id` (UUID, FK to profiles, UNIQUE)
  - `stripe_account_id` (TEXT, UNIQUE) - Express account ID from Stripe
  - `onboarding_status` (ENUM: 'pending', 'in_progress', 'complete', 'rejected')
  - `onboarding_link` (TEXT, nullable) - Latest onboarding link
  - `charges_enabled` (BOOLEAN, default false)
  - `payouts_enabled` (BOOLEAN, default false)
  - `details_submitted` (BOOLEAN, default false)
  - `email` (TEXT, nullable) - Account email from Stripe
  - `country` (TEXT, nullable) - Account country
  - `created_at` (TIMESTAMP)
  - `updated_at` (TIMESTAMP)

- [x] Add Stripe fields to `profiles` table (if not exists)
  - `stripe_customer_id` (TEXT, nullable) - Already exists ✓
  - `default_payment_method_id` (TEXT, nullable) - Stores `payment_methods.id` (UUID) in implementation

- [x] Create `payment_methods` table for builders
  - `id` (UUID, PK)
  - `profile_id` (UUID, FK to profiles)
  - `stripe_payment_method_id` (TEXT, UNIQUE)
  - `type` (TEXT) - 'card', 'au_becs_debit', 'us_bank_account', etc. (card and bank transfer methods)
  - `is_default` (BOOLEAN, default false)
  - `last4` (TEXT) - Last 4 digits (card or account)
  - `brand` (TEXT, nullable) - Card brand or bank name / identifier
  - `exp_month` (INTEGER, nullable) - Card only
  - `exp_year` (INTEGER, nullable) - Card only
  - `created_at` (TIMESTAMP)
  - `updated_at` (TIMESTAMP)

- [x] Create `payment_intents` table for milestone payments
  - `id` (UUID, PK)
  - `milestone_id` (UUID, FK to job_milestones)
  - `job_id` (UUID, FK to jobs)
  - `stripe_payment_intent_id` (TEXT, UNIQUE)
  - `stripe_account_id` (TEXT) - Destination account (subcontractor)
  - `amount` (NUMERIC) - Amount in cents
  - `application_fee_amount` (NUMERIC) - Platform commission in cents
  - `status` (TEXT) - 'requires_payment_method', 'requires_confirmation', 'requires_action', 'processing', 'requires_capture', 'succeeded', 'canceled'
  - `payment_method_id` (UUID, FK to payment_methods, nullable)
  - `metadata` (JSONB) - Store commission rate, job details, etc.
  - `created_at` (TIMESTAMP)
  - `updated_at` (TIMESTAMP)

- [ ] Create `payouts` table (optional, for tracking)
  - `id` (UUID, PK)
  - `stripe_account_id` (TEXT) - Subcontractor Stripe account
  - `stripe_payout_id` (TEXT, UNIQUE)
  - `amount` (NUMERIC) - Amount in cents
  - `status` (TEXT) - 'paid', 'pending', 'in_transit', 'canceled', 'failed'
  - `arrival_date` (DATE, nullable)
  - `created_at` (TIMESTAMP)
  - `updated_at` (TIMESTAMP)

- [x] Create `disputes` table
  - `id` (UUID, PK)
  - `payment_intent_id` (UUID, FK to payment_intents)
  - `stripe_dispute_id` (TEXT, UNIQUE)
  - `amount` (NUMERIC) - Disputed amount in cents
  - `status` (TEXT) - 'warning_needs_response', 'warning_under_review', 'warning_closed', 'needs_response', 'under_review', 'charge_refunded', 'won', 'lost'
  - `reason` (TEXT) - 'fraudulent', 'subscription_canceled', 'product_unacceptable', 'unrecognized', 'credit_not_processed', 'general', 'duplicate', 'incorrect_account_details', 'insufficient_funds', 'product_not_received', 'subscription_canceled', 'unacceptable'
  - `created_at` (TIMESTAMP)
  - `updated_at` (TIMESTAMP)

- [x] Add RLS policies for all new tables
- [x] Create indexes on foreign keys and frequently queried fields

**Deliverables:**
- Migration files in `packages/supabase/migrations/`
- Updated TypeScript types in `apps/web/src/integrations/supabase/types.ts`

---

## Stage 2: Stripe SDK Setup & Configuration

### 2.1 Environment & Configuration

**Priority:** Critical

**Tasks:**
- [x] Install Stripe SDK packages
  ```bash
  npm install stripe @stripe/stripe-js
  ```

- [x] Add environment variables
  - `STRIPE_SECRET_KEY` - Platform secret key
  - `STRIPE_PUBLISHABLE_KEY` - Platform publishable key
  - `STRIPE_WEBHOOK_SECRET` - Webhook signing secret
  - `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` - Client-side key

- [x] Create Stripe client utilities
  - `apps/web/src/lib/stripe/server.ts` - Server-side Stripe client
  - `apps/web/src/lib/stripe/client.ts` - Client-side Stripe.js setup
  - `apps/web/src/lib/stripe/config.ts` - Configuration and constants

- [x] Create API route structure
  - `apps/web/src/app/api/stripe/` - Base Stripe API routes

**Deliverables:**
- Stripe client configuration
- Environment variable documentation

---

## Stage 3: Subcontractor Stripe Onboarding

### 3.1 Express Account Creation Flow

**Priority:** High - Required before payments can work

**Tasks:**
- [x] Create API route: `POST /api/stripe/connect/create-account`
  - Creates Express account via Stripe API
  - Stores `stripe_account_id` in `stripe_accounts` table
  - Sets onboarding status to 'pending'

- [x] Create API route: `POST /api/stripe/connect/create-onboarding-link`
  - Generates Stripe-hosted onboarding link
  - Stores link in database
  - Returns link to frontend

- [x] Create API route: `GET /api/stripe/connect/account-status`
  - Checks account status from Stripe
  - Updates local database
  - Returns current status

- [x] Create frontend component: `SubcontractorStripeOnboarding`
  - Shows onboarding status
  - Button to start/continue onboarding
  - Redirects to Stripe-hosted flow
  - Polls for status updates

- [x] Integrate onboarding into subcontractor profile/settings page
  - Show onboarding status badge
  - Block job acceptance if not onboarded
  - Display onboarding requirements checklist

**Deliverables:**
- Complete onboarding flow for subcontractors
- Status tracking and UI components

---

## Stage 4: Builder Payment Method Setup

### 4.1 Customer & Payment Method Management

**Priority:** High - Required before milestone payments

**Tasks:**
- [x] Create API route: `POST /api/stripe/customers/create`
  - Creates Stripe Customer for builder (if not exists)
  - Stores `stripe_customer_id` in profiles table
  - (Also: `ensureBuilderStripeCustomer` helper used in create-setup-intent and attach)

- [x] Create API route: `POST /api/stripe/payment-methods/create`
  - Creates SetupIntent for payment method collection
  - Returns client secret for Stripe Elements
  - (Implemented as `POST /api/stripe/payment-methods/create-setup-intent`)

- [x] Create API route: `POST /api/stripe/payment-methods/attach`
  - Attaches payment method to customer
  - Sets as default if first payment method
  - Stores in `payment_methods` table

- [x] Create API route: `GET /api/stripe/payment-methods`
  - Lists builder's payment methods
  - Returns formatted data for UI

- [x] Create API route: `POST /api/stripe/payment-methods/set-default`
  - Updates default payment method
  - Updates `profiles.default_payment_method_id`

- [x] Create API route: `DELETE /api/stripe/payment-methods/:id`
  - Detaches payment method from customer
  - Removes from database

- [x] Create frontend component: `PaymentMethodSetup`
  - Stripe Elements integration
  - Card input form
  - Payment method list
  - Set default functionality
  - (Implemented as `PaymentMethodForm` + `PaymentMethodList`; integrated on builder profile page)

- [x] Integrate into bid acceptance flow
  - Check if builder has payment method
  - Show payment method setup modal if missing
  - Block bid acceptance until payment method added

**Deliverables:**
- Complete payment method management
- Integration with bid acceptance flow

### 4.2 Bank transfer as a payment option

**Priority:** Medium - Optional but recommended for AU (BECS) and other regions

**Context:** Builders may pay via bank transfer (e.g. BECS Direct Debit in Australia, ACH in US, SEPA in EU). Stripe supports these via PaymentMethod types such as `au_becs_debit`, `us_bank_account`, `sepa_debit`. Bank debits are asynchronous and may require mandate acceptance and delayed confirmation.

**Tasks:**
- [ ] Extend SetupIntent creation to support bank payment method types
  - Add payment method type parameter or config (e.g. `card` and `au_becs_debit` for AU)
  - Create SetupIntent with `payment_method_types: ['card', 'au_becs_debit']` (or region-appropriate)
  - Return client secret for Stripe Elements / Payment Element

- [ ] Create or extend frontend for bank account collection
  - Use Stripe Elements (e.g. AuBankAccountElement for BECS) or Payment Element with bank options
  - Collect mandate acceptance for direct debit
  - Show clear copy for bank debit timing (e.g. "Funds may take 3–5 business days")

- [ ] Store and list bank payment methods
  - Reuse `payment_methods` table with `type` = 'au_becs_debit' (or equivalent)
  - Display bank account last4 / nickname in payment method list
  - Support set default and delete for bank accounts (same API as cards)

- [ ] Handle mandate and confirmation timing in UI
  - After adding bank account: show "Bank account added; payments will debit after mandate is confirmed"
  - Optional: poll or webhook for mandate `active` status and show in UI

- [ ] Document region-specific options
  - Australia: BECS Direct Debit (`au_becs_debit`)
  - US: ACH Direct Debit (`us_bank_account`) if expanding
  - EU: SEPA Direct Debit (`sepa_debit`) if expanding

**Deliverables:**
- Bank transfer (e.g. BECS) as a selectable payment option for builders
- Same attach/list/set-default/delete flow as cards, with mandate handling where required

---

## Stage 5: Milestone Payment Processing

### 5.1 Payment Intent Creation & Capture

**Priority:** Critical - Core payment functionality

**Tasks:**
- [x] Create commission calculation service
  - Extend existing `apps/web/src/lib/commission.ts`
  - Calculate application fee based on:
    - Base rate (10%, 7.5%, or 5%)
    - Referral discount multiplier
    - Job amount
  - Return fee amount in cents

- [x] Create API route: `POST /api/stripe/payment-intents/create`
  - Creates PaymentIntent with destination charge
  - Sets application fee
  - Links to milestone
  - Stores in `payment_intents` table
  - Status: 'requires_capture' (card) or 'requires_confirmation' / 'processing' (bank transfer)
  - Support both card and bank transfer payment method types (e.g. `payment_method_types: ['card', 'au_becs_debit']` or infer from selected payment method)
  - (Card flow implemented; bank transfer types not yet added)

- [x] Create API route: `POST /api/stripe/payment-intents/capture`
  - Captures authorized payment
  - Called when builder approves milestone
  - Updates milestone status to 'paid'
  - Updates payment_intent status

- [ ] Create API route: `POST /api/stripe/payment-intents/cancel`
  - Cancels payment intent if milestone rejected
  - Updates status

- [ ] Create API route: `GET /api/stripe/payment-intents/:milestoneId`
  - Gets payment intent for milestone
  - Returns status and details

- [x] Update milestone approval flow
  - Create payment intent when milestone marked 'approved'
  - Show payment authorization UI (card: confirm and capture; bank: confirm and handle async completion)
  - Capture payment on final approval (card); for bank transfer, confirm and rely on webhook for final status
  - Update milestone `paid_at` timestamp (immediate for card capture; on `payment_intent.succeeded` for bank)
  - (Implemented in builder job detail page: approve → create PI; Pay Now → capture)

- [x] Create frontend component: `MilestonePayment`
  - Shows payment status
  - Payment authorization UI (card and bank transfer)
  - Success/failure handling
  - For bank transfer: show "Payment initiated; will complete when funds clear" and optional status polling
  - (Implemented via MilestoneList with approve/pay actions on builder job page; card flow only)

**Deliverables:**
- Complete milestone payment flow
- Commission calculation and application - Need to check

---

## Stage 6: Webhook Handling

### 6.1 Stripe Webhook Integration

**Priority:** High - Required for reliable payment status updates

**Tasks:**
- [x] Create webhook endpoint: `POST /api/stripe/webhooks`
  - Verify webhook signature
  - Parse event type
  - Route to appropriate handler

- [x] Implement webhook handlers:
  - [x] `payment_intent.succeeded`
    - Update `payment_intents` status
    - Update milestone status to 'paid'
    - Update milestone `paid_at`
    - Send notification to subcontractor
    - (Critical for bank transfers: this may fire days after confirmation when funds clear)
    - (Notification send is placeholder; can wire to notifications insert)

  - [x] `payment_intent.payment_failed`
    - Update `payment_intents` status
    - Update milestone status (revert to 'approved'?)
    - Send notification to builder
    - Log failure reason
    - (Notification send is placeholder)

  - [x] `charge.dispute.created`
    - Create dispute record
    - Update payment intent status
    - Send notification to both parties
    - Log dispute details
    - (Notification to both parties not yet wired)

  - [x] `account.updated` (Connect account)
    - Update `stripe_accounts` table
    - Update onboarding status
    - Update charges_enabled/payouts_enabled flags
    - Notify subcontractor of status changes

  - [x] `payout.paid` (optional)
    - Create payout record
    - Update status
    - Send notification to subcontractor
    - (Implemented as log-only; no payouts table yet)

  - [ ] `mandate.updated` / mandate-related (optional, for bank transfers)
    - Update or reflect mandate status in UI if tracking bank mandate state

- [x] Create webhook event logging table
  - `stripe_webhook_events`
  - Store all received events for debugging
  - Prevent duplicate processing

- [x] Add idempotency handling
  - Check if event already processed
  - Skip duplicate events

**Deliverables:**
- Reliable webhook processing
- Event logging and debugging tools

---

## Stage 7: Commission Logic Integration

### 7.1 Commission Calculation & Application

**Priority:** High - Business logic requirement

**Tasks:**
- [x] Review existing commission logic (`apps/web/src/lib/commission.ts`)
  - Verify rules match requirements:
    - 10% default (first job)
    - 7.5% for builders/subs with 3+ jobs
    - 5% for jobs over $75k
    - Referral discount: 50% reduction

- [x] Integrate commission calculation into payment intent creation
  - Calculate commission rate at payment time
  - Store rate in payment_intent metadata
  - Calculate application fee amount
  - Pass to Stripe as application_fee_amount

- [x] Update job completion tracking
  - Ensure completed jobs count is accurate
  - Used for 3+ jobs commission reduction
  - (Create route uses completed jobs count for builder)

- [x] Update referral discount consumption
  - Ensure discount is consumed on first payment
  - Verify multiplier logic (0.5 = 50% reduction)
  - (Consumption happens in capture route; discount source fixed in create route)

- [x] Add commission display in UI
  - Show commission rate on milestone payment
  - Display in payment breakdown
  - Show in earnings reports
  - (CommissionBreakdown component shows rate, reason, and discount; subcontractor earnings already display net after commission)

**Deliverables:**
- Accurate commission calculation
- Integration with payment flow

---

## Stage 8: Refunds & Disputes (v1)

### 8.1 Basic Refund & Dispute Handling

**Priority:** Medium - Can be manual initially

**Tasks:**
- [ ] Create API route: `POST /api/stripe/refunds/create`
  - Manual refund creation
  - Full or partial refund
  - Updates payment_intent status
  - Updates milestone status
  - Logs refund reason

- [ ] Create refunds table (optional)
  - Track refund history
  - Link to payment_intents
  - Store amounts and reasons

- [ ] Create dispute management UI
  - View disputes
  - Submit dispute response (if needed)
  - Track dispute status
  - Show dispute timeline

- [ ] Update dispute webhook handler
  - Handle dispute status changes
  - Notify relevant parties
  - Update UI status

- [ ] Add dispute documentation
  - How disputes work
  - Response requirements
  - Timeline expectations

**Deliverables:**
- Manual refund capability
- Dispute tracking and notifications

---

## Stage 9: Testing & Validation

### 9.1 Comprehensive Testing

**Priority:** Critical - Before production

**Tasks:**
- [ ] Unit tests
  - Commission calculation logic
  - Payment intent creation
  - Webhook handlers

- [ ] Integration tests
  - End-to-end payment flow
  - Onboarding flow
  - Webhook processing

- [ ] Stripe test mode testing
  - Test all payment scenarios
  - Test failure cases
  - Test webhook events
  - Test refunds and disputes

- [ ] User acceptance testing
  - Builder payment method setup
  - Subcontractor onboarding
  - Milestone payment flow
  - Error handling

- [ ] Security testing
  - Webhook signature verification
  - Payment method security
  - API authentication
  - RLS policies

**Deliverables:**
- Test suite
- Test documentation
- Bug fixes

---

## Stage 10: Documentation & Deployment

### 10.1 Documentation & Production Setup

**Priority:** High - Required for launch

**Tasks:**
- [ ] API documentation
  - Endpoint documentation
  - Request/response examples
  - Error handling guide

- [ ] User documentation
  - How to set up Stripe account (subcontractors)
  - How to add payment method (builders)
  - How payments work
  - FAQ

- [ ] Developer documentation
  - Architecture overview
  - Database schema
  - Webhook setup guide
  - Testing guide

- [ ] Production configuration
  - Stripe production keys
  - Webhook endpoint configuration
  - Environment variables
  - Monitoring setup

- [ ] Monitoring & alerts
  - Payment failure alerts
  - Webhook failure alerts
  - Dispute alerts
  - Error tracking

**Deliverables:**
- Complete documentation
- Production-ready configuration

---

## Database Schema Summary

### New Tables Required:
1. `stripe_accounts` - Subcontractor Stripe Connect accounts
2. `payment_methods` - Builder payment methods (cards and bank transfer methods, e.g. BECS)
3. `payment_intents` - Milestone payment records
4. `payouts` - Payout tracking (optional)
5. `disputes` - Dispute records
6. `stripe_webhook_events` - Webhook event logging

### Modified Tables:
1. `profiles` - Add `default_payment_method_id`
2. `job_milestones` - Already has status tracking ✓
3. `bids` - Already has `commission_rate_applied` ✓

---

## Dependencies & Prerequisites

### External:
- Stripe account with Connect enabled
- Stripe API keys (test and production)
- Webhook endpoint URL (for production)

### Internal:
- Existing commission calculation logic ✓
- Referral system ✓
- Job milestone system ✓
- Notification system ✓

---

## Risk Assessment

### High Risk:
- Payment processing errors
- Webhook reliability
- Commission calculation accuracy
- Security vulnerabilities

### Mitigation:
- Comprehensive testing
- Webhook idempotency
- Audit logging
- Security reviews

---

## Timeline Estimate

- **Stage 1:** 2-3 days (Database schema)
- **Stage 2:** 1 day (SDK setup)
- **Stage 3:** 3-4 days (Onboarding)
- **Stage 4:** 3-4 days (Payment methods; +1-2 days if adding bank transfer option per 4.2)
- **Stage 5:** 4-5 days (Payment processing)
- **Stage 6:** 3-4 days (Webhooks)
- **Stage 7:** 2-3 days (Commission integration)
- **Stage 8:** 2-3 days (Refunds/disputes)
- **Stage 9:** 3-4 days (Testing)
- **Stage 10:** 2-3 days (Documentation)

**Total Estimate:** 25-35 days

---

## Notes

- Each stage should be completed and tested before moving to the next
- Stripe test mode should be used throughout development
- Webhook testing can use Stripe CLI for local development
- Consider implementing a staging environment for integration testing
- All payment-related operations should have comprehensive error handling
- Consider implementing retry logic for webhook processing
- **Bank transfers:** Use region-appropriate method (e.g. BECS for AU). Bank debits are asynchronous; rely on `payment_intent.succeeded` for final "paid" state and avoid treating "confirmed" as "paid" until the webhook fires. Mandate acceptance is required for direct debit; surface clear copy and timing expectations in the UI.
