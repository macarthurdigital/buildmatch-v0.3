/**
 * POST /api/invoices/merge-client-pdf
 *
 * Builds the bundled client invoice PDF (summary + appended subcontractor PDFs),
 * uploads to project-invoices storage, and updates the client invoice.
 * Replaces the Supabase Edge Function merge-invoices-pdf.
 *
 * Auth: Bearer token (Supabase JWT), builder only.
 * Body: { clientInvoiceId, projectId, invoiceNumber, fileUrls }
 */

import { type NextRequest, NextResponse } from "next/server";
import { mergeClientInvoicePdf } from "@/lib/invoices/merge-client-invoice-pdf";
import { getAuthenticatedUser } from "@/lib/stripe/auth";

export async function POST(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "builder",
		});

		const body = await req.json();
		const { clientInvoiceId, projectId, invoiceNumber, fileUrls } = body as {
			clientInvoiceId?: string;
			projectId?: string;
			invoiceNumber?: string;
			fileUrls?: string[];
		};

		if (
			!clientInvoiceId ||
			!projectId ||
			!invoiceNumber ||
			!Array.isArray(fileUrls)
		) {
			return NextResponse.json(
				{
					error:
						"Missing clientInvoiceId, projectId, invoiceNumber, or fileUrls",
				},
				{ status: 400 },
			);
		}

		const { data: invoice } = await admin
			.from("client_invoices")
			.select("id, project_id")
			.eq("id", clientInvoiceId)
			.single();

		if (!invoice || invoice.project_id !== projectId) {
			return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
		}

		const { data: project } = await admin
			.from("builder_projects")
			.select("id, builder_id")
			.eq("id", projectId)
			.single();

		if (!project || project.builder_id !== profile.id) {
			return NextResponse.json({ error: "Forbidden" }, { status: 403 });
		}

		const result = await mergeClientInvoicePdf(admin, {
			clientInvoiceId,
			projectId,
			invoiceNumber,
			fileUrls,
		});

		return NextResponse.json({
			success: true,
			bundledPdfUrl: result.bundledPdfUrl,
			bundledPdfName: result.bundledPdfName,
			pageCount: result.pageCount,
		});
	} catch (err: unknown) {
		if (err && typeof err === "object" && "status" in err) {
			throw err;
		}
		console.error("[merge-client-pdf]", err);
		return NextResponse.json(
			{
				error: "Failed to merge PDF",
				details: err instanceof Error ? err.message : "",
			},
			{ status: 500 },
		);
	}
}
