/**
 * POST /api/jobs/[id]/contract
 *
 * Generates contract PDF in Next.js (no Supabase Edge Function).
 * Builders: (1) generate and persist contract on bid accept, (2) preview draft (draft: true, bid_id).
 * Subcontractors: draft preview only — with existing bid_id or with preview_data (no bid yet).
 *
 * Auth: Bearer token (JWT decoded locally). Allowed roles: builder, subcontractor.
 * Body: { bid_id?: string, acceptance_ip_address?: string, draft?: boolean, preview_data?: object }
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
  ContractPdfBidMilestone,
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
      allowedRoles: ["builder", "subcontractor"],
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
      preview_data,
    }: {
      bid_id?: string;
      acceptance_ip_address?: string;
      draft?: boolean;
      preview_data?: {
        subcontractor_id: string;
        amount: number;
        pricing_type?: string;
        hourly_rate?: number | null;
        estimated_hours?: number | null;
        estimated_workers?: number | null;
        duration_type?: string | null;
        is_gst_inclusive?: boolean;
        quote_validity_days?: number;
        inclusions?: string | null;
        exclusions?: string | null;
        message?: string | null;
        bid_insurance_public_liability?: boolean;
        bid_insurance_workers_comp?: boolean;
        milestones?: { title: string; description?: string; amount: number }[];
      };
    } = body;

    const isBuilder = profile.role === "builder";
    const isSubcontractor = profile.role === "subcontractor";

    if (isBuilder) {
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
    }

    if (isSubcontractor) {
      if (draft !== true) {
        return NextResponse.json(
          { error: "Subcontractors can only request draft previews" },
          { status: 400 },
        );
      }
      const hasBid = Boolean(bid_id);
      const hasPreviewData = Boolean(preview_data?.subcontractor_id);
      if (!hasBid && !hasPreviewData) {
        return NextResponse.json(
          { error: "bid_id or preview_data is required for subcontractor draft" },
          { status: 400 },
        );
      }
      if (hasBid && hasPreviewData) {
        return NextResponse.json(
          { error: "Provide either bid_id or preview_data, not both" },
          { status: 400 },
        );
      }
      if (hasPreviewData && preview_data!.subcontractor_id !== profile.id) {
        return NextResponse.json(
          { error: "preview_data.subcontractor_id must match your profile" },
          { status: 403 },
        );
      }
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

    let bid: ContractPdfBid;
    let subcontractorId: string;
    let milestonesData: ContractPdfMilestone[] = [];

    if (isBuilder) {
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

      bid = bidData as unknown as ContractPdfBid;
      subcontractorId = bidData.subcontractor_id;

      if (draft === true) {
        milestonesData = (bidData.bid_milestones ?? []) as ContractPdfMilestone[];
      } else {
        const { data: jobMilestones } = await admin
          .from("job_milestones")
          .select("*")
          .eq("job_id", job_id)
          .order("order_index", { ascending: true });
        milestonesData =
          (jobMilestones?.length
            ? jobMilestones
            : (bidData.bid_milestones ?? [])) as ContractPdfMilestone[];
      }
    } else {
      // Subcontractor
      if (bid_id) {
        const { data: bidData, error: bidError } = await admin
          .from("bids")
          .select("*, bid_milestones(*)")
          .eq("id", bid_id)
          .single();

        if (bidError || !bidData) {
          return NextResponse.json(
            { error: "Bid not found" },
            { status: 404 },
          );
        }
        if (bidData.subcontractor_id !== profile.id) {
          return NextResponse.json(
            { error: "Not authorized to generate contract for this bid" },
            { status: 403 },
          );
        }
        bid = bidData as unknown as ContractPdfBid;
        subcontractorId = bidData.subcontractor_id;
        milestonesData = (bidData.bid_milestones ?? []) as ContractPdfMilestone[];
      } else {
        const pd = preview_data!;
        subcontractorId = pd.subcontractor_id;
        const virtualBidMilestones: ContractPdfBidMilestone[] = (pd.milestones ?? []).map(
          (m, i) => ({
            title: m.title,
            description: m.description ?? "",
            amount: m.amount,
            order_index: i,
          }),
        );
        bid = {
          id: "PREVIEW",
          subcontractor_id: pd.subcontractor_id,
          amount: pd.amount,
          pricing_type: pd.pricing_type ?? "fixed",
          hourly_rate: pd.hourly_rate ?? null,
          estimated_hours: pd.estimated_hours ?? null,
          estimated_workers: pd.estimated_workers ?? null,
          duration_type: pd.duration_type ?? null,
          is_gst_inclusive: pd.is_gst_inclusive ?? true,
          quote_validity_days: pd.quote_validity_days ?? 30,
          inclusions: pd.inclusions ?? null,
          exclusions: pd.exclusions ?? null,
          message: pd.message ?? null,
          bid_insurance_public_liability: pd.bid_insurance_public_liability ?? false,
          bid_insurance_workers_comp: pd.bid_insurance_workers_comp ?? false,
          bid_milestones: virtualBidMilestones,
          created_at: new Date().toISOString(),
          status: "preview",
        };
        milestonesData = virtualBidMilestones as ContractPdfMilestone[];
      }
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
      .eq("id", subcontractorId)
      .single();

    const { data: subProfile } = await admin
      .from("subcontractor_profiles")
      .select(
        "trades, license_number, is_gst_registered, insurance_public_liability, insurance_workers_comp, insurance_provider, insurance_expiry, years_experience, pi_insurance_held, pi_insurance_provider, pi_insurance_expiry",
      )
      .eq("profile_id", subcontractorId)
      .single();

    const pdfBytes = await generateContractPdf({
      job: job as unknown as ContractPdfJob,
      bid,
      builder: builder as ContractPdfBuilder | null,
      subcontractor: subcontractor as ContractPdfSubcontractor | null,
      subProfile: subProfile as ContractPdfSubProfile | null,
      milestonesData,
      draft: isSubcontractor || draft === true,
      acceptanceIp: acceptance_ip_address ?? null,
      acceptedAt: new Date().toISOString(),
    });

    if (isSubcontractor || draft === true) {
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
    const document_id = `contract-${bid.id}`;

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
