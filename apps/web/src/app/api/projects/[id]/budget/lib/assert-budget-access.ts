/**
 * Helper for project budget API routes: load project and enforce budget access.
 * Allowed: project builder (owner) or site manager with manage_budgeting on this project.
 * Returns the project row or throws NextResponse (404/403).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import NextResponse from "next/server";

export interface BuilderProjectRow {
	id: string;
	builder_id: string;
	[key: string]: unknown;
}

export async function getProjectAndAssertBudgetAccess(
	admin: SupabaseClient,
	projectId: string,
	profile: { id: string; role: string },
): Promise<BuilderProjectRow> {
	const { data: project, error } = await admin
		.from("builder_projects")
		.select("id, builder_id")
		.eq("id", projectId)
		.maybeSingle();

	if (error) {
		console.error("Error fetching project:", error);
		throw NextResponse.json(
			{ error: "Failed to load project" },
			{ status: 500 },
		);
	}
	if (!project) {
		throw NextResponse.json({ error: "Project not found" }, { status: 404 });
	}
	const row = project as BuilderProjectRow;
	if (row.builder_id === profile.id) {
		return row;
	}
	// Site manager with manage_budgeting on this project
	const { data: memberships } = await admin
		.from("builder_company_memberships")
		.select("id, permissions")
		.eq("profile_id", profile.id)
		.eq("role", "site_manager")
		.eq("status", "active");
	if (!memberships?.length) {
		throw NextResponse.json(
			{ error: "You do not have access to this project budget" },
			{ status: 403 },
		);
	}
	const withBudgeting = memberships.filter(
		(m) =>
			(m.permissions as Record<string, unknown>)?.manage_budgeting === true,
	);
	if (!withBudgeting.length) {
		throw NextResponse.json(
			{ error: "You do not have permission to manage this project budget" },
			{ status: 403 },
		);
	}
	const membershipIds = withBudgeting.map((m) => m.id);
	const { data: assignment } = await admin
		.from("builder_company_project_assignments")
		.select("id")
		.eq("project_id", projectId)
		.in("membership_id", membershipIds)
		.limit(1)
		.maybeSingle();
	if (!assignment) {
		throw NextResponse.json(
			{ error: "You are not assigned to this project" },
			{ status: 403 },
		);
	}
	return row;
}
