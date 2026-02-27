/**
 * POST /api/time-logs/[id]/reject – Builder rejects a time log with reason/notes.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";

export async function POST(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { id } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "builder",
		});

		const body = await req.json().catch(() => ({}));
		const rejection_reason =
			typeof body.rejection_reason === "string"
				? body.rejection_reason.trim() || null
				: null;
		const rejection_notes =
			typeof body.rejection_notes === "string"
				? body.rejection_notes.trim() || null
				: null;

		// Verify time log belongs to a job owned by the builder
		const { data: timeLog, error: fetchError } = await admin
			.from("time_logs")
			.select("id, job_id")
			.eq("id", id)
			.maybeSingle();

		if (fetchError || !timeLog) {
			return NextResponse.json(
				{ error: "Time log not found" },
				{ status: 404 },
			);
		}

		const { data: job, error: jobError } = await admin
			.from("jobs")
			.select("id, builder_id")
			.eq("id", timeLog.job_id)
			.maybeSingle();

		if (jobError || !job) {
			return NextResponse.json(
				{ error: "Job not found" },
				{ status: 404 },
			);
		}

		if ((job as { builder_id: string }).builder_id !== profile.id) {
			return NextResponse.json(
				{ error: "You do not have access to this time log" },
				{ status: 403 },
			);
		}

		const { error: updateError } = await admin
			.from("time_logs")
			.update({
				status: "rejected",
				rejection_reason,
				rejection_notes,
			})
			.eq("id", id);

		if (updateError) {
			console.error("Error rejecting time log:", updateError);
			return NextResponse.json(
				{ error: "Failed to reject time log" },
				{ status: 500 },
			);
		}

		return NextResponse.json({ success: true });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("POST /api/time-logs/[id]/reject error:", e);
		return NextResponse.json(
			{ error: "Failed to reject time log" },
			{ status: 500 },
		);
	}
}
