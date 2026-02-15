'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, Download, FileText, CreditCard } from 'lucide-react';
import { format } from 'date-fns';
import { usePdfDownload } from '@/hooks/usePdfDownload';

interface InvoiceItem {
  id: string;
  description: string | null;
  amount: number;
  margin_percent: number;
  margin_amount: number;
  total: number;
}

interface Invoice {
  id: string;
  invoice_number: string;
  invoice_date: string;
  due_date: string | null;
  client_name: string | null;
  subtotal: number;
  margin_amount: number;
  total: number;
  notes: string | null;
  bundled_pdf_url: string | null;
  bundled_pdf_name: string | null;
  gst_included: boolean;
  gst_amount: number;
  payment_bsb?: string | null;
  payment_account_number?: string | null;
  payment_account_name?: string | null;
  payment_instructions?: string | null;
  builder_abn?: string | null;
  company_logo_url?: string | null;
  created_by?: string | null;
}

interface BuilderInfo {
  company_name: string | null;
  company_logo_url: string | null;
}

export default function SharedInvoice() {
  const params = useParams();
  const token = typeof params.id === 'string' ? params.id : params.id?.[0] ?? '';
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [builderInfo, setBuilderInfo] = useState<BuilderInfo | null>(null);

  useEffect(() => {
    if (token) {
      fetchInvoice();
    }
  }, [token]);

  const fetchInvoice = async () => {
    try {
      const { data: invoiceData, error: invoiceError } = await (supabase as any)
        .rpc('get_shared_invoice', { p_share_token: token });

      if (invoiceError) throw invoiceError;

      const list = Array.isArray(invoiceData) ? invoiceData : [];
      if (list.length === 0) {
        setError('Invoice not found or link has expired');
        setLoading(false);
        return;
      }

      const inv = list[0] as Invoice;
      setInvoice(inv);

      // Fetch builder info for logo/company name
      if (inv.created_by) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('company_name, company_logo_url')
          .eq('id', inv.created_by)
          .single();

        if (profileData && !('error' in profileData)) {
          setBuilderInfo(profileData as unknown as BuilderInfo);
        }
      }

      const { data: itemsData, error: itemsError } = await (supabase as any)
        .rpc('get_shared_invoice_items', { p_share_token: token });

      if (itemsError) throw itemsError;
      setItems(Array.isArray(itemsData) ? (itemsData as InvoiceItem[]) : []);
    } catch (err) {
      console.error('Error fetching shared invoice:', err);
      setError('Failed to load invoice');
    } finally {
      setLoading(false);
    }
  };

  const { downloadPdf, generating: pdfGenerating } = usePdfDownload();

  const handleDownload = () => {
    if (!invoice) return;
    const filename = `${invoice.invoice_number}.pdf`;
    downloadPdf('invoice-content', { filename });
  };

  const logoUrl = invoice?.company_logo_url || builderInfo?.company_logo_url;
  const companyName = builderInfo?.company_name;

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md mx-auto">
          <CardContent className="py-12 text-center">
            <FileText className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h2 className="text-xl font-semibold mb-2">Invoice Not Found</h2>
            <p className="text-muted-foreground">
              {error || 'This invoice link is invalid or has expired.'}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30 py-8 px-4 print:bg-white print:py-0">
      <div className="max-w-4xl mx-auto">
        {/* Action Buttons */}
        <div className="mb-6 flex justify-end gap-3 print:hidden">
          {invoice.bundled_pdf_url && (
            <Button variant="outline" onClick={() => window.open(invoice.bundled_pdf_url!, '_blank')}>
              <FileText className="h-4 w-4 mr-2" />
              View Supporting Documents
            </Button>
          )}
          <Button onClick={handleDownload} disabled={pdfGenerating}>
            {pdfGenerating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Download className="h-4 w-4 mr-2" />
                Download PDF
              </>
            )}
          </Button>
        </div>

        <div id="invoice-content">
          <Card className="print:shadow-none print:border-none">
            {/* Letterhead - Builder's branding */}
            {(logoUrl || companyName) && (
              <div className="bg-muted/50 px-6 py-6 border-b print:py-4">
                <div className="flex items-center gap-4">
                  {logoUrl && (
                    <img src={logoUrl} alt="Company logo" className="h-20 w-20 rounded-lg object-contain" />
                  )}
                  {companyName && (
                    <div>
                      <h1 className="text-2xl font-bold tracking-tight">{companyName}</h1>
                      {invoice.builder_abn && (
                        <p className="text-sm text-muted-foreground">ABN: {invoice.builder_abn}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            <CardHeader className="border-b">
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle className="text-3xl font-bold">INVOICE</CardTitle>
                  <p className="text-lg text-muted-foreground mt-1">{invoice.invoice_number}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">Date</p>
                  <p className="font-medium">{format(new Date(invoice.invoice_date), 'dd MMMM yyyy')}</p>
                  {invoice.due_date && (
                    <>
                      <p className="text-sm text-muted-foreground mt-2">Due Date</p>
                      <p className="font-medium">{format(new Date(invoice.due_date), 'dd MMMM yyyy')}</p>
                    </>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent className="py-6 space-y-6">
              {invoice.client_name && (
                <div>
                  <p className="text-sm text-muted-foreground">Bill To</p>
                  <p className="font-medium text-lg">{invoice.client_name}</p>
                </div>
              )}

              {/* Line Items */}
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[50%]">Description</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="text-right">Margin</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">{item.description || '-'}</TableCell>
                        <TableCell className="text-right">
                          ${Number(item.amount).toLocaleString('en-AU', { minimumFractionDigits: 2 })}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {item.margin_percent}%
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          ${Number(item.total).toLocaleString('en-AU', { minimumFractionDigits: 2 })}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Totals */}
              <div className="flex justify-end">
                <div className="w-full max-w-xs space-y-2">
                  <div className="flex justify-between py-2">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>${Number(invoice.subtotal).toLocaleString('en-AU', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-muted-foreground">Total Margin</span>
                    <span>${Number(invoice.margin_amount).toLocaleString('en-AU', { minimumFractionDigits: 2 })}</span>
                  </div>
                  {invoice.gst_included && invoice.gst_amount > 0 && (
                    <div className="flex justify-between py-2">
                      <span className="text-muted-foreground">GST (10%)</span>
                      <span>${Number(invoice.gst_amount).toLocaleString('en-AU', { minimumFractionDigits: 2 })}</span>
                    </div>
                  )}
                  <div className="flex justify-between py-3 border-t-2 border-foreground font-bold text-lg">
                    <span>Total Due {invoice.gst_included ? '(inc. GST)' : ''}</span>
                    <span>${Number(invoice.total).toLocaleString('en-AU', { minimumFractionDigits: 2 })}</span>
                  </div>
                </div>
              </div>

              {invoice.notes && (
                <div className="pt-4 border-t">
                  <p className="text-sm text-muted-foreground mb-2">Notes</p>
                  <p className="text-sm whitespace-pre-wrap">{invoice.notes}</p>
                </div>
              )}

              {/* Payment Details */}
              {(invoice.payment_bsb || invoice.payment_account_number || invoice.payment_instructions || invoice.builder_abn) && (
                <div className="pt-4 border-t">
                  <p className="text-sm font-medium mb-3 flex items-center gap-2">
                    <CreditCard className="h-4 w-4" />
                    Payment Details
                  </p>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {invoice.payment_account_name && (
                      <div>
                        <p className="text-muted-foreground text-xs">Account Name</p>
                        <p className="font-medium">{invoice.payment_account_name}</p>
                      </div>
                    )}
                    {invoice.payment_bsb && (
                      <div>
                        <p className="text-muted-foreground text-xs">BSB</p>
                        <p className="font-medium">{invoice.payment_bsb}</p>
                      </div>
                    )}
                    {invoice.payment_account_number && (
                      <div>
                        <p className="text-muted-foreground text-xs">Account Number</p>
                        <p className="font-medium">{invoice.payment_account_number}</p>
                      </div>
                    )}
                    {invoice.builder_abn && (
                      <div>
                        <p className="text-muted-foreground text-xs">ABN</p>
                        <p className="font-medium">{invoice.builder_abn}</p>
                      </div>
                    )}
                  </div>
                  {invoice.payment_instructions && (
                    <div className="mt-2 text-sm">
                      <p className="text-muted-foreground text-xs">Payment Instructions</p>
                      <p>{invoice.payment_instructions}</p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Footer */}
        <div className="mt-6 text-center text-sm text-muted-foreground print:hidden">
          <p>Powered by BuildMatch</p>
        </div>
      </div>
    </div>
  );
}