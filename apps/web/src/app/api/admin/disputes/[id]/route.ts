import { type NextRequest, NextResponse } from "next/server";
import type { Database } from "@/integrations/supabase/types";
import { getAuthenticatedUser } from "@/lib/stripe/auth";

type AdminDisputeActionType = "mediation" | "arbitration" | "resolve";

function getActionTitle(actionType: AdminDisputeActionType) {
	switch (actionType) {
		case "mediation":
			return "Admin started mediation";
		case "arbitration":
			return "Admin escalated dispute to arbitration";
		case "resolve":
			return "Admin resolved dispute";
	}
}

export async function POST(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { id } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			selectFields: ["full_name", "company_name"],
		});
		const role = (profile as { role?: string }).role;

		if (role !== "admin") {
			return NextResponse.json(
				{ error: "Only platform admins can manage disputes." },
				{ status: 403 },
			);
		}

		const body = await req.json().catch(() => ({}));
		const actionType =
			typeof body.actionType === "string" ? body.actionType : null;
		const notes = typeof body.notes === "string" ? body.notes.trim() : "";

		if (
			actionType !== "mediation" &&
			actionType !== "arbitration" &&
			actionType !== "resolve"
		) {
			return NextResponse.json(
				{ error: "Invalid dispute action." },
				{ status: 400 },
			);
		}

		if (!notes) {
			return NextResponse.json(
				{ error: "Action notes are required." },
				{ status: 400 },
			);
		}

		const { data: dispute, error: disputeError } = await admin
			.from("job_issues")
			.select(
				"id, job_id, milestone_id, title, status, mediation_started_at, mediation_recommendation, mediation_completed_at, arbitration_started_at, arbitration_completed_at",
			)
			.eq("id", id)
			.maybeSingle();

		if (disputeError || !dispute) {
			return NextResponse.json(
				{ error: "Dispute not found." },
				{ status: 404 },
			);
		}

		const now = new Date().toISOString();
		const updateData: Database["public"]["Tables"]["job_issues"]["Update"] = {};
		const metadata: Record<string, unknown> = {
			actionType,
			notes,
			previousStatus: dispute.status,
		};

		if (actionType === "mediation") {
			updateData.status = "in_mediation";
			updateData.mediation_started_at = dispute.mediation_started_at ?? now;
			updateData.mediation_recommendation = notes;
		} else if (actionType === "arbitration") {
			updateData.status = "in_arbitration";
			updateData.arbitration_started_at = dispute.arbitration_started_at ?? now;
			if (dispute.mediation_started_at && !dispute.mediation_completed_at) {
				updateData.mediation_completed_at = now;
				updateData.mediation_recommendation =
					dispute.mediation_recommendation ?? notes;
			}
		} else {
			updateData.status = "resolved";
			updateData.resolution = notes;
			updateData.resolved_at = now;
			updateData.resolved_by = profile.id;

			if (dispute.mediation_started_at && !dispute.mediation_completed_at) {
				updateData.mediation_completed_at = now;
				updateData.mediation_recommendation =
					dispute.mediation_recommendation ?? notes;
			}

			if (dispute.arbitration_started_at && !dispute.arbitration_completed_at) {
				updateData.arbitration_completed_at = now;
				updateData.arbitration_decision = notes;
			}
		}

		metadata.nextStatus = updateData.status;

		const { error: updateError } = await admin
			.from("job_issues")
			.update(updateData)
			.eq("id", dispute.id);

		if (updateError) {
			return NextResponse.json(
				{ error: "Failed to update dispute." },
				{ status: 500 },
			);
		}

		const adminName =
			(profile as { company_name?: string | null; full_name?: string | null })
				.company_name ??
			(profile as { full_name?: string | null }).full_name ??
			"Admin";

		const { error: logError } = await admin.from("admin_activity_logs").insert({
			event_type: `dispute_${actionType}`,
			title: getActionTitle(actionType),
			description: `${adminName} updated dispute "${dispute.title}" with ${actionType} notes.`,
			job_id: dispute.job_id,
			issue_id: dispute.id,
			profile_id: profile.id,
			metadata,
		});

		if (logError) {
			console.error("[admin-disputes] failed to log admin action:", logError);
		}

		return NextResponse.json({ success: true });
	} catch (error) {
		if (error instanceof NextResponse) return error;
		console.error("POST /api/admin/disputes/[id] error:", error);
		return NextResponse.json(
			{ error: "Failed to manage dispute." },
			{ status: 500 },
		);
	}
}
