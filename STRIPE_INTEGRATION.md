Scope of Work
The Contractor agrees to deliver the following services for the BuildMatch platform.
A. Stripe Marketplace Integration (Primary Scope)
1 Implement Stripe payments for the BuildMatch marketplace using Stripe Connect (Express) and Destination Charges, in line with Stripe’s recommended marketplace architecture.
Platform Model
● Payers: Builders (no Stripe account required)

● Payees: Subcontractors (Stripe Connect Express accounts)

● Payments: Milestone-based (no escrow, no long holds)

● Commission: Automatically collected by BuildMatch via Stripe application fees

Stripe Components to Implement
● Stripe Connect (Express)

● PaymentIntents

● Stripe Customers & Payment Methods

● Webhooks

● Application Fees

Required Functionalities
Subcontractor Stripe Onboarding
Attachment A Stripe-hosted Express onboarding flow

Attachment B Collection of ABN, identity, bank, tax info

Attachment C Store stripe_account_id against subcontractor

Attachment D Handle onboarding status (pending / complete)

Builder Payment Method Setup

1. Builders do not create Stripe accounts

2. On accepting a quote:

   Prompt builder to add a payment method if none exists

   Create Stripe Customer per builder

   Save payment method for future milestone charges

3. Quote acceptance blocked until payment method saved

4. Milestone Payments
   ● Jobs consist of multiple milestones

● For each milestone:

    Create PaymentIntent

    Use saved payment method

    Destination Charge to subcontractor

    Application fee deducted automatically

● Payment captured only after builder approves milestone

4. Commission Logic (Platform-Handled)
   Commission rules handled in app logic, passed to Stripe as application fees:
   ● 10% default (first job)

● 7.5% for builders/subs with 3+ jobs

● 5% for jobs over $75k

● Referral discount: 50% reduction of applicable commission

5. Webhooks
   Implement secure webhook handling for:
   − payment_intent.succeeded

− payment_intent.payment_failed

− charge.dispute.created

− account.updated

− payout.paid (optional)

Webhooks must update job, milestone, and payout statuses. 6. Refunds & Disputes (v1)

1. Manual refunds via Stripe dashboard or API

2. Default Stripe dispute handling (Radar)
   The Contractor will implement Stripe in accordance with Stripe’s documented and recommended marketplace architecture.
   The Contractor is not responsible or liable for payment failures, declined transactions, authorization failures, chargebacks, disputes, payout delays, account reviews, or restrictions imposed by Stripe, card issuers, banks, or other financial institutions.
   Stripe remains the system of record for all payment processing, authorization decisions, settlement timing, and dispute outcomes.
