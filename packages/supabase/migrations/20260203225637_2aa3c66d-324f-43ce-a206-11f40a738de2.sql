-- Add share token column to client_invoices for shareable links
ALTER TABLE public.client_invoices
ADD COLUMN IF NOT EXISTS share_token TEXT UNIQUE,
ADD COLUMN IF NOT EXISTS file_url TEXT,
ADD COLUMN IF NOT EXISTS file_name TEXT;

-- Create index on share_token for fast lookups
CREATE INDEX IF NOT EXISTS idx_client_invoices_share_token ON public.client_invoices(share_token) WHERE share_token IS NOT NULL;

-- Add margin_percent column to client_invoice_items for per-line margins
ALTER TABLE public.client_invoice_items
ADD COLUMN IF NOT EXISTS margin_percent NUMERIC NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS margin_amount NUMERIC NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS total NUMERIC NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS description TEXT;

-- Create RLS policy for public access via share token (anyone with token can view)
CREATE POLICY "Anyone with share token can view invoice"
ON public.client_invoices
FOR SELECT
USING (share_token IS NOT NULL AND share_token = current_setting('app.share_token', true));

-- Alternative simpler approach: create a function to get invoice by share token
CREATE OR REPLACE FUNCTION public.get_shared_invoice(p_share_token TEXT)
RETURNS SETOF client_invoices
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT * FROM client_invoices WHERE share_token = p_share_token LIMIT 1;
$$;

-- Create function to get line items for a shared invoice
CREATE OR REPLACE FUNCTION public.get_shared_invoice_items(p_share_token TEXT)
RETURNS TABLE (
  id UUID,
  client_invoice_id UUID,
  project_invoice_id UUID,
  amount NUMERIC,
  margin_percent NUMERIC,
  margin_amount NUMERIC,
  total NUMERIC,
  description TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT cii.id, cii.client_invoice_id, cii.project_invoice_id, cii.amount, 
         cii.margin_percent, cii.margin_amount, cii.total, cii.description, cii.created_at
  FROM client_invoice_items cii
  JOIN client_invoices ci ON ci.id = cii.client_invoice_id
  WHERE ci.share_token = p_share_token;
$$;