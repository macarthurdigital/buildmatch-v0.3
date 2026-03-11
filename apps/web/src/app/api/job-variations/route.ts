import { type NextRequest, NextResponse } from "next/server";
import { getRequestIp } from "@/lib/server/request-ip";
import { getAuthenticatedUser } from "@/lib/stripe/auth";

const VALID_VARIATION_TYPES = new Set([
	"scope_increase",
	"scope_decrease",
	"timeline_extension",
	"timeline_reduction",
	"material_change",
	"other",
]);

export async function POST(req: NextRequest) {
	try {
		const body = await req.json().catch(() => null);
		if (!body || typeof body !== "object") {
			return NextResponse.json(
				{ error: "Invalid request body" },
				{ status: 400 },
			);
		}

		const {
			jobId,
			variationType,
			title,
			description,
			amountChange,
			daysChange,
			milestoneId,
			createNewMilestone,
			newMilestoneTitle,
		} = body as Record<string, unknown>;

		if (typeof jobId !== "string" || !jobId) {
			return NextResponse.json(
				{ error: "Job ID is required" },
				{ status: 400 },
			);
		}
		if (
			typeof variationType !== "string" ||
			!VALID_VARIATION_TYPES.has(variationType)
		) {
			return NextResponse.json(
				{ error: "Invalid variation type" },
				{ status: 400 },
			);
		}

		const titleValue = typeof title === "string" ? title.trim() : "";
		const descriptionValue =
			typeof description === "string" ? description.trim() : "";
		if (!titleValue) {
			return NextResponse.json(
				{ error: "Please provide a title for this variation" },
				{ status: 400 },
			);
		}
		if (!descriptionValue) {
			return NextResponse.json(
				{ error: "Please describe the variation" },
				{ status: 400 },
			);
		}

		const parsedAmountChange =
			typeof amountChange === "number"
				? amountChange
				: Number(amountChange ?? 0);
		const parsedDaysChange =
			typeof daysChange === "number" ? daysChange : Number(daysChange ?? 0);
		if (
			!Number.isFinite(parsedAmountChange) ||
			!Number.isFinite(parsedDaysChange)
		) {
			return NextResponse.json(
				{ error: "Variation amounts and days must be valid numbers" },
				{ status: 400 },
			);
		}

		const createNewMilestoneValue = createNewMilestone === true;
		const milestoneIdValue =
			typeof milestoneId === "string" && milestoneId ? milestoneId : null;
		const newMilestoneTitleValue =
			typeof newMilestoneTitle === "string" && newMilestoneTitle.trim()
				? newMilestoneTitle.trim()
				: null;

		const { profile, admin } = await getAuthenticatedUser(req, {
			allowedRoles: ["builder", "subcontractor"],
			selectFields: ["id", "role"],
		});

		const [
			{ data: job, error: jobError },
			{ data: acceptedBid, error: bidError },
		] = await Promise.all([
			admin.from("jobs").select("id, builder_id").eq("id", jobId).maybeSingle(),
			admin
				.from("bids")
				.select("subcontractor_id")
				.eq("job_id", jobId)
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

		const canCreate =
			(profile.role === "builder" && job.builder_id === profile.id) ||
			(profile.role === "subcontractor" &&
				acceptedBid.subcontractor_id === profile.id);

		if (!canCreate) {
			return NextResponse.json(
				{ error: "You do not have permission to create this variation" },
				{ status: 403 },
			);
		}

		const { data: createdVariation, error: insertError } = await admin
			.from("job_variations")
			.insert({
				job_id: jobId,
				requested_by: profile.id,
				variation_type: variationType,
				title: titleValue,
				description: descriptionValue,
				amount_change: parsedAmountChange,
				days_change: parsedDaysChange,
				milestone_id: createNewMilestoneValue ? null : milestoneIdValue,
				create_new_milestone: createNewMilestoneValue,
				new_milestone_title: createNewMilestoneValue
					? newMilestoneTitleValue
					: null,
				proposer_ip_address: getRequestIp(req),
			})
			.select("id")
			.single();

		if (insertError || !createdVariation) {
			throw insertError || new Error("Failed to create variation");
		}

		return NextResponse.json({
			success: true,
			variationId: createdVariation.id,
		});
	} catch (error) {
		if (error instanceof Response) {
			return error;
		}

		console.error("Error creating variation:", error);
		return NextResponse.json(
			{
				error:
					error instanceof Error ? error.message : "Failed to create variation",
			},
			{ status: 500 },
		);
	}
}
