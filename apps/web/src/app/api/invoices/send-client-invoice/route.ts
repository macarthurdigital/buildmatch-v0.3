/**
 * POST /api/invoices/send-client-invoice
 *
 * Sends the client invoice notification email via Resend (same content and
 * behaviour as the former Supabase Edge Function send-client-invoice).
 * Supersedes the Edge Function; the app calls this route with a Bearer token
 * to avoid JWT issues with Edge Function verification.
 *
 * Auth: Bearer token (Supabase JWT), builder only.
 * Body: to, clientName, invoiceNumber, total, dueDate, shareUrl, projectName,
 *       bundledPdfUrl?, bundledPdfName?, clientInvoiceId?, projectId?
 * If clientInvoiceId and projectId are both provided, verifies the invoice
 * belongs to the builder's project before sending.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { sendClientInvoiceEmail } from "@/lib/invoices/send-client-invoice-email";

interface SendClientInvoiceBody {
	to?: string;
	clientName?: string;
	invoiceNumber?: string;
	total?: number;
	dueDate?: string | null;
	shareUrl?: string;
	projectName?: string;
	bundledPdfUrl?: string | null;
	bundledPdfName?: string | null;
	clientInvoiceId?: string;
	projectId?: string;
}

export async function POST(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "builder",
		});

		const body = (await req.json()) as SendClientInvoiceBody;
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
			clientInvoiceId,
			projectId,
		} = body;

		if (!to || !invoiceNumber || !shareUrl) {
			return NextResponse.json(
				{ error: "Missing required fields: to, invoiceNumber, shareUrl" },
				{ status: 400 },
			);
		}

		if (clientInvoiceId && projectId) {
			const { data: invoice } = await admin
				.from("client_invoices")
				.select("id, project_id")
				.eq("id", clientInvoiceId)
				.single();

			if (!invoice || invoice.project_id !== projectId) {
				return NextResponse.json(
					{ error: "Invoice not found" },
					{ status: 404 },
				);
			}

			const { data: project } = await admin
				.from("builder_projects")
				.select("id, builder_id")
				.eq("id", projectId)
				.single();

			if (!project || project.builder_id !== profile.id) {
				return NextResponse.json(
					{ error: "Forbidden" },
					{ status: 403 },
				);
			}
		}

		const data = await sendClientInvoiceEmail({
			to,
			clientName: clientName ?? "Client",
			invoiceNumber,
			total: total ?? 0,
			dueDate: dueDate ?? null,
			shareUrl,
			projectName: projectName ?? "",
			bundledPdfUrl: bundledPdfUrl ?? null,
			bundledPdfName: bundledPdfName ?? null,
		});

		return NextResponse.json(data);
	} catch (err: unknown) {
		if (err && typeof err === "object" && "status" in err) {
			throw err;
		}
		console.error("[send-client-invoice]", err);
		return NextResponse.json(
			{ error: "Failed to send invoice email" },
			{ status: 500 },
		);
	}
}
