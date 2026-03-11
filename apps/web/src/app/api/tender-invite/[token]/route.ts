import { type NextRequest, NextResponse } from "next/server";
import {
	getTenderShareInviteContext,
	TenderShareInviteError,
} from "@/lib/tender-share-invite";

export async function GET(
	req: NextRequest,
	{ params }: { params: Promise<{ token: string }> },
) {
	try {
		const { token } = await params;
		const invite = await getTenderShareInviteContext(token);

		return NextResponse.json({
			valid: true,
			tender: {
				id: invite.tenderId,
				title: invite.title,
				deadline: invite.deadline,
				suburb: invite.suburb,
				state: invite.state,
				ndaRequired: invite.ndaRequired,
				documentsVisibility: invite.documentsVisibility,
				status: invite.status,
				builderName: invite.builderName,
				builderCompany: invite.builderCompany,
			},
		});
	} catch (error) {
		if (error instanceof TenderShareInviteError) {
			return NextResponse.json(
				{ valid: false, error: error.message },
				{ status: error.status },
			);
		}

		console.error("GET /api/tender-invite/[token] error:", error);
		return NextResponse.json(
			{ valid: false, error: "Failed to load invite" },
			{ status: 500 },
		);
	}
}
