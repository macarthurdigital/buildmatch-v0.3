/**
 * DELETE /api/external-jobs/[id]/documents/[docId] – Delete document record.
 * Does not delete the file from storage; client or separate flow can do that.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { getExternalJobAndAssertOwnership } from "../../../lib/get-job";

export async function DELETE(
	req: NextRequest,
	{ params }: { params: Promise<{ id: string; docId: string }> },
) {
	try {
		const { id, docId } = await params;
		const { profile, admin } = await getAuthenticatedUser(req, {
			requiredRole: "subcontractor",
		});

		await getExternalJobAndAssertOwnership(admin, id, profile.id);

		const { data: existingDoc, error: existingDocError } = await admin
			.from("external_job_documents")
			.select("id, category, external_time_log_id, url")
			.eq("id", docId)
			.eq("external_job_id", id)
			.eq("subcontractor_id", profile.id)
			.maybeSingle();

		if (existingDocError) {
			console.error(
				"Error loading external job document before delete:",
				existingDocError,
			);
			return NextResponse.json(
				{ error: "Failed to load document" },
				{ status: 500 },
			);
		}
		if (!existingDoc) {
			return NextResponse.json(
				{ error: "Document not found" },
				{ status: 404 },
			);
		}

		const { error } = await admin
			.from("external_job_documents")
			.delete()
			.eq("id", docId)
			.eq("external_job_id", id)
			.eq("subcontractor_id", profile.id);

		if (error) {
			console.error("Error deleting external job document:", error);
			return NextResponse.json(
				{ error: "Failed to delete document" },
				{ status: 500 },
			);
		}

		if (
			existingDoc.category === "receipt" &&
			existingDoc.external_time_log_id &&
			existingDoc.url
		) {
			const { data: linkedTimeLog, error: linkedTimeLogError } = await admin
				.from("external_time_logs")
				.select("attachment_urls")
				.eq("id", existingDoc.external_time_log_id)
				.eq("external_job_id", id)
				.eq("subcontractor_id", profile.id)
				.maybeSingle();

			if (linkedTimeLogError) {
				console.error(
					"Error loading linked external time log after document delete:",
					linkedTimeLogError,
				);
			} else if (linkedTimeLog) {
				const attachmentUrls = Array.isArray(linkedTimeLog.attachment_urls)
					? linkedTimeLog.attachment_urls
					: [];
				const nextAttachmentUrls = attachmentUrls.filter(
					(url) => url !== existingDoc.url,
				);
				if (nextAttachmentUrls.length !== attachmentUrls.length) {
					const { error: updateTimeLogError } = await admin
						.from("external_time_logs")
						.update({ attachment_urls: nextAttachmentUrls })
						.eq("id", existingDoc.external_time_log_id)
						.eq("external_job_id", id)
						.eq("subcontractor_id", profile.id);
					if (updateTimeLogError) {
						console.error(
							"Error removing receipt URL from external time log after document delete:",
							updateTimeLogError,
						);
					}
				}
			}
		}

		return NextResponse.json({ success: true });
	} catch (e) {
		if (e instanceof NextResponse) return e;
		console.error("DELETE /api/external-jobs/[id]/documents/[docId] error:", e);
		return NextResponse.json(
			{ error: "Failed to delete document" },
			{ status: 500 },
		);
	}
}
