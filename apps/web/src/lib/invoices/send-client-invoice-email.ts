/**
 * Send client invoice email via Resend.
 *
 * Builds HTML for the invoice notification email, optionally attaches a bundled PDF,
 * and sends via the Resend API. Used by POST /api/invoices/send-client-invoice.
 *
 * Environment:
 * - RESEND_API_KEY (required): Resend API key for sending.
 * - RESEND_FROM_EMAIL (optional): "From" address for invoice emails.
 *   Format: "Display Name <email@domain.com>". Default: "BuildMatch <noreply@send.buildmatch.au>"
 *
 * Note: User-provided strings (clientName, invoiceNumber, projectName, etc.) are
 * interpolated into HTML without sanitization; invoice data is builder-controlled.
 */

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RESEND_FROM_EMAIL =
	process.env.RESEND_FROM_EMAIL ||
	"BuildMatch <noreply@send.buildmatch.au>";

const RESEND_EMAILS_URL = "https://api.resend.com/emails";

/** Parameters for sending a client invoice email. */
export interface SendClientInvoiceEmailParams {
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

/** Result of fetching a PDF for attachment. */
export interface PdfAttachment {
	content: string;
	filename: string;
}

/**
 * Builds the HTML body for the client invoice email.
 * Uses en-AU formatting for currency and dates.
 */
export function buildClientInvoiceEmailHtml(
	params: SendClientInvoiceEmailParams,
): string {
	const {
		clientName,
		invoiceNumber,
		total,
		dueDate,
		shareUrl,
		projectName,
		bundledPdfUrl,
	} = params;

	const formattedTotal = new Intl.NumberFormat("en-AU", {
		style: "currency",
		currency: "AUD",
	}).format(total);

	const dueDateText = dueDate
		? `<p style="margin: 4px 0; color: #666;">Due Date: <strong>${new Date(dueDate).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}</strong></p>`
		: "";

	const attachmentNote = bundledPdfUrl
		? '<p style="margin: 20px 0 0 0; color: #666; font-size: 14px;">The invoice summary and supporting documents are attached to this email.</p>'
		: '<p style="margin: 20px 0 0 0; color: #666; font-size: 14px;">Click the button above to view the full invoice with supporting documents.</p>';

	return `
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
      <p style="margin: 0 0 20px 0; font-size: 16px;">Hi ${clientName || "there"},</p>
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
`.trim();
}

/**
 * Fetches a PDF from the given URL and returns it as base64 for email attachment.
 * On failure logs and returns null so the caller can still send the email without attachment.
 */
export async function fetchPdfAttachment(
	url: string,
	defaultFilename: string,
): Promise<PdfAttachment | null> {
	try {
		const res = await fetch(url);
		if (!res.ok) {
			console.warn(
				`[send-client-invoice-email] Failed to fetch PDF: ${res.status} ${res.statusText}`,
			);
			return null;
		}
		const buffer = await res.arrayBuffer();
		const base64 = Buffer.from(buffer).toString("base64");
		return {
			content: base64,
			filename: defaultFilename,
		};
	} catch (err) {
		console.error("[send-client-invoice-email] Error fetching PDF:", err);
		return null;
	}
}

/**
 * Sends the client invoice email via Resend.
 * Builds HTML, optionally attaches the bundled PDF, and POSTs to Resend API.
 * Throws on missing RESEND_API_KEY or Resend API error.
 */
export async function sendClientInvoiceEmail(
	params: SendClientInvoiceEmailParams,
): Promise<{ id: string }> {
	if (!RESEND_API_KEY) {
		throw new Error("RESEND_API_KEY is not configured");
	}

	const html = buildClientInvoiceEmailHtml(params);

	const payload: {
		from: string;
		to: string[];
		subject: string;
		html: string;
		attachments?: Array<{
			filename: string;
			content: string;
			content_type: string;
		}>;
	} = {
		from: RESEND_FROM_EMAIL,
		to: [params.to],
		subject: `Invoice ${params.invoiceNumber} - ${params.projectName}`,
		html,
	};

	if (params.bundledPdfUrl) {
		const attachment = await fetchPdfAttachment(
			params.bundledPdfUrl,
			params.bundledPdfName || `${params.invoiceNumber}.pdf`,
		);
		if (attachment) {
			payload.attachments = [
				{
					filename: attachment.filename,
					content: attachment.content,
					content_type: "application/pdf",
				},
			];
		}
	}

	const res = await fetch(RESEND_EMAILS_URL, {
		method: "POST",
		headers: {
			Authorization: `Bearer ${RESEND_API_KEY}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify(payload),
	});

	const data = (await res.json()) as { id?: string; message?: string };

	if (!res.ok) {
		console.error("[send-client-invoice-email] Resend API error:", data);
		throw new Error(data.message || "Failed to send email");
	}

	return data as { id: string };
}
