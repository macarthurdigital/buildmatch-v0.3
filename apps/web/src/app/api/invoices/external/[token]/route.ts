/**
 * GET /api/invoices/external/[token] – Public. Return external invoice by share token.
 * No auth; token is the secret. Uses service role to read external_invoices.
 */

import { createClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import { createFetchWithTimeout } from "@/lib/supabase-api";

const SUPABASE_URL =
	process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

export async function GET(
	req: NextRequest,
	{ params }: { params: Promise<{ token: string }> },
) {
	try {
		const { token } = await params;
		if (!token || typeof token !== "string" || token.length === 0) {
			return NextResponse.json(
				{ error: "Invalid or missing token" },
				{ status: 404 },
			);
		}

		if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
			return NextResponse.json(
				{ error: "Server misconfigured" },
				{ status: 500 },
			);
		}

		const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
			auth: {
				persistSession: false,
				autoRefreshToken: false,
			},
			db: { schema: "public" },
			global: {
				fetch: createFetchWithTimeout(),
				headers: { apikey: SUPABASE_SERVICE_ROLE_KEY },
			},
		});

		const { data: invoice, error } = await admin
			.from("external_invoices")
			.select("*")
			.eq("share_token", token)
			.maybeSingle();

		if (error) {
			console.error("Error fetching shared external invoice:", error);
			return NextResponse.json(
				{ error: "Failed to load invoice" },
				{ status: 500 },
			);
		}
		if (!invoice) {
			return NextResponse.json(
				{ error: "Invoice not found or link has expired" },
				{ status: 404 },
			);
		}

		// Optionally include related job for display
		const { data: job } = await admin
			.from("external_jobs")
			.select("id, title, client_name, client_company")
			.eq("id", invoice.external_job_id)
			.maybeSingle();

		// Issuer (subcontractor) for tax invoice letterhead: ABN + address
		let issuer: {
			company_name: string | null;
			abn: string | null;
			address: string | null;
		} = {
			company_name: null,
			abn: null,
			address: null,
		};
		if (invoice.subcontractor_id) {
			const { data: profile } = await admin
				.from("profiles")
				.select("company_name, abn")
				.eq("id", invoice.subcontractor_id)
				.maybeSingle();
			const { data: subProfile } = await admin
				.from("subcontractor_profiles")
				.select("business_address")
				.eq("profile_id", invoice.subcontractor_id)
				.maybeSingle();
			if (profile) {
				issuer = {
					company_name: profile.company_name ?? null,
					abn: profile.abn ?? null,
					address: subProfile?.business_address ?? null,
				};
			}
		}

		return NextResponse.json({
			invoice: {
				id: invoice.id,
				invoice_number: invoice.invoice_number,
				description: invoice.description,
				amount: invoice.amount,
				gst_amount: invoice.gst_amount,
				total_inc_gst: invoice.total_inc_gst,
				invoice_date: invoice.invoice_date,
				due_date: invoice.due_date,
				status: invoice.status,
				line_items: invoice.line_items ?? [],
				pdf_url: invoice.pdf_url,
				created_at: invoice.created_at,
			},
			job: job
				? {
						id: job.id,
						title: job.title,
						client_name: job.client_name,
						client_company: job.client_company,
					}
				: null,
			issuer,
		});
	} catch (e) {
		console.error("GET /api/invoices/external/[token] error:", e);
		return NextResponse.json(
			{ error: "Failed to load invoice" },
			{ status: 500 },
		);
	}
}
