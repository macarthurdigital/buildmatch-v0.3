/**
 * POST /api/jobs/[id]/contract
 *
 * Generates contract PDF in Next.js (no Supabase Edge Function).
 * Use for: (1) generate and persist contract on bid accept, (2) preview draft (draft: true).
 *
 * Auth: Bearer token, builder role. Caller must be the job's builder.
 * Body: { bid_id?: string, acceptance_ip_address?: string, draft?: boolean }
 * Returns: { document_url } or { pdf_base64, draft: true } or { error }.
 */

import { type NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/stripe/auth";
import { generateContractPdf } from "@/lib/contract-pdf";
import type {
  ContractPdfJob,
  ContractPdfBid,
  ContractPdfBuilder,
  ContractPdfSubcontractor,
  ContractPdfSubProfile,
  ContractPdfMilestone,
} from "@/lib/contract-pdf-types";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Missing Authorization bearer token" },
        { status: 401 },
      );
    }

    const { profile, admin } = await getAuthenticatedUser(req, {
      requiredRole: "builder",
    });

    const { id: job_id } = await context.params;
    if (!job_id) {
      return NextResponse.json(
        { error: "Job ID is required" },
        { status: 400 },
      );
    }

    const body = await req.json().catch(() => ({}));
    const {
      bid_id,
      acceptance_ip_address,
      draft,
    }: {
      bid_id?: string;
      acceptance_ip_address?: string;
      draft?: boolean;
    } = body;

    if (!bid_id && draft !== true) {
      return NextResponse.json(
        { error: "bid_id is required" },
        { status: 400 },
      );
    }
    if (draft === true && !bid_id) {
      return NextResponse.json(
        { error: "bid_id is required for draft preview" },
        { status: 400 },
      );
    }

    const { data: job, error: jobError } = await admin
      .from("jobs")
      .select("*")
      .eq("id", job_id)
      .single();

    if (jobError || !job) {
      return NextResponse.json(
        { error: "Job not found" },
        { status: 404 },
      );
    }
    if (job.builder_id !== profile.id) {
      return NextResponse.json(
        { error: "Not authorized to generate contract for this job" },
        { status: 403 },
      );
    }

    const { data: bidData, error: bidError } = await admin
      .from("bids")
      .select("*, bid_milestones(*)")
      .eq("id", bid_id!)
      .single();

    if (bidError || !bidData) {
      return NextResponse.json(
        { error: "Bid not found" },
        { status: 404 },
      );
    }

    const { data: builder } = await admin
      .from("profiles")
      .select(
        "id, full_name, company_name, email, phone, abn, builder_license_number, company_logo_url",
      )
      .eq("id", job.builder_id)
      .single();

    const { data: subcontractor } = await admin
      .from("profiles")
      .select("id, full_name, company_name, email, phone, abn")
      .eq("id", bidData.subcontractor_id)
      .single();

    const { data: subProfile } = await admin
      .from("subcontractor_profiles")
      .select(
        "trades, license_number, is_gst_registered, insurance_public_liability, insurance_workers_comp, insurance_provider, insurance_expiry, years_experience, pi_insurance_held, pi_insurance_provider, pi_insurance_expiry",
      )
      .eq("profile_id", bidData.subcontractor_id)
      .single();

    let milestonesData: ContractPdfMilestone[] = [];
    if (draft === true) {
      milestonesData = (bidData.bid_milestones ?? []) as ContractPdfMilestone[];
    } else {
      const { data: jobMilestones } = await admin
        .from("job_milestones")
        .select("*")
        .eq("job_id", job_id)
        .order("order_index", { ascending: true });
      milestonesData = (jobMilestones?.length
        ? jobMilestones
        : (bidData.bid_milestones ?? [])) as ContractPdfMilestone[];
    }

    const pdfBytes = await generateContractPdf({
      job: job as unknown as ContractPdfJob,
      bid: bidData as unknown as ContractPdfBid,
      builder: builder as ContractPdfBuilder | null,
      subcontractor: subcontractor as ContractPdfSubcontractor | null,
      subProfile: subProfile as ContractPdfSubProfile | null,
      milestonesData,
      draft: draft === true,
      acceptanceIp: acceptance_ip_address ?? null,
      acceptedAt: new Date().toISOString(),
    });

    if (draft === true) {
      return NextResponse.json({
        success: true,
        pdf_base64: Buffer.from(pdfBytes).toString("base64"),
        draft: true,
      });
    }

    const bucketName = "contract-documents";
    const { data: buckets } = await admin.storage.listBuckets();
    const bucketExists = buckets?.some((b: { id: string }) => b.id === bucketName);
    if (!bucketExists) {
      const { error: createErr } = await admin.storage.createBucket(bucketName, {
        public: true,
      });
      if (createErr && !String(createErr.message).includes("already exists")) {
        return NextResponse.json(
          { error: `Bucket creation failed: ${createErr.message}` },
          { status: 500 },
        );
      }
    }

    const fileName = `contract-${job_id.substring(0, 8)}-${Date.now()}.pdf`;
    const filePath = `${job_id}/${fileName}`;

    const { error: uploadError } = await admin.storage
      .from(bucketName)
      .upload(filePath, pdfBytes, {
        contentType: "application/pdf",
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Upload failed: ${uploadError.message}` },
        { status: 500 },
      );
    }

    const { data: urlData } = admin.storage
      .from("contract-documents")
      .getPublicUrl(filePath);

    const document_url = urlData?.publicUrl ?? filePath;
    const document_name = `Contract Summary - ${job.title || "Job"}`;
    const document_id = `contract-${bidData.id}`;

    await admin.from("job_document_assignments").insert({
      job_id,
      document_id,
      document_name,
      document_url,
      document_type: "contract",
      assigned_by: job.builder_id,
    });

    return NextResponse.json({
      success: true,
      document_url,
      file_path: filePath,
    });
  } catch (e) {
    if (e instanceof NextResponse) return e;
    const message = e instanceof Error ? e.message : "Failed to generate contract";
    console.error("[contract] Error:", e);
    return NextResponse.json(
      { error: message },
      { status: 500 },
    );
  }
}
