/**
 * GET /api/external-jobs/[id]/documents – List documents for the job.
 * POST /api/external-jobs/[id]/documents – Create document record (client uploads file to storage separately).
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

		const { data: docs, error } = await admin
			.from("external_job_documents")
			.select("*")
			.eq("external_job_id", id)
			.order("created_at", { ascending: false });

		if (error) {
			console.error("Error listing external job documents:", error);
			return NextResponse.json(
				{ error: "Failed to list documents" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ documents: docs ?? [] });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("GET /api/external-jobs/[id]/documents error:", e);
		return NextResponse.json(
			{ error: "Failed to list documents" },
			{ status: 500 },
		);
	}
}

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
		const name = body?.name;
		const url = body?.url;
		const externalTimeLogId = body?.external_time_log_id;
		if (!name || typeof name !== "string" || name.trim().length === 0) {
			return NextResponse.json({ error: "name is required" }, { status: 400 });
		}
		if (!url || typeof url !== "string" || url.trim().length === 0) {
			return NextResponse.json({ error: "url is required" }, { status: 400 });
		}
		if (externalTimeLogId != null && typeof externalTimeLogId !== "string") {
			return NextResponse.json(
				{ error: "external_time_log_id must be a string when provided" },
				{ status: 400 },
			);
		}
		if (
			typeof externalTimeLogId === "string" &&
			externalTimeLogId.trim().length > 0
		) {
			const { data: linkedLog, error: linkedLogError } = await admin
				.from("external_time_logs")
				.select("id")
				.eq("id", externalTimeLogId)
				.eq("external_job_id", id)
				.eq("subcontractor_id", profile.id)
				.maybeSingle();
			if (linkedLogError) {
				console.error(
					"Error validating external time log link:",
					linkedLogError,
				);
				return NextResponse.json(
					{ error: "Failed to validate linked time log" },
					{ status: 500 },
				);
			}
			if (!linkedLog) {
				return NextResponse.json(
					{ error: "Linked time log not found" },
					{ status: 400 },
				);
			}
		}

		const insert = {
			external_job_id: id,
			external_time_log_id:
				typeof externalTimeLogId === "string" &&
				externalTimeLogId.trim().length > 0
					? externalTimeLogId.trim()
					: null,
			subcontractor_id: profile.id,
			name: name.trim(),
			url: url.trim(),
			file_size:
				typeof body.file_size === "number" && body.file_size >= 0
					? body.file_size
					: null,
			file_type: typeof body.file_type === "string" ? body.file_type : null,
			category: typeof body.category === "string" ? body.category : null,
		};

		const { data: doc, error } = await admin
			.from("external_job_documents")
			.insert(insert)
			.select()
			.single();

		if (error) {
			console.error("Error creating external job document:", error);
			return NextResponse.json(
				{ error: "Failed to create document" },
				{ status: 500 },
			);
		}
		return NextResponse.json({ document: doc });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("POST /api/external-jobs/[id]/documents error:", e);
		return NextResponse.json(
			{ error: "Failed to create document" },
			{ status: 500 },
		);
	}
}
