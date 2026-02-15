-- Add columns to client_invoice_items to store the original sub invoice file info
ALTER TABLE public.client_invoice_items
ADD COLUMN IF NOT EXISTS source_file_url text,
ADD COLUMN IF NOT EXISTS source_file_name text;

-- Add column to client_invoices to store the merged/bundled PDF
ALTER TABLE public.client_invoices
ADD COLUMN IF NOT EXISTS bundled_pdf_url text,
ADD COLUMN IF NOT EXISTS bundled_pdf_name text;

-- Add comment for clarity
COMMENT ON COLUMN public.client_invoice_items.source_file_url IS 'URL to the original subcontractor invoice file';
COMMENT ON COLUMN public.client_invoices.bundled_pdf_url IS 'URL to the merged PDF containing all sub invoices';