import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";

interface UpdateTenderResponseStatusBody {
	status?: "accepted" | "declined";
}

export async function PATCH(
	req: NextRequest,
	{ params }: { params: Promise<{ responseId: string }> },
) {
	try {
		const { responseId } = await params;
		const { admin, profile } = await getAuthenticatedUser(req, {
			requiredRole: "builder",
		});

		if (!responseId) {
			return NextResponse.json(
				{ success: false, error: "Response ID is required" },
				{ status: 400 },
			);
		}

		const body = (await req
			.json()
			.catch(() => ({}))) as UpdateTenderResponseStatusBody;
		const status = body.status;
		if (status !== "accepted" && status !== "declined") {
			return NextResponse.json(
				{ success: false, error: "Invalid status" },
				{ status: 400 },
			);
		}

		const { data: response, error: responseError } = await admin
			.from("tender_responses")
			.select("id, tender_id, status")
			.eq("id", responseId)
			.maybeSingle();

		if (responseError) {
			console.error("Error loading tender response:", responseError);
			return NextResponse.json(
				{ success: false, error: "Failed to load response" },
				{ status: 500 },
			);
		}

		if (!response) {
			return NextResponse.json(
				{ success: false, error: "Response not found" },
				{ status: 404 },
			);
		}

		const { data: tender, error: tenderError } = await admin
			.from("tenders")
			.select("id")
			.eq("id", response.tender_id)
			.eq("builder_id", profile.id)
			.maybeSingle();

		if (tenderError) {
			console.error("Error verifying tender ownership:", tenderError);
			return NextResponse.json(
				{ success: false, error: "Failed to verify response ownership" },
				{ status: 500 },
			);
		}

		if (!tender) {
			return NextResponse.json(
				{
					success: false,
					error: "You do not have permission to update this response",
				},
				{ status: 403 },
			);
		}

		const timestamp = new Date().toISOString();
		const updates = {
			status,
			accepted_at: status === "accepted" ? timestamp : null,
			declined_at: status === "declined" ? timestamp : null,
		};

		const { data: updatedResponse, error: updateError } = await admin
			.from("tender_responses")
			.update(updates)
			.eq("id", responseId)
			.select("id, status, accepted_at, declined_at")
			.maybeSingle();

		if (updateError) {
			console.error("Error updating tender response status:", updateError);
			return NextResponse.json(
				{ success: false, error: "Failed to update response" },
				{ status: 500 },
			);
		}

		if (!updatedResponse) {
			return NextResponse.json(
				{ success: false, error: "Response update did not apply" },
				{ status: 409 },
			);
		}

		return NextResponse.json({
			success: true,
			response: updatedResponse,
		});
	} catch (error) {
		if (error instanceof NextResponse) return error;
		console.error(
			"PATCH /api/tender-responses/[responseId]/status error:",
			error,
		);
		return NextResponse.json(
			{ success: false, error: "Failed to update response status" },
			{ status: 500 },
		);
	}
}
