/**
 * Server-only: on payment_intent.succeeded, ensure an invoice PDF exists in the job depot
 * for both builder and subcontractor. The PDF includes builder and subcontractor business
 * name and ABN (contract-style). Idempotent: skips if already recorded.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
	ContractPdfBuilder,
	ContractPdfSubcontractor,
} from "@/lib/contract-pdf-types";
import type { PlatformFeeCents } from "@/lib/platform-fees";
import { stripe } from "@/lib/stripe/server";
import { ensureDepotFileForJob } from "./depot";
import {
	generatePaymentInvoicePdf,
	type InvoiceLineItem,
} from "./generate-payment-invoice-pdf";

const BUCKET = "job-depot-files";
const FOLDER_NAME = "Invoices & Payments";

/**
 * Loads payment intent, job, builder and subcontractor profiles, generates invoice PDF
 * (with business name and ABN), uploads to storage, records in job_stripe_invoice_files,
 * and adds file to depot for builder and subcontractor.
 * No-op if a row already exists for this (job_id, payment_intent_id).
 */
export async function ensureStripeInvoiceInDepot(
	admin: SupabaseClient,
	stripePaymentIntentId: string,
): Promise<void> {
	const { data: piRow, error: piError } = await admin
		.from("payment_intents")
		.select(
			"id, job_id, milestone_id, amount, application_fee_amount, created_at",
		)
		.eq("stripe_payment_intent_id", stripePaymentIntentId)
		.maybeSingle();

	if (piError || !piRow) {
		console.warn(
			"[ensureStripeInvoiceInDepot] Payment intent not found:",
			stripePaymentIntentId,
		);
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

	const { data: bid } = await admin
		.from("bids")
		.select("id, subcontractor_id, pricing_type")
		.eq("job_id", piRow.job_id)
		.eq("status", "accepted")
		.limit(1)
		.maybeSingle();

	const { data: builder } = await admin
		.from("profiles")
		.select(
			"id, full_name, company_name, email, phone, abn, builder_license_number, company_address",
		)
		.eq("id", job.builder_id)
		.single();

	const { data: subcontractorProfile } = bid
		? await admin
				.from("profiles")
				.select("id, full_name, company_name, email, phone, abn")
				.eq("id", bid.subcontractor_id)
				.single()
		: { data: null };

	const { data: subProfile } = bid
		? await admin
				.from("subcontractor_profiles")
				.select("business_address")
				.eq("profile_id", bid.subcontractor_id)
				.maybeSingle()
		: { data: null };

	const subcontractor: ContractPdfSubcontractor | null =
		subcontractorProfile && bid
			? {
					...subcontractorProfile,
					address: subProfile?.business_address ?? null,
				}
			: null;

	let description: string;
	if (piRow.milestone_id) {
		const { data: milestone } = await admin
			.from("job_milestones")
			.select("title")
			.eq("id", piRow.milestone_id)
			.maybeSingle();
		description = milestone?.title
			? `Milestone: ${milestone.title}`
			: "Milestone payment";
	} else {
		description = "Timesheet payment";
	}

	// For milestone payments: use description only (no full rate schedule on each invoice).
	// For non-milestone (e.g. timesheet) schedule_of_rates/cost_plus: show rate items if useful.
	let lineItems: InvoiceLineItem[] | undefined;
	if (
		bid &&
		(bid.pricing_type === "schedule_of_rates" ||
			bid.pricing_type === "cost_plus") &&
		!piRow.milestone_id
	) {
		const { data: rateItems } = await admin
			.from("bid_rate_items")
			.select("description, unit, unit_rate, estimated_quantity, order_index")
			.eq("bid_id", bid.id)
			.order("order_index", { ascending: true });

		if (rateItems && rateItems.length > 0) {
			lineItems = rateItems.map((r) => ({
				description: r.description,
				unit: r.unit ?? undefined,
				unitRate: Number(r.unit_rate),
				quantity: Number(r.estimated_quantity),
				lineTotal: Number(r.unit_rate) * Number(r.estimated_quantity),
			}));
		}
	}

	let stripeFeeAmountCents: number | undefined;
	try {
		const pi = await stripe.paymentIntents.retrieve(stripePaymentIntentId, {
			expand: ["latest_charge.balance_transaction"],
		});
		const charge = pi.latest_charge;
		if (charge && typeof charge === "object" && charge.balance_transaction) {
			const bt =
				typeof charge.balance_transaction === "object"
					? charge.balance_transaction
					: null;
			if (
				bt &&
				"fee" in bt &&
				typeof (bt as { fee: number }).fee === "number"
			) {
				stripeFeeAmountCents = (bt as { fee: number }).fee;
			}
		}
	} catch (e) {
		console.warn("[ensureStripeInvoiceInDepot] Could not fetch Stripe fee:", e);
	}

	const pdfBytes = await generatePaymentInvoicePdf({
		amount: Number(piRow.amount),
		paidAt: piRow.created_at,
		description,
		stripePaymentIntentId,
		applicationFeeAmountCents: Number(
			piRow.application_fee_amount ?? 0,
		) as PlatformFeeCents,
		stripeFeeAmountCents,
		builder: (builder as ContractPdfBuilder | null) ?? null,
		subcontractor,
		jobId: piRow.job_id,
		lineItems,
	});

	const path = `stripe-invoices/${piRow.job_id}/${stripePaymentIntentId}.pdf`;
	const { error: uploadError } = await admin.storage
		.from(BUCKET)
		.upload(path, pdfBytes, {
			contentType: "application/pdf",
			upsert: true,
		});

	if (uploadError) {
		throw new Error(
			`Failed to upload payment invoice PDF: ${uploadError.message}`,
		);
	}

	const { data: urlData } = admin.storage.from(BUCKET).getPublicUrl(path);
	const fileUrl = urlData.publicUrl;
	const dateStr = new Date(piRow.created_at).toISOString().slice(0, 10);
	const shortRef = `INV-${piRow.job_id.substring(0, 8).toUpperCase()}`;
	const fileName = `Invoice-${shortRef}-${dateStr}.pdf`;

	await admin.from("job_stripe_invoice_files").insert({
		job_id: piRow.job_id,
		payment_intent_id: piRow.id,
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

	// Also show in Project Documents > Invoices tab (job_document_assignments)
	const documentId = `stripe-invoice-${piRow.id}`;
	await admin.from("job_document_assignments").upsert(
		{
			job_id: piRow.job_id,
			document_id: documentId,
			document_name: fileName,
			document_url: fileUrl,
			document_type: "invoice",
			assigned_by: job.builder_id,
		},
		{ onConflict: "job_id,document_id" },
	);
}
