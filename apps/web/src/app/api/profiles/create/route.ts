import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
	throw new Error(
		"Missing required environment variables: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY",
	);
}

export async function POST(req: NextRequest) {
	try {
		// Parse request body
		const body = await req.json();
		const {
			userId,
			role,
			email,
			fullName,
			phone,
			companyName,
			abn,
			builderLicenseNumber,
			applicationStatus = "pending",
			referredBy,
			trades,
			yearsExperience,
		} = body;

		// Validate required fields
		if (!userId || !role || !email || !fullName) {
			return NextResponse.json(
				{ error: "Missing required fields: userId, role, email, fullName" },
				{ status: 400 },
			);
		}

		// Validate role
		if (!["builder", "subcontractor", "admin"].includes(role)) {
			return NextResponse.json(
				{ error: "Invalid role. Must be builder, subcontractor, or admin" },
				{ status: 400 },
			);
		}

		// Create admin client with service role key (bypasses RLS)
		const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
			auth: {
				persistSession: false,
				autoRefreshToken: false,
			},
			global: {
				headers: {
					apikey: SUPABASE_SERVICE_ROLE_KEY,
				},
			},
		});

		// Insert profile (matching original working code pattern exactly)
		const { data: profile, error: profileError } = await admin
			.from("profiles")
			.insert({
				user_id: userId,
				role: role,
				full_name: fullName,
				email: email,
				phone: phone || null,
				company_name: companyName || null,
				abn: abn || null,
				builder_license_number: builderLicenseNumber || null,
				referred_by: referredBy || null,
				application_status: applicationStatus,
			})
			.select("id")
			.single();

		if (profileError) {
			console.error("Profile creation error:", profileError);
			return NextResponse.json(
				{ error: "Failed to create profile", details: profileError.message },
				{ status: 500 },
			);
		}

		// Insert user role
		const { error: roleError } = await admin.from("user_roles").insert({
			user_id: userId,
			role: role === "admin" ? "admin" : "user", // Map to app_role enum
		});

		if (roleError) {
			console.error("Role creation error:", roleError);
			// Don't fail - profile is created, role can be fixed later
			console.warn("Profile created but role assignment failed:", roleError);
		}

		// Handle referral if provided
		if (referredBy && referredBy.trim() !== "") {
			const { error: referralError } = await admin.from("referrals").insert({
				referrer_code: referredBy,
				referred_user_id: userId,
				status: "pending",
			});

			// Don't fail the whole request if referral fails
			if (referralError) {
				console.warn("Referral creation failed:", referralError);
			}
		}

		// Create subcontractor_profiles if role is subcontractor
		if (role === "subcontractor" && trades && Array.isArray(trades)) {
			const { error: subProfileError } = await admin
				.from("subcontractor_profiles")
				.insert({
					profile_id: profile.id, // Use profile_id, not user_id
					trades: trades,
					years_experience:
						yearsExperience !== undefined
							? Number.parseInt(String(yearsExperience))
							: null,
				});

			if (subProfileError) {
				console.error("Subcontractor profile creation error:", subProfileError);
				// Don't fail the whole request - profile is already created
				console.warn(
					"Profile created, but subcontractor_profiles insert failed. Profile ID:",
					profile.id,
				);
			}
		}

		console.log(
			`Profile created successfully. User ID: ${userId}, Profile ID: ${profile.id}, Role: ${role}`,
		);

		return NextResponse.json({
			success: true,
			profileId: profile.id,
		});
	} catch (error: any) {
		console.error("Unexpected error in profile creation:", error);
		return NextResponse.json(
			{ error: "Unexpected error", details: error?.message || String(error) },
			{ status: 500 },
		);
	}
}
