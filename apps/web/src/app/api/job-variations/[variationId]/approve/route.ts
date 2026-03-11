import { type NextRequest, NextResponse } from "next/server";
import { getRequestIp } from "@/lib/server/request-ip";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { generateVariationAddendum } from "@/lib/variation-addendum-pdf";

interface ApprovalSnapshot {
	variationId: string;
	originalMilestoneId: string | null;
	originalStatus: string;
	originalReviewedAt: string | null;
	originalReviewedBy: string | null;
	originalReviewNotes: string | null;
	originalAcceptorIpAddress: string | null;
	jobId: string;
	originalVariationTotal: number;
	updatedMilestoneId: string | null;
	originalMilestoneAmount: number | null;
	createdMilestoneId: string | null;
	attemptStartedAt: string;
}

async function rollbackApproval(admin: any, snapshot: ApprovalSnapshot) {
	const rollbackSteps: Array<() => Promise<any>> = [
		() =>
			admin
				.from("job_variations")
				.update({
					status: snapshot.originalStatus,
					reviewed_at: snapshot.originalReviewedAt,
					reviewed_by: snapshot.originalReviewedBy,
					review_notes: snapshot.originalReviewNotes,
					acceptor_ip_address: snapshot.originalAcceptorIpAddress,
					milestone_id: snapshot.originalMilestoneId,
				})
				.eq("id", snapshot.variationId),
		() =>
			admin
				.from("jobs")
				.update({ variation_total: snapshot.originalVariationTotal })
				.eq("id", snapshot.jobId),
	];

	if (snapshot.updatedMilestoneId && snapshot.originalMilestoneAmount != null) {
		rollbackSteps.push(() =>
			admin
				.from("job_milestones")
				.update({ amount: snapshot.originalMilestoneAmount })
				.eq("id", snapshot.updatedMilestoneId),
		);
	}

	if (snapshot.createdMilestoneId) {
		rollbackSteps.push(() =>
			admin
				.from("job_milestones")
				.delete()
				.eq("id", snapshot.createdMilestoneId),
		);
	}

	rollbackSteps.push(() =>
		admin
			.from("job_variation_history")
			.delete()
			.eq("variation_id", snapshot.variationId)
			.gte("created_at", snapshot.attemptStartedAt),
	);

	const rollbackErrors: unknown[] = [];

	for (const step of rollbackSteps) {
		try {
			const result = await step();
			if (result?.error) {
				rollbackErrors.push(result.error);
			}
		} catch (rollbackError) {
			rollbackErrors.push(rollbackError);
		}
	}

	if (rollbackErrors.length > 0) {
		console.error(
			"Variation approval rollback encountered errors",
			rollbackErrors,
		);
	}
}

export async function POST(
	req: NextRequest,
	context: { params: Promise<{ variationId: string }> },
) {
	try {
		const { variationId } = await context.params;
		if (!variationId) {
			return NextResponse.json(
				{ error: "Variation ID is required" },
				{ status: 400 },
			);
		}

		const { profile, admin } = await getAuthenticatedUser(req, {
			allowedRoles: ["builder", "subcontractor"],
			selectFields: ["id", "role"],
		});

		const { data: variation, error: variationError } = await admin
			.from("job_variations")
			.select(
				"id, job_id, requested_by, status, title, description, amount_change, milestone_id, create_new_milestone, new_milestone_title, reviewed_at, reviewed_by, review_notes, acceptor_ip_address",
			)
			.eq("id", variationId)
			.maybeSingle();

		if (variationError) {
			throw variationError;
		}
		if (!variation) {
			return NextResponse.json(
				{ error: "Variation not found" },
				{ status: 404 },
			);
		}
		if (variation.status !== "pending") {
			return NextResponse.json(
				{
					error:
						"Only variations awaiting counterparty final approval can be approved",
				},
				{ status: 400 },
			);
		}
		if (variation.requested_by === profile.id) {
			return NextResponse.json(
				{ error: "You cannot give final approval to your own variation" },
				{ status: 403 },
			);
		}

		const [
			{ data: job, error: jobError },
			{ data: acceptedBid, error: bidError },
		] = await Promise.all([
			admin
				.from("jobs")
				.select("id, builder_id, variation_total")
				.eq("id", variation.job_id)
				.maybeSingle(),
			admin
				.from("bids")
				.select("subcontractor_id")
				.eq("job_id", variation.job_id)
				.eq("status", "accepted")
				.maybeSingle(),
		]);

		if (jobError) {
			throw jobError;
		}
		if (bidError) {
			throw bidError;
		}
		if (!job) {
			return NextResponse.json({ error: "Job not found" }, { status: 404 });
		}
		if (!acceptedBid) {
			return NextResponse.json(
				{ error: "Accepted job bid not found" },
				{ status: 400 },
			);
		}

		const canApprove =
			(profile.role === "builder" && job.builder_id === profile.id) ||
			(profile.role === "subcontractor" &&
				acceptedBid.subcontractor_id === profile.id);

		if (!canApprove) {
			return NextResponse.json(
				{ error: "You do not have permission to approve this variation" },
				{ status: 403 },
			);
		}

		const attemptStartedAt = new Date().toISOString();
		const reviewedAt = attemptStartedAt;
		const acceptorIpAddress = getRequestIp(req);
		const updatedJobVariationTotal =
			Number(job.variation_total || 0) + Number(variation.amount_change || 0);
		const createNewMilestone =
			variation.create_new_milestone === true &&
			Number(variation.amount_change || 0) > 0;

		let updatedMilestoneId: string | null = null;
		let originalMilestoneAmount: number | null = null;
		let createdMilestoneId: string | null = null;

		if (createNewMilestone) {
			const { data: maxOrder, error: maxOrderError } = await admin
				.from("job_milestones")
				.select("order_index")
				.eq("job_id", variation.job_id)
				.order("order_index", { ascending: false })
				.limit(1)
				.maybeSingle();

			if (maxOrderError) {
				throw maxOrderError;
			}

			const nextOrderIndex = (maxOrder?.order_index ?? -1) + 1;
			const newMilestoneTitle =
				variation.new_milestone_title?.trim() ||
				`Variation: ${variation.title}`;

			const { data: newMilestone, error: newMilestoneError } = await admin
				.from("job_milestones")
				.insert({
					job_id: variation.job_id,
					title: newMilestoneTitle,
					description: variation.description || null,
					amount: Math.abs(Number(variation.amount_change || 0)),
					order_index: nextOrderIndex,
					status: "pending",
				})
				.select("id")
				.single();

			if (newMilestoneError || !newMilestone) {
				throw newMilestoneError || new Error("Failed to create milestone");
			}

			createdMilestoneId = newMilestone.id;
			updatedMilestoneId = newMilestone.id;
		} else if (
			variation.milestone_id &&
			Number(variation.amount_change || 0) !== 0
		) {
			const { data: currentMilestone, error: currentMilestoneError } =
				await admin
					.from("job_milestones")
					.select("id, amount")
					.eq("id", variation.milestone_id)
					.maybeSingle();

			if (currentMilestoneError) {
				throw currentMilestoneError;
			}
			if (!currentMilestone) {
				throw new Error("Linked milestone not found");
			}

			updatedMilestoneId = currentMilestone.id;
			originalMilestoneAmount = Number(currentMilestone.amount || 0);

			const { error: milestoneUpdateError } = await admin
				.from("job_milestones")
				.update({
					amount:
						Number(currentMilestone.amount || 0) +
						Number(variation.amount_change || 0),
				})
				.eq("id", currentMilestone.id);

			if (milestoneUpdateError) {
				throw milestoneUpdateError;
			}
		}

		const snapshot: ApprovalSnapshot = {
			variationId: variation.id,
			originalMilestoneId: variation.milestone_id,
			originalStatus: variation.status,
			originalReviewedAt: variation.reviewed_at,
			originalReviewedBy: variation.reviewed_by,
			originalReviewNotes: variation.review_notes,
			originalAcceptorIpAddress: variation.acceptor_ip_address,
			jobId: variation.job_id,
			originalVariationTotal: Number(job.variation_total || 0),
			updatedMilestoneId:
				createdMilestoneId == null ? updatedMilestoneId : null,
			originalMilestoneAmount,
			createdMilestoneId,
			attemptStartedAt,
		};

		try {
			const { data: updatedVariation, error: variationUpdateError } =
				await admin
					.from("job_variations")
					.update({
						status: "approved",
						reviewed_by: profile.id,
						reviewed_at: reviewedAt,
						acceptor_ip_address: acceptorIpAddress,
						milestone_id: updatedMilestoneId,
					})
					.eq("id", variation.id)
					.eq("status", "pending")
					.select("id")
					.maybeSingle();

			if (variationUpdateError) {
				throw variationUpdateError;
			}
			if (!updatedVariation) {
				throw new Error(
					"Variation could not be approved because it is no longer pending.",
				);
			}

			const { error: jobUpdateError } = await admin
				.from("jobs")
				.update({ variation_total: updatedJobVariationTotal })
				.eq("id", variation.job_id);

			if (jobUpdateError) {
				throw jobUpdateError;
			}

			const addendum = await generateVariationAddendum({
				admin,
				variationId: variation.id,
				jobId: variation.job_id,
			});

			return NextResponse.json({
				success: true,
				hadMilestoneUpdate:
					createNewMilestone || variation.milestone_id != null,
				addendumLabel: addendum.addendum_label ?? null,
				documentUrl: addendum.document_url ?? null,
			});
		} catch (error) {
			await rollbackApproval(admin, snapshot);
			throw error;
		}
	} catch (error) {
		if (error instanceof Response) {
			return error;
		}

		console.error("Error approving variation with addendum:", error);
		const message =
			error instanceof Error
				? error.message
				: "Variation approval could not be completed because the executed addendum could not be created. No approval was saved.";

		return NextResponse.json(
			{
				error:
					message ||
					"Variation approval could not be completed because the executed addendum could not be created. No approval was saved.",
			},
			{ status: 500 },
		);
	}
}
