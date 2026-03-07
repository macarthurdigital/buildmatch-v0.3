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
import { emailTheme } from "@/emails/theme";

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
		? `<p style="margin: 4px 0; color: ${emailTheme.text}; font-family: ${emailTheme.fontFamily};">Due Date: <strong>${new Date(dueDate).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}</strong></p>`
		: "";

	const attachmentNote = bundledPdfUrl
		? `<p style="margin: 20px 0 0 0; color: ${emailTheme.muted}; font-size: 14px; font-family: ${emailTheme.fontFamily};">The invoice summary and supporting documents are attached to this email.</p>`
		: `<p style="margin: 20px 0 0 0; color: ${emailTheme.muted}; font-size: 14px; font-family: ${emailTheme.fontFamily};">Click the button above to view the full invoice with supporting documents.</p>`;

	return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <link href="${emailTheme.interFontUrl}" rel="stylesheet">
</head>
<body style="font-family: ${emailTheme.fontFamily}; background-color: ${emailTheme.bodyBg}; margin: 0; padding: 20px;">
  <div style="max-width: 600px; margin: 0 auto; background-color: ${emailTheme.card}; border-radius: 8px; overflow: hidden;">
    <div style="background-color: ${emailTheme.primary}; padding: 24px 32px; text-align: center;">
      <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 700; font-family: ${emailTheme.fontFamily};">BuildMatch</h1>
      <p style="color: rgba(255,255,255,0.7); margin: 8px 0 0 0; font-size: 14px; font-family: ${emailTheme.fontFamily};">Invoice ${invoiceNumber} — ${projectName}</p>
    </div>
    <div style="padding: 32px;">
      <p style="margin: 0 0 16px 0; font-size: 16px; color: ${emailTheme.heading}; font-family: ${emailTheme.fontFamily};">Hi ${clientName || "there"},</p>
      <p style="margin: 0 0 20px 0; color: ${emailTheme.text}; font-size: 16px; line-height: 1.6; font-family: ${emailTheme.fontFamily};">Please find your invoice for the work completed on your project below.</p>
      <div style="background-color: ${emailTheme.infoBlock}; border-radius: 8px; padding: 20px; margin: 20px 0; border: 1px solid ${emailTheme.border};">
        <p style="margin: 4px 0; color: ${emailTheme.text}; font-family: ${emailTheme.fontFamily};">Invoice Number: <strong>${invoiceNumber}</strong></p>
        <p style="margin: 4px 0; color: ${emailTheme.text}; font-family: ${emailTheme.fontFamily};">Amount Due: <strong style="color: ${emailTheme.heading}; font-size: 20px;">${formattedTotal}</strong></p>
        ${dueDateText}
      </div>
      <div style="text-align: center; margin: 28px 0;">
        <a href="${shareUrl}" style="display: inline-block; background-color: ${emailTheme.accent}; color: #ffffff; padding: 14px 32px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; font-family: ${emailTheme.fontFamily};">View Invoice Online</a>
      </div>
      ${attachmentNote}
      <p style="margin: 20px 0 0 0; color: ${emailTheme.muted}; font-size: 14px; line-height: 1.5; font-family: ${emailTheme.fontFamily};">If you have any questions about this invoice, please don't hesitate to reach out.</p>
      <hr style="border: none; border-top: 1px solid ${emailTheme.border}; margin: 28px 0 20px 0;">
      <p style="margin: 0; color: ${emailTheme.muted}; font-size: 14px; line-height: 1.5; font-family: ${emailTheme.fontFamily};">You're receiving this because you use BuildMatch.<br>The BuildMatch Team</p>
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
