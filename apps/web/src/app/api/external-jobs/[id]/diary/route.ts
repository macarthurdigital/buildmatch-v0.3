/**
 * GET /api/external-jobs/[id]/diary – List diary entries for the job.
 * POST /api/external-jobs/[id]/diary – Create a diary entry.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { getExternalJobAndAssertOwnership } from "../../lib/get-job";

export async function GET(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { id } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			allowedRoles: ["builder", "subcontractor"],
		});

		await getExternalJobAndAssertOwnership(admin, id, profile.id);

		const { data, error } = await admin
			.from("external_job_diary_entries")
			.select("*")
			.eq("external_job_id", id)
			.order("entry_date", { ascending: false });

		if (error) {
			console.error("GET /api/external-jobs/[id]/diary error:", error);
			return NextResponse.json(
				{ error: "Failed to load diary entries" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ entries: data ?? [] });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("GET /api/external-jobs/[id]/diary error:", e);
		return NextResponse.json(
			{ error: "Failed to load diary" },
			{ status: 500 },
		);
	}
}

const POST_BODY_KEYS = [
	"entry_date",
	"notes",
	"weather_conditions",
	"photos",
] as const;

export async function POST(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string }> },
) {
	try {
		const { id } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		await getExternalJobAndAssertOwnership(admin, id, profile.id);

		const body = await req.json().catch(() => ({}));
		const entry_date = body.entry_date;
		if (!entry_date || typeof entry_date !== "string") {
			return NextResponse.json(
				{ error: "entry_date is required (YYYY-MM-DD)" },
				{ status: 400 },
			);
		}

		const insert: Record<string, unknown> = {
			external_job_id: id,
			subcontractor_id: profile.id,
			entry_date,
		};
		for (const key of POST_BODY_KEYS) {
			if (key === "entry_date") continue;
			const v = body[key];
			if (v !== undefined) {
				if (key === "photos" && Array.isArray(v)) {
					insert[key] = v;
				} else if (key === "notes" || key === "weather_conditions") {
					insert[key] = v == null || v === "" ? null : String(v);
				}
			}
		}

		const { data: entry, error } = await admin
			.from("external_job_diary_entries")
			.insert(insert)
			.select()
			.single();

		if (error) {
			console.error("POST /api/external-jobs/[id]/diary error:", error);
			return NextResponse.json(
				{ error: "Failed to create diary entry" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ entry });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("POST /api/external-jobs/[id]/diary error:", e);
		return NextResponse.json(
			{ error: "Failed to create diary entry" },
			{ status: 500 },
		);
	}
}
