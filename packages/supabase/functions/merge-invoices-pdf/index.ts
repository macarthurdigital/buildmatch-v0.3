import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { PDFDocument, rgb, StandardFonts } from "https://esm.sh/pdf-lib@1.17.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface LineItem {
  description: string;
  amount: number;
  margin_percent: number;
  margin_amount: number;
  total: number;
}

interface InvoiceData {
  invoice_number: string;
  invoice_date: string;
  due_date: string | null;
  client_name: string | null;
  subtotal: number;
  margin_amount: number;
  total: number;
  notes: string | null;
}

interface MergeRequest {
  clientInvoiceId: string;
  projectId: string;
  invoiceNumber: string;
  fileUrls: string[];
}

const formatCurrency = (amount: number): string => {
  return `$${amount.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatDate = (dateStr: string): string => {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-AU', { day: '2-digit', month: 'long', year: 'numeric' });
};

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      });
    }

    const { clientInvoiceId, projectId, invoiceNumber, fileUrls }: MergeRequest = await req.json();

    console.log(`Creating bundled PDF for client invoice ${clientInvoiceId}`);

    // Fetch invoice data
    const { data: invoiceData, error: invoiceError } = await supabase
      .from('client_invoices')
      .select('*')
      .eq('id', clientInvoiceId)
      .single();

    if (invoiceError || !invoiceData) {
      console.error("Failed to fetch invoice:", invoiceError);
      return new Response(
        JSON.stringify({ error: "Invoice not found" }),
        { status: 404, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Fetch line items
    const { data: lineItems, error: itemsError } = await supabase
      .from('client_invoice_items')
      .select('*')
      .eq('client_invoice_id', clientInvoiceId);

    if (itemsError) {
      console.error("Failed to fetch line items:", itemsError);
    }

    // Create PDF document
    const mergedPdf = await PDFDocument.create();
    const helvetica = await mergedPdf.embedFont(StandardFonts.Helvetica);
    const helveticaBold = await mergedPdf.embedFont(StandardFonts.HelveticaBold);

    // ========== PAGE 1: Client Invoice Summary ==========
    const summaryPage = mergedPdf.addPage([595, 842]); // A4 size
    const { width, height } = summaryPage.getSize();
    let y = height - 50;

    // Fetch builder profile for company name
    const { data: builderProfile } = await supabase
      .from('profiles')
      .select('company_name, company_logo_url')
      .eq('id', invoiceData.created_by)
      .single();

    // Company header
    if (builderProfile?.company_name) {
      summaryPage.drawText(builderProfile.company_name, {
        x: 50,
        y,
        size: 16,
        font: helveticaBold,
        color: rgb(0.2, 0.2, 0.2),
      });
      if ((invoiceData as any).builder_abn) {
        summaryPage.drawText(`ABN: ${(invoiceData as any).builder_abn}`, {
          x: 50,
          y: y - 18,
          size: 10,
          font: helvetica,
          color: rgb(0.5, 0.5, 0.5),
        });
        y -= 40;
      } else {
        y -= 28;
      }
    }

    // Header
    summaryPage.drawText('INVOICE', {
      x: 50,
      y,
      size: 28,
      font: helveticaBold,
      color: rgb(0.1, 0.1, 0.1),
    });

    summaryPage.drawText(invoiceData.invoice_number, {
      x: 50,
      y: y - 25,
      size: 14,
      font: helvetica,
      color: rgb(0.4, 0.4, 0.4),
    });

    // Date info on right
    summaryPage.drawText('Date', {
      x: width - 150,
      y,
      size: 10,
      font: helvetica,
      color: rgb(0.4, 0.4, 0.4),
    });
    summaryPage.drawText(formatDate(invoiceData.invoice_date), {
      x: width - 150,
      y: y - 14,
      size: 12,
      font: helveticaBold,
      color: rgb(0.1, 0.1, 0.1),
    });

    if (invoiceData.due_date) {
      summaryPage.drawText('Due Date', {
        x: width - 150,
        y: y - 35,
        size: 10,
        font: helvetica,
        color: rgb(0.4, 0.4, 0.4),
      });
      summaryPage.drawText(formatDate(invoiceData.due_date), {
        x: width - 150,
        y: y - 49,
        size: 12,
        font: helveticaBold,
        color: rgb(0.1, 0.1, 0.1),
      });
    }

    y -= 80;

    // Bill To
    if (invoiceData.client_name) {
      summaryPage.drawText('Bill To', {
        x: 50,
        y,
        size: 10,
        font: helvetica,
        color: rgb(0.4, 0.4, 0.4),
      });
      summaryPage.drawText(invoiceData.client_name, {
        x: 50,
        y: y - 16,
        size: 14,
        font: helveticaBold,
        color: rgb(0.1, 0.1, 0.1),
      });
      y -= 50;
    }

    // Table header
    y -= 20;
    const tableTop = y;
    summaryPage.drawRectangle({
      x: 50,
      y: y - 5,
      width: width - 100,
      height: 25,
      color: rgb(0.95, 0.95, 0.95),
    });

    summaryPage.drawText('Description', { x: 55, y: y + 5, size: 10, font: helveticaBold, color: rgb(0.3, 0.3, 0.3) });
    summaryPage.drawText('Amount', { x: 280, y: y + 5, size: 10, font: helveticaBold, color: rgb(0.3, 0.3, 0.3) });
    summaryPage.drawText('Margin', { x: 370, y: y + 5, size: 10, font: helveticaBold, color: rgb(0.3, 0.3, 0.3) });
    summaryPage.drawText('Total', { x: 470, y: y + 5, size: 10, font: helveticaBold, color: rgb(0.3, 0.3, 0.3) });

    y -= 30;

    // Line items
    const items = lineItems || [];
    for (const item of items) {
      const desc = item.description || '-';
      const truncatedDesc = desc.length > 35 ? desc.substring(0, 32) + '...' : desc;
      
      summaryPage.drawText(truncatedDesc, { x: 55, y, size: 10, font: helvetica, color: rgb(0.1, 0.1, 0.1) });
      summaryPage.drawText(formatCurrency(item.amount), { x: 280, y, size: 10, font: helvetica, color: rgb(0.1, 0.1, 0.1) });
      summaryPage.drawText(`${item.margin_percent}%`, { x: 370, y, size: 10, font: helvetica, color: rgb(0.5, 0.5, 0.5) });
      summaryPage.drawText(formatCurrency(item.total), { x: 470, y, size: 10, font: helveticaBold, color: rgb(0.1, 0.1, 0.1) });
      
      y -= 22;
    }

    // Totals section
    y -= 20;
    summaryPage.drawLine({
      start: { x: 350, y: y + 10 },
      end: { x: width - 50, y: y + 10 },
      thickness: 1,
      color: rgb(0.8, 0.8, 0.8),
    });

    summaryPage.drawText('Subtotal', { x: 370, y, size: 10, font: helvetica, color: rgb(0.4, 0.4, 0.4) });
    summaryPage.drawText(formatCurrency(invoiceData.subtotal), { x: 470, y, size: 10, font: helvetica, color: rgb(0.1, 0.1, 0.1) });

    y -= 18;
    summaryPage.drawText('Total Margin', { x: 370, y, size: 10, font: helvetica, color: rgb(0.4, 0.4, 0.4) });
    summaryPage.drawText(formatCurrency(invoiceData.margin_amount), { x: 470, y, size: 10, font: helvetica, color: rgb(0.1, 0.1, 0.1) });

    y -= 25;
    summaryPage.drawLine({
      start: { x: 350, y: y + 10 },
      end: { x: width - 50, y: y + 10 },
      thickness: 2,
      color: rgb(0.1, 0.1, 0.1),
    });

    summaryPage.drawText('Total Due', { x: 370, y, size: 12, font: helveticaBold, color: rgb(0.1, 0.1, 0.1) });
    summaryPage.drawText(formatCurrency(invoiceData.total), { x: 470, y, size: 12, font: helveticaBold, color: rgb(0.1, 0.1, 0.1) });

    // Notes
    if (invoiceData.notes) {
      y -= 50;
      summaryPage.drawText('Notes', { x: 50, y, size: 10, font: helvetica, color: rgb(0.4, 0.4, 0.4) });
      y -= 16;
      const noteLines = invoiceData.notes.split('\n').slice(0, 3);
      for (const line of noteLines) {
        summaryPage.drawText(line.substring(0, 80), { x: 50, y, size: 10, font: helvetica, color: rgb(0.3, 0.3, 0.3) });
        y -= 14;
      }
    }

    // Payment details
    const paymentDetails = invoiceData as any;
    if (paymentDetails.payment_account_name || paymentDetails.payment_bsb || paymentDetails.payment_account_number) {
      y -= 40;
      summaryPage.drawText('Payment Details', { x: 50, y, size: 11, font: helveticaBold, color: rgb(0.2, 0.2, 0.2) });
      y -= 18;
      if (paymentDetails.payment_account_name) {
        summaryPage.drawText(`Account Name: ${paymentDetails.payment_account_name}`, { x: 50, y, size: 10, font: helvetica, color: rgb(0.3, 0.3, 0.3) });
        y -= 14;
      }
      if (paymentDetails.payment_bsb) {
        summaryPage.drawText(`BSB: ${paymentDetails.payment_bsb}`, { x: 50, y, size: 10, font: helvetica, color: rgb(0.3, 0.3, 0.3) });
        y -= 14;
      }
      if (paymentDetails.payment_account_number) {
        summaryPage.drawText(`Account Number: ${paymentDetails.payment_account_number}`, { x: 50, y, size: 10, font: helvetica, color: rgb(0.3, 0.3, 0.3) });
        y -= 14;
      }
      if (paymentDetails.payment_instructions) {
        summaryPage.drawText(paymentDetails.payment_instructions.substring(0, 80), { x: 50, y, size: 10, font: helvetica, color: rgb(0.3, 0.3, 0.3) });
        y -= 14;
      }
    }

    // Footer
    summaryPage.drawText('Supporting documentation attached', {
      x: 50,
      y: 40,
      size: 9,
      font: helvetica,
      color: rgb(0.5, 0.5, 0.5),
    });

    // ========== PAGES 2+: Subcontractor Invoices ==========
    if (fileUrls && fileUrls.length > 0) {
      for (const fileUrl of fileUrls) {
        try {
          console.log(`Processing file: ${fileUrl}`);
          
          const response = await fetch(fileUrl);
          if (!response.ok) {
            console.error(`Failed to fetch file: ${fileUrl}, status: ${response.status}`);
            continue;
          }

          const contentType = response.headers.get("content-type") || "";
          const fileBytes = await response.arrayBuffer();

          if (contentType.includes("pdf") || fileUrl.toLowerCase().endsWith(".pdf")) {
            const pdf = await PDFDocument.load(fileBytes);
            const pages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
            pages.forEach((page) => mergedPdf.addPage(page));
          } else if (contentType.includes("image") || /\.(jpg|jpeg|png|webp)$/i.test(fileUrl)) {
            const page = mergedPdf.addPage();
            const { width: pw, height: ph } = page.getSize();
            
            let image;
            if (contentType.includes("png") || fileUrl.toLowerCase().endsWith(".png")) {
              image = await mergedPdf.embedPng(fileBytes);
            } else {
              image = await mergedPdf.embedJpg(fileBytes);
            }
            
            const imgWidth = image.width;
            const imgHeight = image.height;
            const scale = Math.min((pw - 40) / imgWidth, (ph - 40) / imgHeight);
            const scaledWidth = imgWidth * scale;
            const scaledHeight = imgHeight * scale;
            
            page.drawImage(image, {
              x: (pw - scaledWidth) / 2,
              y: (ph - scaledHeight) / 2,
              width: scaledWidth,
              height: scaledHeight,
            });
          } else {
            console.log(`Skipping unsupported file type: ${contentType}`);
          }
        } catch (fileError) {
          console.error(`Error processing file ${fileUrl}:`, fileError);
        }
      }
    }

    // Save the merged PDF
    const pdfBytes = await mergedPdf.save();
    const fileName = `${projectId}/client-bundles/${clientInvoiceId}-${Date.now()}.pdf`;

    console.log(`Uploading bundled PDF to: ${fileName}`);

    // Upload to storage
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from("project-invoices")
      .upload(fileName, pdfBytes, {
        contentType: "application/pdf",
        upsert: true,
      });

    if (uploadError) {
      console.error("Upload error:", uploadError);
      throw new Error(`Failed to upload merged PDF: ${uploadError.message}`);
    }

    // Create signed URL
    const { data: urlData, error: urlError } = await supabase.storage
      .from("project-invoices")
      .createSignedUrl(uploadData.path, 60 * 60 * 24 * 365); // 1 year

    if (urlError) {
      console.error("URL error:", urlError);
      throw new Error(`Failed to create signed URL: ${urlError.message}`);
    }

    const bundledPdfUrl = urlData.signedUrl;
    const bundledPdfName = `${invoiceNumber}-SubInvoices.pdf`;

    // Update the client invoice with the bundled PDF URL
    const { error: updateError } = await supabase
      .from("client_invoices")
      .update({
        bundled_pdf_url: bundledPdfUrl,
        bundled_pdf_name: bundledPdfName,
      })
      .eq("id", clientInvoiceId);

    if (updateError) {
      console.error("Update error:", updateError);
      throw new Error(`Failed to update client invoice: ${updateError.message}`);
    }

    console.log(`Successfully merged ${mergedPdf.getPageCount()} pages into bundled PDF`);

    return new Response(
      JSON.stringify({
        success: true,
        bundledPdfUrl,
        bundledPdfName,
        pageCount: mergedPdf.getPageCount(),
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: any) {
    console.error("Error in merge-invoices-pdf function:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Failed to merge PDFs" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
