/**
 * GET /api/jobs/[id]/refund-requests
 *
 * Builder: returns refund requests for the job (status=pending or status=all).
 * Subcontractor: returns their own refund requests for the job (status filter optional, e.g. adjustment_proposed).
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";

export async function GET(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			allowedRoles: ["builder", "subcontractor"],
		});

		const { id: jobId } = await params;
		const { searchParams } = new URL(req.url);
		const statusFilter = searchParams.get("status") ?? "pending";

		const isBuilder = profile.role === "builder";

		if (isBuilder) {
			const { data: job } = await admin
				.from("jobs")
				.select("id, builder_id")
				.eq("id", jobId)
				.single();

			if (!job || job.builder_id !== profile.id) {
				return NextResponse.json(
					{ error: "Job not found or you are not the builder" },
					{ status: 404 },
				);
			}
		} else {
			const { data: bid } = await admin
				.from("bids")
				.select("id")
				.eq("job_id", jobId)
				.eq("subcontractor_id", profile.id)
				.eq("status", "accepted")
				.maybeSingle();

			if (!bid) {
				return NextResponse.json(
					{ error: "Job not found or you do not have an accepted bid" },
					{ status: 404 },
				);
			}
		}

		let query = admin
			.from("refund_requests")
			.select(
				"id, payment_intent_id, requested_by_profile_id, amount_dollars, reason, status, created_at, builder_response_amount_dollars, builder_response_reason, responded_at",
			)
			.eq("job_id", jobId)
			.order("created_at", { ascending: false });

		if (!isBuilder) {
			query = query.eq("requested_by_profile_id", profile.id);
		}

		if (statusFilter === "pending") {
			query = query.eq("status", "pending");
		} else if (statusFilter === "adjustment_proposed") {
			query = query.eq("status", "adjustment_proposed");
		} else if (statusFilter === "adjustment_declined") {
			query = query.eq("status", "adjustment_declined");
		}
		// status=all: no extra filter

		const { data: requests, error: reqError } = await query;

		if (reqError) {
			console.error("[refund-requests] GET error:", reqError);
			return NextResponse.json(
				{ error: "Failed to fetch refund requests" },
				{ status: 500 },
			);
		}

		// Enrich with payment label and requester name
		const paymentIntentIds = [
			...new Set(
				(requests ?? []).map(
					(r: { payment_intent_id: string }) => r.payment_intent_id,
				),
			),
		];
		const requesterIds = [
			...new Set(
				(requests ?? [])
					.map(
						(r: { requested_by_profile_id?: string }) =>
							r.requested_by_profile_id,
					)
					.filter(Boolean),
			),
		];

		const [piRows, profileRows] = await Promise.all([
			paymentIntentIds.length > 0
				? admin
						.from("payment_intents")
						.select("id, milestone_id")
						.in("id", paymentIntentIds)
				: Promise.resolve({ data: [] }),
			requesterIds.length > 0
				? admin.from("profiles").select("id, full_name").in("id", requesterIds)
				: Promise.resolve({ data: [] }),
		]);

		const pis = (piRows.data ?? []) as {
			id: string;
			milestone_id: string | null;
		}[];
		const milestones =
			pis.length > 0
				? await admin
						.from("job_milestones")
						.select("id, title")
						.in(
							"id",
							pis.map((p) => p.milestone_id).filter(Boolean) as string[],
						)
				: { data: [] };
		const milestoneMap = new Map(
			(milestones.data ?? []).map((m: { id: string; title: string }) => [
				m.id,
				m.title,
			]),
		);
		const piToLabel = new Map<string, string>();
		for (const p of pis) {
			piToLabel.set(
				p.id,
				p.milestone_id
					? (milestoneMap.get(p.milestone_id) ?? "Milestone payment")
					: "Timesheet payment",
			);
		}
		const profileMap = new Map(
			(profileRows.data ?? []).map((p: { id: string; full_name: string }) => [
				p.id,
				p.full_name ?? "Subcontractor",
			]),
		);

		const list = (requests ?? []).map((r: Record<string, unknown>) => ({
			...r,
			payment_label: piToLabel.get(r.payment_intent_id as string) ?? "Payment",
			requested_by_name: r.requested_by_profile_id
				? (profileMap.get(r.requested_by_profile_id as string) ??
					"Subcontractor")
				: "Subcontractor",
		}));

		return NextResponse.json({ refund_requests: list });
	} catch (error: unknown) {
		if (error instanceof NextResponse) return error;
		console.error("[refund-requests] GET error:", error);
		return NextResponse.json(
			{ error: "Failed to fetch refund requests" },
			{ status: 500 },
		);
	}
}
