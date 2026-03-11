import { type NextRequest, NextResponse } from "next/server";
import { sendTransactionalEmail } from "@/lib/email-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
	createTenderShareClaim,
	getTenderShareInviteContext,
	normalizeInviteEmail,
	TenderShareInviteError,
} from "@/lib/tender-share-invite";

interface ClaimTenderInviteBody {
	token: string;
	email: string;
	fullName: string;
	password: string;
	phone?: string;
}

function isValidEmail(email: string) {
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function POST(req: NextRequest) {
	try {
		const body = (await req.json().catch(() => ({}))) as ClaimTenderInviteBody;
		const token = typeof body.token === "string" ? body.token : "";
		const email = normalizeInviteEmail(
			typeof body.email === "string" ? body.email : "",
		);
		const fullName =
			typeof body.fullName === "string" ? body.fullName.trim() : "";
		const password = typeof body.password === "string" ? body.password : "";
		const phone =
			typeof body.phone === "string" && body.phone.trim().length > 0
				? body.phone.trim()
				: null;

		if (!token || !email || !fullName || !password) {
			return NextResponse.json(
				{ success: false, error: "Missing required fields" },
				{ status: 400 },
			);
		}

		if (!isValidEmail(email)) {
			return NextResponse.json(
				{ success: false, error: "Please enter a valid email address" },
				{ status: 400 },
			);
		}

		if (password.length < 8) {
			return NextResponse.json(
				{ success: false, error: "Password must be at least 8 characters" },
				{ status: 400 },
			);
		}

		const admin = getSupabaseAdmin();
		const invite = await getTenderShareInviteContext(token, admin);

		const { data: authData, error: authError } =
			await admin.auth.admin.createUser({
				email,
				password,
				email_confirm: true,
				user_metadata: {
					full_name: fullName,
					role: "subcontractor",
				},
			});

		if (authError) {
			return NextResponse.json(
				{
					success: false,
					error:
						authError.message ||
						"This email may already be registered. Please log in instead.",
				},
				{ status: 400 },
			);
		}

		const { data: profile, error: profileError } = await admin
			.from("profiles")
			.insert({
				user_id: authData.user.id,
				email,
				full_name: fullName,
				phone,
				role: "subcontractor",
				application_status: "approved",
			})
			.select("id")
			.single();

		if (profileError || !profile) {
			console.error(
				"Error creating profile for tender share invite:",
				profileError,
			);
			await admin.auth.admin.deleteUser(authData.user.id);
			return NextResponse.json(
				{ success: false, error: "Failed to create profile" },
				{ status: 500 },
			);
		}

		await createTenderShareClaim(admin, invite.inviteId, profile.id);

		try {
			await sendTransactionalEmail({
				type: "welcome",
				to: email,
				name: fullName,
			});
		} catch (emailError) {
			console.error("Tender invite welcome email failed:", emailError);
		}

		return NextResponse.json({
			success: true,
			email,
			tenderId: invite.tenderId,
		});
	} catch (error) {
		if (error instanceof TenderShareInviteError) {
			return NextResponse.json(
				{ success: false, error: error.message },
				{ status: error.status },
			);
		}

		console.error("POST /api/tender-invite/claim error:", error);
		return NextResponse.json(
			{ success: false, error: "Failed to claim invite" },
			{ status: 500 },
		);
	}
}
