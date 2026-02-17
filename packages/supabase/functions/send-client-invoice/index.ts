/**
 * Superseded by Next.js API route POST /api/invoices/send-client-invoice.
 * Kept for reference; not invoked by the app.
 */
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface SendInvoiceRequest {
  to: string;
  clientName: string;
  invoiceNumber: string;
  total: number;
  dueDate: string | null;
  shareUrl: string;
  projectName: string;
  bundledPdfUrl?: string | null;
  bundledPdfName?: string | null;
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    if (!RESEND_API_KEY) {
      throw new Error("RESEND_API_KEY is not configured");
    }

    const { 
      to, 
      clientName, 
      invoiceNumber, 
      total, 
      dueDate, 
      shareUrl, 
      projectName,
      bundledPdfUrl,
      bundledPdfName,
    }: SendInvoiceRequest = await req.json();

    // Validate required fields
    if (!to || !invoiceNumber || !shareUrl) {
      throw new Error("Missing required fields: to, invoiceNumber, shareUrl");
    }

    const formattedTotal = new Intl.NumberFormat('en-AU', {
      style: 'currency',
      currency: 'AUD',
    }).format(total);

    const dueDateText = dueDate 
      ? `<p style="margin: 4px 0; color: #666;">Due Date: <strong>${new Date(dueDate).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' })}</strong></p>`
      : '';

    const attachmentNote = bundledPdfUrl 
      ? '<p style="margin: 20px 0 0 0; color: #666; font-size: 14px;">The invoice summary and supporting documents are attached to this email.</p>'
      : '<p style="margin: 20px 0 0 0; color: #666; font-size: 14px;">Click the button above to view the full invoice with supporting documents.</p>';

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5; margin: 0; padding: 20px;">
        <div style="max-width: 600px; margin: 0 auto; background-color: white; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.08); overflow: hidden;">
          <div style="background-color: #1a1a1a; padding: 30px; text-align: center;">
            <h1 style="color: white; margin: 0; font-size: 24px;">Invoice ${invoiceNumber}</h1>
            <p style="color: #999; margin: 10px 0 0 0;">${projectName}</p>
          </div>
          
          <div style="padding: 30px;">
            <p style="margin: 0 0 20px 0; font-size: 16px;">Hi ${clientName || 'there'},</p>
            
            <p style="margin: 0 0 20px 0; color: #444;">Please find attached your invoice for the work completed on your project.</p>
            
            <div style="background-color: #f9f9f9; border-radius: 8px; padding: 20px; margin: 20px 0;">
              <p style="margin: 4px 0; color: #666;">Invoice Number: <strong>${invoiceNumber}</strong></p>
              <p style="margin: 4px 0; color: #666;">Amount Due: <strong style="color: #1a1a1a; font-size: 20px;">${formattedTotal}</strong></p>
              ${dueDateText}
            </div>
            
            <div style="text-align: center; margin: 30px 0;">
              <a href="${shareUrl}" style="display: inline-block; background-color: #1a1a1a; color: white; padding: 14px 32px; text-decoration: none; border-radius: 6px; font-weight: 500;">View Invoice Online</a>
            </div>
            
            ${attachmentNote}
            
            <p style="margin: 20px 0 0 0; color: #666; font-size: 14px;">If you have any questions about this invoice, please don't hesitate to reach out.</p>
          </div>
          
          <div style="background-color: #f9f9f9; padding: 20px; text-align: center; border-top: 1px solid #eee;">
            <p style="margin: 0; color: #999; font-size: 12px;">This invoice was sent via BuildMatch</p>
          </div>
        </div>
      </body>
      </html>
    `;

    console.log(`Sending invoice email to ${to} for invoice ${invoiceNumber}`);
    
    // Prepare email payload
    const emailPayload: any = {
      from: "BuildMatch <noreply@send.buildmatch.au>",
      to: [to],
      subject: `Invoice ${invoiceNumber} - ${projectName}`,
      html,
    };

    // If we have a bundled PDF, fetch it and attach
    if (bundledPdfUrl) {
      try {
        console.log(`Fetching PDF from: ${bundledPdfUrl}`);
        const pdfResponse = await fetch(bundledPdfUrl);
        
        if (pdfResponse.ok) {
          const pdfBuffer = await pdfResponse.arrayBuffer();
          const base64Pdf = btoa(
            new Uint8Array(pdfBuffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
          );
          
          emailPayload.attachments = [
            {
              filename: bundledPdfName || `${invoiceNumber}.pdf`,
              content: base64Pdf,
              content_type: 'application/pdf',
            }
          ];
          console.log(`PDF attached successfully (${pdfBuffer.byteLength} bytes)`);
        } else {
          console.warn(`Failed to fetch PDF: ${pdfResponse.status} ${pdfResponse.statusText}`);
        }
      } catch (pdfError) {
        console.error('Error fetching/attaching PDF:', pdfError);
        // Continue sending email without attachment
      }
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(emailPayload),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Resend API error:", data);
      throw new Error(data.message || "Failed to send email");
    }

    console.log("Invoice email sent successfully:", data);

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: any) {
    console.error("Error in send-client-invoice function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);