import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import {
	createTenderShareClaim,
	getTenderShareInviteContext,
	TenderShareInviteError,
} from "@/lib/tender-share-invite";

interface AcceptTenderInviteBody {
	token: string;
}

export async function POST(req: NextRequest) {
	try {
		const { admin, profile } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		const body = (await req.json().catch(() => ({}))) as AcceptTenderInviteBody;
		const token = typeof body.token === "string" ? body.token : "";
		if (!token.trim()) {
			return NextResponse.json(
				{ success: false, error: "Invite token is required" },
				{ status: 400 },
			);
		}

		const invite = await getTenderShareInviteContext(token, admin);
		await createTenderShareClaim(admin, invite.inviteId, profile.id);

		return NextResponse.json({
			success: true,
			tenderId: invite.tenderId,
		});
	} catch (error) {
		if (error instanceof NextResponse) return error;

		if (error instanceof TenderShareInviteError) {
			return NextResponse.json(
				{ success: false, error: error.message },
				{ status: error.status },
			);
		}

		console.error("POST /api/tender-invite/accept error:", error);
		return NextResponse.json(
			{ success: false, error: "Failed to accept invite" },
			{ status: 500 },
		);
	}
}
