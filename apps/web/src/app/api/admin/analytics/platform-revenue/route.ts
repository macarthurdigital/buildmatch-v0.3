/**
 * GET /api/admin/analytics/platform-revenue
 * Returns total platform fee from succeeded payments. Admin only.
 * Uses service role to query platform_fee_report (RLS would otherwise restrict rows).
 */

import { type NextRequest, NextResponse } from "next/server";
import { platformFeeCentsToDollars } from "@/lib/platform-fees";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export async function GET(req: NextRequest) {
	try {
		const { profile, admin: _admin } = await getAuthenticatedUser(req);
		const role = (profile as { role?: string }).role;
		if (role !== "admin") {
			return NextResponse.json(
				{ error: "Only platform admins can view platform revenue" },
				{ status: 403 },
			);
		}

		const admin = getSupabaseAdmin();
		const { data: rows, error } = await admin
			.from("platform_fee_report")
			.select("application_fee_amount");

		if (error) {
			console.error("[platform-revenue] Query error:", error);
			return NextResponse.json(
				{ error: "Failed to load platform revenue" },
				{ status: 500 },
			);
		}

		const totalPlatformFeeCents = (rows ?? []).reduce(
			(sum, r) => sum + Number(r?.application_fee_amount ?? 0),
			0,
		);
		const totalPlatformFeeDollars = platformFeeCentsToDollars(
			totalPlatformFeeCents,
		);

		return NextResponse.json({
			totalPlatformFeeCents: Math.round(totalPlatformFeeCents),
			totalPlatformFeeDollars,
		});
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("[platform-revenue]", e);
		return NextResponse.json(
			{ error: "Failed to load platform revenue" },
			{ status: 500 },
		);
	}
}
