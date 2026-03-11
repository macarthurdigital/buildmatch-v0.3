/**
 * GET /api/external-jobs – List external jobs for the authenticated user (builder or subcontractor).
 * POST /api/external-jobs – Create an external job (subcontractor only).
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";

export async function GET(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			allowedRoles: ["builder", "subcontractor"],
		});

		const { data: jobs, error } = await admin
			.from("external_jobs")
			.select("*")
			.eq("subcontractor_id", profile.id)
			.order("created_at", { ascending: false });

		if (error) {
			console.error("Error listing external jobs:", error);
			return NextResponse.json(
				{ error: "Failed to list external jobs" },
				{ status: 500 },
			);
		}

		return NextResponse.json({ jobs: jobs ?? [] });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("GET /api/external-jobs error:", e);
		return NextResponse.json(
			{ error: "Failed to list external jobs" },
			{ status: 500 },
		);
	}
}

const POST_BODY_KEYS = [
	"title",
	"client_name",
	"client_company",
	"client_email",
	"client_phone",
	"client_address",
	"trade_type",
	"location",
	"hourly_rate",
	"contract_value",
	"pricing_type",
	"start_date",
	"status",
	"notes",
] as const;

export async function POST(req: NextRequest) {
	try {
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		const body = await req.json().catch(() => ({}));
		const title = body?.title;
		if (!title || typeof title !== "string" || title.trim().length === 0) {
			return NextResponse.json({ error: "title is required" }, { status: 400 });
		}

		const insert: Record<string, unknown> = {
			subcontractor_id: profile.id,
			title: title.trim(),
			pricing_type: body.pricing_type ?? "lump_sum",
			status: body.status ?? "active",
		};

		for (const key of POST_BODY_KEYS) {
			if (
				key === "title" ||
				key === "subcontractor_id" ||
				key === "pricing_type" ||
				key === "status"
			)
				continue;
			const v = body[key];
			if (v === undefined || v === null) continue;
			if (
				key === "client_name" ||
				key === "client_company" ||
				key === "client_email" ||
				key === "client_phone" ||
				key === "client_address" ||
				key === "location" ||
				key === "notes"
			) {
				insert[key] = typeof v === "string" ? v : String(v);
			} else if (key === "trade_type") {
				insert[key] = typeof v === "string" ? v : null;
			} else if (key === "hourly_rate" || key === "contract_value") {
				insert[key] = typeof v === "number" && Number.isFinite(v) ? v : null;
			} else if (key === "start_date") {
				insert[key] = typeof v === "string" && v.length > 0 ? v : null;
			} else if (key === "status") {
				insert[key] = typeof v === "string" ? v : "active";
			}
		}

		const { data: job, error } = await admin
			.from("external_jobs")
			.insert(insert as Record<string, unknown>)
			.select()
			.single();

		if (error) {
			console.error("Error creating external job:", error);
			return NextResponse.json(
				{ error: "Failed to create external job" },
				{ status: 500 },
			);
		}

		return NextResponse.json({ job });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("POST /api/external-jobs error:", e);
		return NextResponse.json(
			{ error: "Failed to create external job" },
			{ status: 500 },
		);
	}
}
