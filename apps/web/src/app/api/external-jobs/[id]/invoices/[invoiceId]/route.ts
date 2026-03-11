/**
 * PATCH /api/external-jobs/[id]/invoices/[invoiceId] – Update invoice (e.g. status, share_token, pdf_url).
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { getExternalJobAndAssertOwnership } from "../../../lib/get-job";

export async function PATCH(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string; invoiceId: string }> },
) {
	try {
		const { id, invoiceId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		await getExternalJobAndAssertOwnership(admin, id, profile.id);

		const { data: existing } = await admin
			.from("external_invoices")
			.select("id")
			.eq("id", invoiceId)
			.eq("external_job_id", id)
			.eq("subcontractor_id", profile.id)
			.maybeSingle();

		if (!existing) {
			return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
		}

		const body = await req.json().catch(() => ({}));
		const update: Record<string, unknown> = {};
		const allowed = [
			"invoice_number",
			"description",
			"amount",
			"gst_amount",
			"total_inc_gst",
			"invoice_date",
			"due_date",
			"status",
			"line_items",
			"share_token",
			"pdf_url",
		] as const;
		for (const key of allowed) {
			if (body[key] === undefined) continue;
			if (
				key === "invoice_number" ||
				key === "description" ||
				key === "invoice_date" ||
				key === "due_date" ||
				key === "status" ||
				key === "share_token" ||
				key === "pdf_url"
			) {
				update[key] = body[key] != null ? String(body[key]) : null;
			} else if (
				key === "amount" ||
				key === "gst_amount" ||
				key === "total_inc_gst"
			) {
				update[key] =
					typeof body[key] === "number" && Number.isFinite(body[key])
						? body[key]
						: 0;
			} else if (key === "line_items") {
				update[key] = Array.isArray(body[key]) ? body[key] : [];
			}
		}
		if (Object.keys(update).length === 0) {
			return NextResponse.json(
				{ error: "No fields to update" },
				{ status: 400 },
			);
		}

		const { data: invoice, error } = await admin
			.from("external_invoices")
			.update(update)
			.eq("id", invoiceId)
			.eq("external_job_id", id)
			.eq("subcontractor_id", profile.id)
			.select()
			.single();

		if (error) {
			console.error("Error updating external invoice:", error);
			return NextResponse.json(
				{ error: "Failed to update invoice" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ invoice });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error(
			"PATCH /api/external-jobs/[id]/invoices/[invoiceId] error:",
			e,
		);
		return NextResponse.json(
			{ error: "Failed to update invoice" },
			{ status: 500 },
		);
	}
}

export async function DELETE(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string; invoiceId: string }> },
) {
	try {
		const { id, invoiceId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		await getExternalJobAndAssertOwnership(admin, id, profile.id);

		const { data: existing } = await admin
			.from("external_invoices")
			.select("id")
			.eq("id", invoiceId)
			.eq("external_job_id", id)
			.eq("subcontractor_id", profile.id)
			.maybeSingle();

		if (!existing) {
			return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
		}

		const { error } = await admin
			.from("external_invoices")
			.delete()
			.eq("id", invoiceId)
			.eq("external_job_id", id)
			.eq("subcontractor_id", profile.id);

		if (error) {
			console.error("Error deleting external invoice:", error);
			return NextResponse.json(
				{ error: "Failed to delete invoice" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ success: true });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error(
			"DELETE /api/external-jobs/[id]/invoices/[invoiceId] error:",
			e,
		);
		return NextResponse.json(
			{ error: "Failed to delete invoice" },
			{ status: 500 },
		);
	}
}
