-- Add GST registration flag to profiles for builders
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS is_gst_registered boolean NOT NULL DEFAULT false;

-- Add GST fields to client_invoices
ALTER TABLE public.client_invoices 
ADD COLUMN IF NOT EXISTS gst_included boolean NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS gst_amount numeric NOT NULL DEFAULT 0;

-- Add GST fields to client_invoice_items (individual line items can have GST)
ALTER TABLE public.client_invoice_items
ADD COLUMN IF NOT EXISTS gst_amount numeric NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.profiles.is_gst_registered IS 'Whether the builder/business is registered for GST (10%)';
COMMENT ON COLUMN public.client_invoices.gst_included IS 'Whether GST is applied to this invoice';
COMMENT ON COLUMN public.client_invoices.gst_amount IS 'Total GST amount on the invoice';
COMMENT ON COLUMN public.client_invoice_items.gst_amount IS 'GST amount for this line item';