# Stripe Disputes (Cardholder Disputes)

This document describes how **Stripe payment disputes** (cardholder disputes) work in BuildMatch, and how they differ from in-app milestone disputes.

## What are Stripe disputes?

A **Stripe dispute** (also called a cardholder dispute or chargeback) occurs when a cardholder (the builder who paid) disputes a charge with their bank or card issuer. Common reasons include:

- They don’t recognise the charge
- They believe the product or service was not delivered
- Duplicate charge
- Fraud

Stripe notifies the platform via webhooks when a dispute is created, updated, or closed. BuildMatch records these in the `disputes` table and notifies the builder and subcontractor.

## How this differs from in-app milestone disputes

| | **Stripe (cardholder) dispute** | **In-app milestone dispute** |
|---|---|---|
| Who starts it | Cardholder / bank | Builder (in the app) |
| When | After payment has been captured | Before or after payment (e.g. work not as agreed) |
| Where it’s handled | Stripe Dashboard (evidence, response) | BuildMatch (messages, support) |
| Effect on payment | Stripe may reverse the charge | Payment intent can be cancelled before capture; after capture, handled outside Stripe |

Both can apply to the same job; they are independent. A builder can raise an in-app dispute about a milestone and, separately, a cardholder dispute can be filed with the bank.

## Response timeline and requirements

- Stripe sends dispute events in real time. BuildMatch receives `charge.dispute.created`, `charge.dispute.updated`, and `charge.dispute.closed`.
- **Response deadline**: The card issuer gives a limited window (often 7–21 days) to submit evidence. Exact deadlines are shown in the [Stripe Dashboard](https://dashboard.stripe.com/disputes).
- **Evidence**: Submit evidence and your response in the Stripe Dashboard. BuildMatch does not upload evidence; use the “View in Stripe” link on the job’s Payment disputes section to open the dispute in Stripe.

## What happens when a dispute is won or lost

- **Won**: The payment stays with you. BuildMatch sets the payment intent status back to `succeeded` and (for milestone payments) the milestone remains `paid`.
- **Lost**: The funds are reversed. The payment intent remains in `disputed`; you may need to handle the milestone or job state in your own processes (e.g. follow-up with the builder or subcontractor).

## Where to view and respond

- **Builder and subcontractor**: On the job detail page, the **Payment disputes** card lists Stripe disputes for that job’s payments. Use **View in Stripe** to open the dispute in the Stripe Dashboard and submit evidence.
- **Stripe Dashboard**: [Stripe Disputes](https://dashboard.stripe.com/disputes) (or test: [Test Disputes](https://dashboard.stripe.com/test/disputes)).

## References

- [Stripe: Disputes and fraud](https://docs.stripe.com/disputes)
- [Respond to disputes](https://docs.stripe.com/disputes/api)
- [Dispute object](https://docs.stripe.com/api/disputes/object)
