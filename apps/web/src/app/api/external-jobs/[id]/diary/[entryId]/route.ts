/**
 * PATCH /api/external-jobs/[id]/diary/[entryId] – Update a diary entry.
 * DELETE /api/external-jobs/[id]/diary/[entryId] – Delete a diary entry.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { getExternalJobAndAssertOwnership } from "../../../lib/get-job";

const PATCH_KEYS = [
	"entry_date",
	"notes",
	"weather_conditions",
	"photos",
] as const;

export async function PATCH(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string; entryId: string }> },
) {
	try {
		const { id, entryId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		await getExternalJobAndAssertOwnership(admin, id, profile.id);

		const body = await req.json().catch(() => ({}));
		const update: Record<string, unknown> = {};
		for (const key of PATCH_KEYS) {
			const v = body[key];
			if (v === undefined) continue;
			if (key === "photos" && Array.isArray(v)) {
				update[key] = v;
			} else if (key === "notes" || key === "weather_conditions") {
				update[key] = v == null || v === "" ? null : String(v);
			} else if (key === "entry_date" && typeof v === "string") {
				update[key] = v;
			}
		}
		if (Object.keys(update).length === 0) {
			return NextResponse.json(
				{ error: "No fields to update" },
				{ status: 400 },
			);
		}

		const { data: entry, error } = await admin
			.from("external_job_diary_entries")
			.update(update)
			.eq("id", entryId)
			.eq("external_job_id", id)
			.eq("subcontractor_id", profile.id)
			.select()
			.single();

		if (error) {
			console.error(
				"PATCH /api/external-jobs/[id]/diary/[entryId] error:",
				error,
			);
			return NextResponse.json(
				{ error: "Failed to update diary entry" },
				{ status: 500 },
			);
		}
		if (!entry) {
			return NextResponse.json(
				{ error: "Diary entry not found" },
				{ status: 404 },
			);
		}
		return NextResponse.json({ entry });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("PATCH /api/external-jobs/[id]/diary/[entryId] error:", e);
		return NextResponse.json(
			{ error: "Failed to update diary entry" },
			{ status: 500 },
		);
	}
}

export async function DELETE(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string; entryId: string }> },
) {
	try {
		const { id, entryId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		await getExternalJobAndAssertOwnership(admin, id, profile.id);

		const { error } = await admin
			.from("external_job_diary_entries")
			.delete()
			.eq("id", entryId)
			.eq("external_job_id", id)
			.eq("subcontractor_id", profile.id);

		if (error) {
			console.error(
				"DELETE /api/external-jobs/[id]/diary/[entryId] error:",
				error,
			);
			return NextResponse.json(
				{ error: "Failed to delete diary entry" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ success: true });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("DELETE /api/external-jobs/[id]/diary/[entryId] error:", e);
		return NextResponse.json(
			{ error: "Failed to delete diary entry" },
			{ status: 500 },
		);
	}
}
