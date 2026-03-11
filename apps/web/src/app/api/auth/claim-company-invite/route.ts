import { type NextRequest, NextResponse } from "next/server";
import { sendTransactionalEmail } from "@/lib/email-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

interface ClaimInviteRequest {
	claimToken: string;
	fullName: string;
	password: string;
	phone?: string;
}

export async function POST(req: NextRequest) {
	try {
		const body = (await req.json().catch(() => ({}))) as ClaimInviteRequest;
		const { claimToken, fullName, password, phone } = body;

		if (!claimToken || !fullName || !password) {
			return NextResponse.json(
				{ success: false, error: "Missing required fields" },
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

		const { data: validation, error: validationError } = await admin.rpc(
			"claim_builder_company_invite",
			{
				p_claim_token: claimToken,
				p_full_name: fullName,
				p_password: password,
			},
		);

		if (validationError) {
			console.error("Claim invite validation error:", validationError);
			return NextResponse.json(
				{ success: false, error: validationError.message },
				{ status: 400 },
			);
		}

		if (!validation?.success) {
			return NextResponse.json(
				{
					success: false,
					error: (validation as { error?: string })?.error || "Invalid invite",
				},
				{ status: 400 },
			);
		}

		const { invited_email, invite_id, company_id, role } = validation as {
			invited_email: string;
			invite_id: string;
			company_id: string;
			role: string;
		};

		const { data: authData, error: authError } =
			await admin.auth.admin.createUser({
				email: invited_email,
				password,
				email_confirm: true,
				user_metadata: {
					full_name: fullName,
					role: "builder",
					company_role: role,
				},
			});

		if (authError) {
			console.error("Auth user creation error:", authError);
			return NextResponse.json(
				{ success: false, error: authError.message },
				{ status: 400 },
			);
		}

		const { data: profileData, error: profileError } = await admin
			.from("profiles")
			.insert({
				user_id: authData.user.id,
				email: invited_email,
				full_name: fullName,
				phone: phone || null,
				role: "builder",
				application_status: "approved",
			})
			.select("id")
			.single();

		if (profileError) {
			console.error("Profile creation error:", profileError);
			await admin.auth.admin.deleteUser(authData.user.id);
			return NextResponse.json(
				{ success: false, error: "Failed to create profile" },
				{ status: 500 },
			);
		}

		const { error: claimError } = await admin.rpc(
			"complete_builder_company_invite_claim",
			{ p_invite_id: invite_id, p_profile_id: profileData.id },
		);

		if (claimError) {
			console.error("Claim completion error:", claimError);
			// User and profile created; do not rollback
		}

		try {
			const welcomeResult = await sendTransactionalEmail({
				type: "welcome",
				to: invited_email,
				name: fullName,
			});
			if (!welcomeResult.success) {
				console.error(
					"Claim invite welcome email failed:",
					welcomeResult.error,
				);
			}
		} catch (emailErr) {
			console.error("Claim invite welcome email error:", emailErr);
		}

		return NextResponse.json({
			success: true,
			email: invited_email,
			companyId: company_id,
		});
	} catch (error: unknown) {
		console.error("Claim company invite error:", error);
		return NextResponse.json(
			{
				success: false,
				error: error instanceof Error ? error.message : "Unexpected error",
			},
			{ status: 500 },
		);
	}
}
