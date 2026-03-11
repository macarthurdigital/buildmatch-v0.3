/**
 * DELETE /api/sub-company/external-job-assignments/[id] – Remove external job assignment (admin only).
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { assertSubCompanyAdmin } from "../../lib/helpers";

export async function DELETE(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { id } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		const { data: assignment, error: fetchError } = await admin
			.from("sub_company_external_job_assignments")
			.select("id, membership_id")
			.eq("id", id)
			.maybeSingle();

		if (fetchError || !assignment) {
			return NextResponse.json(
				{ error: "Assignment not found" },
				{ status: 404 },
			);
		}

		const { data: mem, error: memError } = await admin
			.from("sub_company_memberships")
			.select("company_id")
			.eq("id", assignment.membership_id)
			.maybeSingle();

		if (memError || !mem) {
			return NextResponse.json(
				{ error: "Assignment not found" },
				{ status: 404 },
			);
		}

		await assertSubCompanyAdmin(admin, mem.company_id, profile.id);

		const { error: deleteError } = await admin
			.from("sub_company_external_job_assignments")
			.delete()
			.eq("id", id);

		if (deleteError) {
			console.error("Error deleting external job assignment:", deleteError);
			return NextResponse.json(
				{ error: "Failed to remove assignment" },
				{ status: 500 },
			);
		}

		return NextResponse.json({ success: true });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error(
			"DELETE /api/sub-company/external-job-assignments/[id] error:",
			e,
		);
		return NextResponse.json(
			{ error: "Failed to remove assignment" },
			{ status: 500 },
		);
	}
}
