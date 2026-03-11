/**
 * Server-only: after a refund is executed, ensure a refund receipt PDF exists in the job depot
 * for both builder and subcontractor. Idempotent: skips if already recorded.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
	ContractPdfBuilder,
	ContractPdfSubcontractor,
} from "@/lib/contract-pdf-types";
import { ensureDepotFileForJob } from "./depot";
import { generateRefundReceiptPdf } from "./generate-refund-receipt-pdf";

const BUCKET = "job-depot-files";
const FOLDER_NAME = "Invoices & Payments";

/**
 * Loads refund by stripe_refund_id, gets job and profiles, generates refund receipt PDF,
 * uploads to storage, records in job_stripe_refund_files, and adds file to depot.
 * No-op if a row already exists for this (job_id, refund_id).
 */
export async function ensureStripeRefundInDepot(
	admin: SupabaseClient,
	stripeRefundId: string,
): Promise<void> {
	const { data: refundRow, error: refundError } = await admin
		.from("refunds")
		.select("id, payment_intent_id, amount, reason, created_at")
		.eq("stripe_refund_id", stripeRefundId)
		.maybeSingle();

	if (refundError || !refundRow) {
		console.warn(
			"[ensureStripeRefundInDepot] Refund not found:",
			stripeRefundId,
		);
		return;
	}

	const { data: piRow, error: piError } = await admin
		.from("payment_intents")
		.select("id, job_id, milestone_id")
		.eq("id", refundRow.payment_intent_id)
		.maybeSingle();

	if (piError || !piRow) {
		console.warn(
			"[ensureStripeRefundInDepot] Payment intent not found for refund:",
			refundRow.payment_intent_id,
		);
		return;
	}

	const { data: existing } = await admin
		.from("job_stripe_refund_files")
		.select("id")
		.eq("job_id", piRow.job_id)
		.eq("refund_id", refundRow.id)
		.maybeSingle();

	if (existing) return;

	const { data: job, error: jobError } = await admin
		.from("jobs")
		.select("builder_id")
		.eq("id", piRow.job_id)
		.single();

	if (jobError || !job?.builder_id) {
		console.warn("[ensureStripeRefundInDepot] Job not found:", piRow.job_id);
		return;
	}

	const { data: bid } = await admin
		.from("bids")
		.select("subcontractor_id")
		.eq("job_id", piRow.job_id)
		.eq("status", "accepted")
		.limit(1)
		.maybeSingle();

	const { data: builder } = await admin
		.from("profiles")
		.select(
			"id, full_name, company_name, email, phone, abn, builder_license_number",
		)
		.eq("id", job.builder_id)
		.single();

	const { data: subcontractor } = bid
		? await admin
				.from("profiles")
				.select("id, full_name, company_name, email, phone, abn")
				.eq("id", bid.subcontractor_id)
				.single()
		: { data: null };

	let description: string;
	if (piRow.milestone_id) {
		const { data: milestone } = await admin
			.from("job_milestones")
			.select("title")
			.eq("id", piRow.milestone_id)
			.maybeSingle();
		description = milestone?.title
			? `Refund: Milestone: ${milestone.title}`
			: "Refund: Milestone payment";
	} else {
		description = "Refund: Timesheet payment";
	}

	const dateStr = new Date(refundRow.created_at).toISOString().slice(0, 10);
	const refundReference = `REF-${piRow.job_id.substring(0, 8).toUpperCase()}-${dateStr}`;

	const pdfBytes = await generateRefundReceiptPdf({
		amountDollars: Number(refundRow.amount),
		refundedAt: refundRow.created_at,
		description,
		reason: refundRow.reason ?? undefined,
		builder: (builder as ContractPdfBuilder | null) ?? null,
		subcontractor: (subcontractor as ContractPdfSubcontractor | null) ?? null,
		jobId: piRow.job_id,
		refundReference,
	});

	const path = `stripe-refunds/${piRow.job_id}/${refundRow.id}.pdf`;
	const { error: uploadError } = await admin.storage
		.from(BUCKET)
		.upload(path, pdfBytes, {
			contentType: "application/pdf",
			upsert: true,
		});

	if (uploadError) {
		throw new Error(
			`Failed to upload refund receipt PDF: ${uploadError.message}`,
		);
	}

	const { data: urlData } = admin.storage.from(BUCKET).getPublicUrl(path);
	const fileUrl = urlData.publicUrl;
	const fileName = `Refund-${refundReference}.pdf`;

	await admin.from("job_stripe_refund_files").insert({
		job_id: piRow.job_id,
		refund_id: refundRow.id,
		file_url: fileUrl,
		file_name: fileName,
	});

	await ensureDepotFileForJob(admin, {
		jobId: piRow.job_id,
		folderName: FOLDER_NAME,
		fileUrl,
		fileName,
		uploadedByProfileId: job.builder_id,
		ownerTypes: ["builder", "subcontractor"],
		subFolderCreatedBy: bid?.subcontractor_id ?? undefined,
	});
}
