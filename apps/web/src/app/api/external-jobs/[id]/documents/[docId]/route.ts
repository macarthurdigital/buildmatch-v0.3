/**
 * DELETE /api/external-jobs/[id]/documents/[docId] – Delete document record.
 * Does not delete the file from storage; client or separate flow can do that.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { getExternalJobAndAssertOwnership } from "../../../lib/get-job";

export async function DELETE(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string; docId: string }> },
) {
	try {
		const { id, docId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		await getExternalJobAndAssertOwnership(admin, id, profile.id);

		const { error } = await admin
			.from("external_job_documents")
			.delete()
			.eq("id", docId)
			.eq("external_job_id", id)
			.eq("subcontractor_id", profile.id);

		if (error) {
			console.error("Error deleting external job document:", error);
			return NextResponse.json(
				{ error: "Failed to delete document" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ success: true });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("DELETE /api/external-jobs/[id]/documents/[docId] error:", e);
		return NextResponse.json(
			{ error: "Failed to delete document" },
			{ status: 500 },
		);
	}
}
