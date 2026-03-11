/**
 * Shared helpers for sub-company API routes.
 * All authorization is done in Next.js; these query the DB via admin client.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export async function isSubCompanyAdmin(
	admin: SupabaseClient,
	companyId: string,
	profileId: string,
): Promise<boolean> {
	const { data, error } = await admin
		.from("sub_company_memberships")
		.select("id")
		.eq("company_id", companyId)
		.eq("profile_id", profileId)
		.eq("status", "active")
		.eq("role", "admin")
		.limit(1)
		.maybeSingle();
	if (error) return false;
	return !!data;
}

export async function getMySubCompany(
	admin: SupabaseClient,
	profileId: string,
): Promise<{ companyId: string; membershipId: string } | null> {
	const { data, error } = await admin
		.from("sub_company_memberships")
		.select("company_id, id")
		.eq("profile_id", profileId)
		.in("status", ["pending", "active"])
		.order("role", { ascending: true }) // admin first if we had enum order
		.order("created_at", { ascending: true })
		.limit(1)
		.maybeSingle();
	if (error || !data) return null;
	// Prefer admin: re-query if we got a non-admin and there might be an admin
	const row = data as { company_id: string; id: string };
	const { data: adminRow } = await admin
		.from("sub_company_memberships")
		.select("company_id, id")
		.eq("profile_id", profileId)
		.eq("status", "active")
		.eq("role", "admin")
		.limit(1)
		.maybeSingle();
	const out = (adminRow as { company_id: string; id: string } | null) ?? row;
	return { companyId: out.company_id, membershipId: out.id };
}

export async function assertSubCompanyAdmin(
	admin: SupabaseClient,
	companyId: string,
	profileId: string,
): Promise<void> {
	const ok = await isSubCompanyAdmin(admin, companyId, profileId);
	if (!ok) {
		throw NextResponse.json({ error: "Forbidden" }, { status: 403 });
	}
}
