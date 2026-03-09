import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { PDFDocument, rgb, StandardFonts } from "npm:pdf-lib@1.17.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  const bucketName = "contract-documents";
  let uploadedFilePath: string | null = null;
  let supabase:
    | ReturnType<typeof createClient>
    | null = null;

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    const anonClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user: authUser }, error: authError } = await anonClient.auth.getUser();
    if (authError || !authUser) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { variation_id, job_id } = await req.json();
    if (!variation_id || !job_id) {
      return new Response(JSON.stringify({ error: "variation_id and job_id are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch variation with requester info
    const { data: variation, error: varError } = await supabase
      .from("job_variations")
      .select("*, requester:profiles!job_variations_requested_by_fkey(full_name, company_name), milestone:job_milestones!job_variations_milestone_id_fkey(id, title, amount)")
      .eq("id", variation_id)
      .single();
    if (varError || !variation) throw new Error("Variation not found");

    if (variation.status !== "approved") {
      return new Response(
        JSON.stringify({ error: "Variation must be approved before generating addendum" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Fetch job details
    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("*")
      .eq("id", job_id)
      .single();
    if (jobError || !job) throw new Error("Job not found");

    // Idempotency: if addendum already logged for this variation, return existing
    const contractDocId = `variation-${variation_id}`;
    const { data: existingAssignment } = await supabase
      .from("job_document_assignments")
      .select("document_url")
      .eq("job_id", job_id)
      .eq("document_id", contractDocId)
      .maybeSingle();
    if (existingAssignment) {
      const { data: approvedForLabel } = await supabase
        .from("job_variations")
        .select("id, reviewed_at")
        .eq("job_id", job_id)
        .eq("status", "approved")
        .order("reviewed_at", { ascending: true });
      const idx = (approvedForLabel || []).findIndex((v: { id: string }) => v.id === variation_id);
      const num = idx >= 0 ? idx + 1 : (approvedForLabel?.length || 1);
      const addendumLabel = `Contract Addendum ${String(num).padStart(2, "0")}`;
      return new Response(
        JSON.stringify({
          success: true,
          document_url: existingAssignment.document_url,
          addendum_label: addendumLabel,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Get accepted bid for context
    const { data: bid } = await supabase
      .from("bids")
      .select("*, subcontractor:profiles!bids_subcontractor_id_fkey(id, full_name, company_name, abn)")
      .eq("job_id", job_id)
      .eq("status", "accepted")
      .single();

    // Fetch builder profile
    const { data: builder } = await supabase
      .from("profiles")
      .select("id, full_name, company_name, abn, builder_license_number, company_logo_url")
      .eq("id", job.builder_id)
      .single();

    // Fetch subcontractor GST registration status
    const { data: subProfile } = await supabase
      .from("subcontractor_profiles")
      .select("is_gst_registered")
      .eq("profile_id", bid?.subcontractor_id)
      .single();

    const subGstRegistered = subProfile?.is_gst_registered ?? false;
    const isGstInclusive = bid?.is_gst_inclusive ?? true;

    // Fetch the reviewer (acceptor) profile
    const reviewerId = variation.reviewed_by;
    let reviewerProfile: any = null;
    if (reviewerId) {
      const { data: rp } = await supabase
        .from("profiles")
        .select("full_name, company_name")
        .eq("id", reviewerId)
        .single();
      reviewerProfile = rp;
    }

    // Count approved variations for this job to determine addendum number
    const { data: approvedVariations } = await supabase
      .from("job_variations")
      .select("id, reviewed_at")
      .eq("job_id", job_id)
      .eq("status", "approved")
      .order("reviewed_at", { ascending: true });

    const variationIndex = (approvedVariations || []).findIndex(v => v.id === variation_id);
    const addendumNumber = variationIndex >= 0 ? variationIndex + 1 : (approvedVariations?.length || 1);
    const addendumLabel = `Contract Addendum ${String(addendumNumber).padStart(2, "0")}`;

    // Find original contract date from job_document_assignments
    const { data: originalContract } = await supabase
      .from("job_document_assignments")
      .select("assigned_at, document_id")
      .eq("job_id", job_id)
      .eq("document_type", "contract")
      .not("document_id", "like", "variation-%")
      .order("assigned_at", { ascending: true })
      .limit(1);

    const originalContractDate = originalContract?.[0]?.assigned_at
      ? new Date(originalContract[0].assigned_at).toLocaleString("en-AU", { dateStyle: "medium", timeZone: "Australia/Sydney" })
      : "N/A";

    // GST calculation helper
    function calcGst(amount: number) {
      if (!subGstRegistered) return { net: amount, gst: 0, gross: amount };
      if (isGstInclusive) {
        const net = Math.round(amount / 1.1 * 100) / 100;
        const gst = Math.round((amount - net) * 100) / 100;
        return { net, gst, gross: amount };
      } else {
        const gst = Math.round(amount * 0.1 * 100) / 100;
        return { net: amount, gst, gross: amount + gst };
      }
    }

    // Calculate cumulative financial snapshot with GST
    const originalTotal = bid
      ? bid.pricing_type === "cost_plus" && bid.margin_percent != null
        ? (bid.amount ?? 0) * (1 + ((bid.margin_percent ?? 0) / 100))
        : (bid.amount ?? 0)
      : 0;
    const originalGst = calcGst(originalTotal);
    const previousVariationTotal = (job.variation_total || 0) - (variation.amount_change || 0);
    const previousVarGst = calcGst(previousVariationTotal);
    const currentVariationAmount = variation.amount_change || 0;
    const currentVarGst = calcGst(currentVariationAmount);
    const newAdjustedTotal = originalTotal + (job.variation_total || 0);
    const newAdjustedGst = calcGst(newAdjustedTotal);

    // ── Generate PDF ──
    const pdfDoc = await PDFDocument.create();
    const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const pageWidth = 595.28;
    const pageHeight = 841.89;
    const margin = 50;
    const contentWidth = pageWidth - margin * 2;

    let page = pdfDoc.addPage([pageWidth, pageHeight]);
    let y = pageHeight - margin;

    // Brand colors
    const darkColor = rgb(0.12, 0.16, 0.22);
    const grayColor = rgb(0.37, 0.42, 0.49);
    const accentColor = rgb(0.02, 0.73, 0.51); // emerald
    const lightGray = rgb(0.93, 0.94, 0.95);
    const white = rgb(1, 1, 1);

    const contractId = `BM-${job_id.substring(0, 8).toUpperCase()}`;

    function drawText(text: string, x: number, yPos: number, size: number, font = helvetica, color = darkColor) {
      page.drawText(text, { x, y: yPos, size, font, color });
    }

    function drawLine(yPos: number, color = lightGray) {
      page.drawLine({ start: { x: margin, y: yPos }, end: { x: pageWidth - margin, y: yPos }, thickness: 0.5, color });
    }

    function checkNewPage(needed: number) {
      if (y - needed < margin + 80) {
        drawFooter();
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
        // Continuation header
        page.drawRectangle({ x: 0, y: pageHeight - 30, width: pageWidth, height: 30, color: accentColor });
        drawText(`${addendumLabel} — ${contractId}`, margin, pageHeight - 20, 8, helvetica, white);
        y = pageHeight - 50;
      }
    }

    function wrapText(text: string, maxWidth: number, fontSize: number, font = helvetica): string[] {
      const words = text.split(" ");
      const lines: string[] = [];
      let currentLine = "";
      for (const word of words) {
        const testLine = currentLine ? `${currentLine} ${word}` : word;
        const width = font.widthOfTextAtSize(testLine, fontSize);
        if (width > maxWidth && currentLine) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = testLine;
        }
      }
      if (currentLine) lines.push(currentLine);
      return lines;
    }

    function drawSectionHeader(title: string) {
      checkNewPage(40);
      page.drawRectangle({ x: margin, y: y - 2, width: 3, height: 14, color: accentColor });
      drawText(title, margin + 10, y, 11, helveticaBold, darkColor);
      y -= 18;
      drawLine(y);
      y -= 14;
    }

    function drawFooter() {
      // Legal footer text
      const footerY = margin + 46;
      page.drawRectangle({ x: margin, y: footerY - 6, width: contentWidth, height: 50, color: rgb(0.97, 0.98, 0.99) });
      page.drawRectangle({ x: margin, y: footerY - 6, width: contentWidth, height: 2, color: accentColor });
      drawText(
        "This document is a legally binding agreement facilitated by BuildMatch Pty Ltd (ABN: 99 679 615 558).",
        margin + 8, footerY + 30, 7, helveticaBold, darkColor
      );
      drawText(
        "All payments relating to this agreement must be processed via the BuildMatch platform in accordance with the Terms of Service.",
        margin + 8, footerY + 19, 7, helvetica, grayColor
      );
      drawText(
        "This Addendum amends the original Scope of Works and/or Price as specified above. All other terms, conditions, insurance requirements,",
        margin + 8, footerY + 8, 6.5, helvetica, grayColor
      );
      drawText(
        "and warranties of the original Subcontract Agreement remain in full force and effect.",
        margin + 8, footerY, 6.5, helvetica, grayColor
      );
      // Bottom bar
      page.drawRectangle({ x: 0, y: 0, width: pageWidth, height: 6, color: accentColor });
    }

    const fmt = (v: number) => `$${v.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    // ── HEADER ──
    page.drawRectangle({ x: 0, y: pageHeight - 80, width: pageWidth, height: 80, color: accentColor });

    // Builder logo (left) - try to embed
    let logoDrawn = false;
    if (builder?.company_logo_url) {
      try {
        const logoResponse = await fetch(builder.company_logo_url);
        if (logoResponse.ok) {
          const logoBytes = new Uint8Array(await logoResponse.arrayBuffer());
          const contentType = logoResponse.headers.get("content-type") || "";
          let logoImage;
          if (contentType.includes("png")) {
            logoImage = await pdfDoc.embedPng(logoBytes);
          } else {
            logoImage = await pdfDoc.embedJpg(logoBytes);
          }
          const maxH = 40;
          const scale = Math.min(maxH / logoImage.height, 120 / logoImage.width);
          const logoW = logoImage.width * scale;
          const logoH = logoImage.height * scale;
          page.drawImage(logoImage, { x: margin, y: pageHeight - 20 - logoH, width: logoW, height: logoH });
          logoDrawn = true;
        }
      } catch { /* fallback to text */ }
    }
    if (!logoDrawn) {
      drawText(builder?.company_name || builder?.full_name || "Builder", margin, pageHeight - 40, 14, helveticaBold, white);
    }

    // Right side: BuildMatch branding + traceability
    const rightX = pageWidth - margin;
    const bmText = "BuildMatch — Platform Verified";
    const bmWidth = helveticaBold.widthOfTextAtSize(bmText, 9);
    drawText(bmText, rightX - bmWidth, pageHeight - 30, 9, helveticaBold, white);

    const refLine1 = `Contract: ${contractId}`;
    const refW1 = helvetica.widthOfTextAtSize(refLine1, 7.5);
    drawText(refLine1, rightX - refW1, pageHeight - 44, 7.5, helvetica, rgb(0.85, 1, 0.93));

    const approvedDate = variation.reviewed_at
      ? new Date(variation.reviewed_at).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short", timeZone: "Australia/Sydney" })
      : new Date().toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short", timeZone: "Australia/Sydney" });
    const refLine2 = `Executed: ${approvedDate} AEST`;
    const refW2 = helvetica.widthOfTextAtSize(refLine2, 7.5);
    drawText(refLine2, rightX - refW2, pageHeight - 56, 7.5, helvetica, rgb(0.85, 1, 0.93));

    y = pageHeight - 100;

    // ── DOCUMENT TITLE ──
    const docTitle = `${addendumLabel.toUpperCase()} — VARIATION: ${variation.title.toUpperCase()}`;
    const titleLines = wrapText(docTitle, contentWidth, 14, helveticaBold);
    for (const line of titleLines) {
      const tw = helveticaBold.widthOfTextAtSize(line, 14);
      drawText(line, margin + (contentWidth - tw) / 2, y, 14, helveticaBold, darkColor);
      y -= 18;
    }
    y -= 4;

    // Project / address line
    const projectLine = `${job.title || "Subcontract Agreement"} — ${job.location || ""}`;
    const plLines = wrapText(projectLine, contentWidth, 10, helvetica);
    for (const line of plLines) {
      const tw = helvetica.widthOfTextAtSize(line, 10);
      drawText(line, margin + (contentWidth - tw) / 2, y, 10, helvetica, grayColor);
      y -= 14;
    }

    const executedLine = `Executed via the BuildMatch Platform on ${approvedDate} AEST`;
    const elW = helvetica.widthOfTextAtSize(executedLine, 9);
    drawText(executedLine, margin + (contentWidth - elW) / 2, y, 9, helvetica, grayColor);
    y -= 22;

    // ── REFERENCE TO ORIGINAL CONTRACT ──
    page.drawRectangle({ x: margin, y: y - 4, width: contentWidth, height: 22, color: rgb(0.96, 0.97, 0.98) });
    page.drawRectangle({ x: margin, y: y - 4, width: 3, height: 22, color: accentColor });
    const refText = `This is an Addendum to Subcontract Agreement #${contractId} dated ${originalContractDate}.`;
    drawText(refText, margin + 10, y + 4, 8.5, helveticaBold, darkColor);
    y -= 30;

    // ── PARTIES ──
    drawSectionHeader("PARTIES");
    if (builder) {
      drawText("Builder:", margin, y, 9, helveticaBold, grayColor);
      drawText(builder.company_name || builder.full_name || "—", margin + 90, y, 9, helvetica, darkColor);
      if (builder.abn) { drawText(`ABN: ${builder.abn}`, margin + 320, y, 8, helvetica, grayColor); }
      y -= 14;
    }
    if (bid?.subcontractor) {
      const sub = bid.subcontractor as any;
      drawText("Subcontractor:", margin, y, 9, helveticaBold, grayColor);
      drawText(sub.company_name || sub.full_name || "—", margin + 90, y, 9, helvetica, darkColor);
      if (sub.abn) { drawText(`ABN: ${sub.abn}`, margin + 320, y, 8, helvetica, grayColor); }
      y -= 14;
    }
    y -= 10;

    // ── VARIATION DETAILS ──
    drawSectionHeader("VARIATION DETAILS");

    const VARIATION_TYPE_LABELS: Record<string, string> = {
      scope_increase: "Scope Increase",
      scope_decrease: "Scope Decrease",
      timeline_extension: "Timeline Extension",
      timeline_reduction: "Timeline Reduction",
      material_change: "Material/Specification Change",
      other: "Other",
    };

    const detailRows: [string, string][] = [
      ["Type:", VARIATION_TYPE_LABELS[variation.variation_type] || variation.variation_type],
      ["Title:", variation.title],
      ["Requested By:", (variation.requester as any)?.company_name || (variation.requester as any)?.full_name || "—"],
      ["Requested On:", new Date(variation.created_at).toLocaleString("en-AU", { dateStyle: "medium", timeZone: "Australia/Sydney" })],
    ];

    for (const [label, value] of detailRows) {
      drawText(label, margin, y, 9, helveticaBold, grayColor);
      drawText(value, margin + 100, y, 9, helvetica, darkColor);
      y -= 14;
    }
    y -= 6;

    // Description
    drawText("Description:", margin, y, 9, helveticaBold, grayColor);
    y -= 14;
    const descLines = wrapText(variation.description, contentWidth - 10, 9);
    for (const line of descLines) {
      checkNewPage(14);
      drawText(line, margin + 10, y, 9, helvetica, darkColor);
      y -= 13;
    }
    y -= 10;

    if (variation.days_change && variation.days_change !== 0) {
      drawText("Timeline Change:", margin, y, 9, helveticaBold, grayColor);
      const daysLabel = variation.days_change > 0 ? `+${variation.days_change} days` : `${variation.days_change} days`;
      drawText(daysLabel, margin + 100, y, 9, helvetica, darkColor);
      y -= 14;
    }

    if (variation.milestone) {
      const milestone = variation.milestone as any;
      drawText("Applied to Milestone:", margin, y, 9, helveticaBold, grayColor);
      drawText(`${milestone.title} (${fmt(milestone.amount)})`, margin + 130, y, 9, helvetica, darkColor);
      y -= 14;
    }
    y -= 8;

    // ── FINANCIAL SNAPSHOT TABLE ──
    checkNewPage(180);
    drawSectionHeader("FINANCIAL SUMMARY");

    const tableX = margin;
    const tableW = contentWidth;
    const rowH = 22;

    // Column widths: Description | Ex-GST | GST | Inc-GST
    const col1W = tableW * 0.40;
    const col2W = tableW * 0.20;
    const col3W = tableW * 0.20;
    const col4W = tableW * 0.20;
    const col2X = tableX + col1W;
    const col3X = col2X + col2W;
    const col4X = col3X + col3W;

    // Table header
    page.drawRectangle({ x: tableX, y: y - rowH + 6, width: tableW, height: rowH, color: rgb(0.96, 0.97, 0.98) });
    drawText("Description", tableX + 8, y - 8, 8, helveticaBold, grayColor);
    drawText("Ex-GST", col2X + 8, y - 8, 8, helveticaBold, grayColor);
    if (subGstRegistered) {
      drawText("GST (10%)", col3X + 8, y - 8, 8, helveticaBold, grayColor);
      drawText("Inc-GST", col4X + 8, y - 8, 8, helveticaBold, grayColor);
    } else {
      drawText("Total", col3X + 8, y - 8, 8, helveticaBold, grayColor);
    }
    y -= rowH;

    const financialRows: { label: string; data: { net: number; gst: number; gross: number }; valueColor?: any }[] = [
      { label: "Original Contract Value:", data: originalGst },
      { label: "Previous Variations (Total):", data: previousVarGst },
      { label: "Current Variation Amount:", data: currentVarGst, valueColor: currentVariationAmount > 0 ? rgb(0.0, 0.5, 0.0) : currentVariationAmount < 0 ? rgb(0.8, 0.0, 0.0) : undefined },
    ];

    for (let i = 0; i < financialRows.length; i++) {
      const { label, data, valueColor } = financialRows[i];
      if (i % 2 === 0) {
        page.drawRectangle({ x: tableX, y: y - rowH + 6, width: tableW, height: rowH, color: rgb(0.99, 0.99, 1) });
      }
      const vc = valueColor || darkColor;
      drawText(label, tableX + 8, y - 8, 9, helvetica, darkColor);
      drawText(fmt(data.net), col2X + 8, y - 8, 9, helvetica, vc);
      if (subGstRegistered) {
        drawText(fmt(data.gst), col3X + 8, y - 8, 9, helvetica, vc);
        drawText(fmt(data.gross), col4X + 8, y - 8, 9, helvetica, vc);
      } else {
        drawText(fmt(data.gross), col3X + 8, y - 8, 9, helvetica, vc);
      }
      y -= rowH;
    }

    // Total row (highlighted)
    page.drawRectangle({ x: tableX, y: y - rowH + 6, width: tableW, height: rowH, color: accentColor });
    drawText("New Adjusted Contract Value:", tableX + 8, y - 8, 10, helveticaBold, white);
    drawText(fmt(newAdjustedGst.net), col2X + 8, y - 8, 9, helveticaBold, white);
    if (subGstRegistered) {
      drawText(fmt(newAdjustedGst.gst), col3X + 8, y - 8, 9, helveticaBold, white);
      drawText(fmt(newAdjustedGst.gross), col4X + 8, y - 8, 10, helveticaBold, white);
    } else {
      drawText(fmt(newAdjustedGst.gross), col3X + 8, y - 8, 10, helveticaBold, white);
    }
    y -= rowH + 4;

    if (subGstRegistered) {
      const gstNote = isGstInclusive
        ? "All amounts shown are based on GST-inclusive quoted values."
        : "GST has been calculated on ex-GST quoted values.";
      drawText(gstNote, tableX + 8, y, 7.5, helvetica, grayColor);
      y -= 10;
    } else {
      drawText("Subcontractor is not registered for GST. No GST applies.", tableX + 8, y, 7.5, helvetica, grayColor);
      y -= 10;
    }
    y -= 8;

    // ── APPROVAL RECORD ──
    checkNewPage(60);
    drawSectionHeader("APPROVAL RECORD");

    drawText("Status:", margin, y, 9, helveticaBold, grayColor);
    drawText("Approved", margin + 100, y, 9, helveticaBold, rgb(0.0, 0.5, 0.0));
    y -= 14;
    drawText("Approved At:", margin, y, 9, helveticaBold, grayColor);
    drawText(`${approvedDate} AEST`, margin + 100, y, 9, helvetica, darkColor);
    y -= 14;

    if (variation.review_notes) {
      drawText("Approver Notes:", margin, y, 9, helveticaBold, grayColor);
      y -= 14;
      const noteLines = wrapText(variation.review_notes, contentWidth - 10, 9);
      for (const line of noteLines) {
        checkNewPage(14);
        drawText(line, margin + 10, y, 9, helvetica, darkColor);
        y -= 13;
      }
    }
    y -= 16;

    // ── DIGITAL EXECUTION LOG ──
    checkNewPage(120);
    drawSectionHeader("DIGITAL EXECUTION");

    page.drawRectangle({ x: margin, y: y - 4, width: contentWidth, height: 50, color: rgb(0.97, 0.98, 0.99) });
    page.drawRectangle({ x: margin, y: y - 4, width: contentWidth, height: 2, color: accentColor });

    // Proposer
    const proposerName = (variation.requester as any)?.company_name || (variation.requester as any)?.full_name || "—";
    const proposedDate = new Date(variation.created_at).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short", timeZone: "Australia/Sydney" });
    drawText("Proposed By:", margin + 8, y + 30, 8, helveticaBold, grayColor);
    drawText(proposerName, margin + 90, y + 30, 8, helvetica, darkColor);
    drawText(`Date: ${proposedDate} AEST`, margin + 280, y + 30, 8, helvetica, grayColor);
    if (variation.proposer_ip_address) {
      drawText(`IP: ${variation.proposer_ip_address}`, margin + 420, y + 30, 7, helvetica, grayColor);
    }

    // Acceptor
    const acceptorName = reviewerProfile?.company_name || reviewerProfile?.full_name || "—";
    drawText("Accepted By:", margin + 8, y + 16, 8, helveticaBold, grayColor);
    drawText(acceptorName, margin + 90, y + 16, 8, helvetica, darkColor);
    drawText(`Date: ${approvedDate} AEST`, margin + 280, y + 16, 8, helvetica, grayColor);
    if (variation.acceptor_ip_address) {
      drawText(`IP: ${variation.acceptor_ip_address}`, margin + 420, y + 16, 7, helvetica, grayColor);
    }

    y -= 60;

    // ── Draw footer on last page ──
    drawFooter();

    // ── Save PDF ──
    const pdfBytes = await pdfDoc.save();

    // Ensure bucket exists
    const { data: buckets } = await supabase.storage.listBuckets();
    const bucketExists = buckets?.some((b: { id: string }) => b.id === bucketName);
    if (!bucketExists) {
      const { error: createErr } = await supabase.storage.createBucket(bucketName, { public: true });
      if (createErr && !createErr.message?.includes("already exists")) {
        throw new Error(`Bucket creation failed: ${createErr.message}`);
      }
    }

    const fileName = `addendum-${String(addendumNumber).padStart(2, "0")}-${job_id.substring(0, 8)}-${Date.now()}.pdf`;
    const filePath = `${job_id}/${fileName}`;
    uploadedFilePath = filePath;

    const { error: uploadError } = await supabase.storage
      .from(bucketName)
      .upload(filePath, pdfBytes, {
        contentType: "application/pdf",
        upsert: false,
      });

    if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);

    const { data: urlData } = supabase.storage
      .from("contract-documents")
      .getPublicUrl(filePath);

    const documentUrl = urlData?.publicUrl || filePath;

    // Create document assignment in Contracts tab with clear naming
    const executedDateShort = new Date(variation.reviewed_at || Date.now()).toLocaleDateString("en-AU", { day: "2-digit", month: "short", year: "numeric", timeZone: "Australia/Sydney" });
    const contractDocName = `${addendumLabel} – ${variation.title} (${executedDateShort})`;

    await supabase.from("job_document_assignments").insert({
      job_id,
      document_id: contractDocId,
      document_name: contractDocName,
      document_url: documentUrl,
      document_type: "contract",
      assigned_by: job.builder_id,
    });

    return new Response(
      JSON.stringify({
        success: true,
        document_url: documentUrl,
        file_path: filePath,
        addendum_label: addendumLabel,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    if (uploadedFilePath && supabase) {
      const { error: cleanupError } = await supabase.storage
        .from(bucketName)
        .remove([uploadedFilePath]);

      if (cleanupError) {
        console.error("Error cleaning up orphaned addendum PDF:", cleanupError);
      }
    }

    console.error("Error generating addendum PDF:", error);
    return new Response(
      JSON.stringify({ error: (error as Error).message || "Failed to generate addendum PDF" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
