/**
 * Server-only: on payment_intent.succeeded, ensure a receipt PDF exists in the job depot
 * for both builder and subcontractor. Idempotent: skips if already recorded.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { generateStripeReceiptPdf } from "./generate-stripe-receipt-pdf";
import { ensureDepotFileForJob } from "./depot";

const BUCKET = "job-depot-files";
const FOLDER_NAME = "Invoices & Payments";

/**
 * Loads payment intent and job data, generates receipt PDF, uploads to storage,
 * records in job_stripe_invoice_files, and adds file to depot for builder and subcontractor.
 * No-op if a row already exists for this (job_id, payment_intent_id).
 */
export async function ensureStripeInvoiceInDepot(
	admin: SupabaseClient,
	stripePaymentIntentId: string
): Promise<void> {
	const { data: piRow, error: piError } = await admin
		.from("payment_intents")
		.select("id, job_id, milestone_id, amount, application_fee_amount, created_at")
		.eq("stripe_payment_intent_id", stripePaymentIntentId)
		.maybeSingle();

	if (piError || !piRow) {
		console.warn("[ensureStripeInvoiceInDepot] Payment intent not found:", stripePaymentIntentId);
		return;
	}

	const { data: existing } = await admin
		.from("job_stripe_invoice_files")
		.select("id")
		.eq("job_id", piRow.job_id)
		.eq("payment_intent_id", piRow.id)
		.maybeSingle();

	if (existing) return;

	const { data: job, error: jobError } = await admin
		.from("jobs")
		.select("builder_id")
		.eq("id", piRow.job_id)
		.single();

	if (jobError || !job?.builder_id) {
		console.warn("[ensureStripeInvoiceInDepot] Job not found:", piRow.job_id);
		return;
	}

	let description: string;
	if (piRow.milestone_id) {
		const { data: milestone } = await admin
			.from("job_milestones")
			.select("title")
			.eq("id", piRow.milestone_id)
			.maybeSingle();
		description = milestone?.title ? `Milestone: ${milestone.title}` : "Milestone payment";
	} else {
		description = "Timesheet payment";
	}

	const pdfBytes = await generateStripeReceiptPdf({
		amount: Number(piRow.amount),
		paidAt: piRow.created_at,
		description,
		stripePaymentIntentId,
		applicationFeeAmountCents: Number(piRow.application_fee_amount ?? 0),
	});

	const path = `stripe-invoices/${piRow.job_id}/${stripePaymentIntentId}.pdf`;
	const { error: uploadError } = await admin.storage.from(BUCKET).upload(path, pdfBytes, {
		contentType: "application/pdf",
		upsert: true,
	});

	if (uploadError) {
		throw new Error(`Failed to upload Stripe receipt PDF: ${uploadError.message}`);
	}

	const { data: urlData } = admin.storage.from(BUCKET).getPublicUrl(path);
	const fileUrl = urlData.publicUrl;
	const fileName = `Payment-Receipt-${stripePaymentIntentId}.pdf`;

	await admin.from("job_stripe_invoice_files").insert({
		job_id: piRow.job_id,
		payment_intent_id: piRow.id,
		file_url: fileUrl,
		file_name: fileName,
	});

	const { data: bid } = await admin
		.from("bids")
		.select("subcontractor_id")
		.eq("job_id", piRow.job_id)
		.eq("status", "accepted")
		.limit(1)
		.maybeSingle();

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
