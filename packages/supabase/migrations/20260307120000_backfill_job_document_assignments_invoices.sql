-- Backfill Project Documents > Invoices tab: add job_document_assignments for existing
-- Stripe payment invoices (job_stripe_invoice_files) so they show in the Invoices tab
-- as well as in the Document Depot.
INSERT INTO public.job_document_assignments (
  job_id,
  document_id,
  document_name,
  document_url,
  document_type,
  assigned_by
)
SELECT
  f.job_id,
  'stripe-invoice-' || f.payment_intent_id::text,
  f.file_name,
  f.file_url,
  'invoice',
  j.builder_id
FROM public.job_stripe_invoice_files f
JOIN public.jobs j ON j.id = f.job_id
WHERE j.builder_id IS NOT NULL
ON CONFLICT (job_id, document_id) DO NOTHING;
