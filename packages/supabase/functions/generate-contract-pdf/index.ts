import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { PDFDocument, rgb, StandardFonts, PDFName } from "npm:pdf-lib@1.17.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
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

    const userId = authUser.id;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { job_id, bid_id, acceptance_ip_address, draft, preview_data } = await req.json();
    const isDraft = draft === true;
    const isInlinePreview = isDraft && !bid_id && preview_data;

    if (!job_id || (!bid_id && !isInlinePreview)) {
      return new Response(JSON.stringify({ error: "job_id and bid_id (or preview_data) are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch job details
    const { data: job, error: jobError } = await supabase
      .from("jobs")
      .select("*")
      .eq("id", job_id)
      .single();
    if (jobError || !job) throw new Error("Job not found");

    // For inline preview, construct a virtual bid object from preview_data
    let bid: any;
    if (isInlinePreview) {
      bid = {
        id: "PREVIEW",
        subcontractor_id: preview_data.subcontractor_id,
        amount: preview_data.amount,
        pricing_type: preview_data.pricing_type || "fixed",
        hourly_rate: preview_data.hourly_rate || null,
        estimated_hours: preview_data.estimated_hours || null,
        estimated_workers: preview_data.estimated_workers || null,
        duration_type: preview_data.duration_type || null,
        is_gst_inclusive: preview_data.is_gst_inclusive ?? true,
        quote_validity_days: preview_data.quote_validity_days || 30,
        inclusions: preview_data.inclusions || null,
        exclusions: preview_data.exclusions || null,
        message: preview_data.message || null,
        bid_insurance_public_liability: preview_data.bid_insurance_public_liability ?? false,
        bid_insurance_workers_comp: preview_data.bid_insurance_workers_comp ?? false,
        bid_milestones: (preview_data.milestones || []).map((m: any, i: number) => ({
          title: m.title,
          description: m.description || "",
          amount: m.amount,
          order_index: i,
        })),
        created_at: new Date().toISOString(),
        status: "preview",
      };
    } else {
      // Fetch accepted bid with milestones
      const { data: bidData, error: bidError } = await supabase
        .from("bids")
        .select("*, bid_milestones(*)")
        .eq("id", bid_id)
        .single();
      if (bidError || !bidData) throw new Error("Bid not found");
      bid = bidData;
    }

    // Fetch builder profile
    const { data: builder } = await supabase
      .from("profiles")
      .select("id, full_name, company_name, email, phone, abn, builder_license_number, company_logo_url")
      .eq("id", job.builder_id)
      .single();

    // Fetch subcontractor profile
    const { data: subcontractor } = await supabase
      .from("profiles")
      .select("id, full_name, company_name, email, phone, abn")
      .eq("id", bid.subcontractor_id)
      .single();

    // Fetch subcontractor trade details
    const { data: subProfile } = await supabase
      .from("subcontractor_profiles")
      .select("trades, license_number, is_gst_registered, insurance_public_liability, insurance_workers_comp, insurance_provider, insurance_expiry, years_experience, pi_insurance_held, pi_insurance_provider, pi_insurance_expiry")
      .eq("profile_id", bid.subcontractor_id)
      .single();

    // Fetch job milestones (only for saved bids)
    let milestonesData: any[] = [];
    if (!isInlinePreview) {
      const { data: milestones } = await supabase
        .from("job_milestones")
        .select("*")
        .eq("job_id", job_id)
        .order("order_index", { ascending: true });
      milestonesData = milestones?.length ? milestones : bid.bid_milestones || [];
    } else {
      milestonesData = bid.bid_milestones || [];
    }
    const acceptedAt = new Date().toISOString();
    const contractRef = `BM-${job_id.substring(0, 8).toUpperCase()}`;
    const subGstRegistered = subProfile?.is_gst_registered ?? false;
    const isGstInclusive = bid.is_gst_inclusive ?? true;

    // ── Generate PDF ──
    const pdfDoc = await PDFDocument.create();

    // Try to fetch builder logo image
    let builderLogoImage: any = null;
    if (builder?.company_logo_url) {
      try {
        const logoResponse = await fetch(builder.company_logo_url);
        if (logoResponse.ok) {
          const logoBytes = new Uint8Array(await logoResponse.arrayBuffer());
          const contentType = logoResponse.headers.get("content-type") || "";
          if (contentType.includes("png")) {
            builderLogoImage = await pdfDoc.embedPng(logoBytes);
          } else {
            builderLogoImage = await pdfDoc.embedJpg(logoBytes);
          }
        }
      } catch (e) {
        console.error("Failed to embed builder logo:", e);
      }
    }
    const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    const pageWidth = 595.28;
    const pageHeight = 841.89;
    const margin = 50;
    const contentWidth = pageWidth - margin * 2;

    let page = pdfDoc.addPage([pageWidth, pageHeight]);
    let y = pageHeight - margin;

    // BuildMatch brand colors (emerald-based)
    const emerald = rgb(0.02, 0.73, 0.51);        // #059669 — primary emerald
    const emeraldDark = rgb(0.01, 0.60, 0.42);     // #039a6b — darker emerald
    const darkColor = rgb(0.12, 0.16, 0.22);       // #1f2937 — gray-800
    const grayColor = rgb(0.37, 0.42, 0.49);       // #6b7280 — gray-500
    const lightGray = rgb(0.93, 0.94, 0.95);        // #eef0f2
    const white = rgb(1, 1, 1);
    const accentColor = emerald;

    function drawText(text: string, x: number, yPos: number, size: number, font = helvetica, color = darkColor) {
      const safe = text.replace(/[\r\n]+/g, " ").replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
      page.drawText(safe, { x, y: yPos, size, font, color });
    }

    function drawLine(yPos: number, color = lightGray, thickness = 0.5) {
      page.drawLine({ start: { x: margin, y: yPos }, end: { x: pageWidth - margin, y: yPos }, thickness, color });
    }

    function checkNewPage(needed: number) {
      if (y - needed < margin + 40) {
        page = pdfDoc.addPage([pageWidth, pageHeight]);
        y = pageHeight - margin;
        // Continuation page header: thin emerald bar + contract ref
        page.drawRectangle({ x: 0, y: pageHeight - 28, width: pageWidth, height: 28, color: emerald });
        drawText(contractRef, margin, pageHeight - 20, 8, helvetica, white);
        drawText("BuildMatch Platform Verified", pageWidth - margin - 140, pageHeight - 20, 8, helvetica, rgb(0.85, 1, 0.93));
        y = pageHeight - 50;
      }
    }

    function wrapText(text: string, maxWidth: number, fontSize: number, font = helvetica): string[] {
      const sanitized = text.replace(/[\r\n]+/g, " ").replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
      const words = sanitized.split(" ").filter(w => w.length > 0);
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

    function drawFieldPair(label: string, value: string, labelWidth = 130) {
      checkNewPage(16);
      drawText(label, margin + 4, y, 8.5, helvetica, grayColor);
      const valueLines = wrapText(value, contentWidth - labelWidth - 10, 9);
      for (let i = 0; i < valueLines.length; i++) {
        if (i > 0) { y -= 13; checkNewPage(14); }
        drawText(valueLines[i], margin + labelWidth, y, 9, helvetica, darkColor);
      }
      y -= 16;
    }

    function drawSectionHeader(title: string) {
      checkNewPage(44);
      // Draw emerald accent bar
      page.drawRectangle({ x: margin, y: y - 2, width: 3, height: 16, color: emerald });
      drawText(title.toUpperCase(), margin + 12, y, 10, helveticaBold, darkColor);
      y -= 20;
      drawLine(y, lightGray, 0.75);
      y -= 14;
    }

    const formattedDate = new Date(acceptedAt).toLocaleString("en-AU", {
      dateStyle: "full",
      timeStyle: "short",
      timeZone: "Australia/Sydney",
    });

    // ═══════════════════════════════════════════
    // HEADER — Builder logo (left), BuildMatch "Platform Verified" (right)
    // ═══════════════════════════════════════════
    const headerHeight = 70;
    const headerTop = pageHeight - headerHeight;

    // White header background with bottom emerald border
    page.drawRectangle({ x: 0, y: headerTop, width: pageWidth, height: headerHeight, color: rgb(0.99, 0.99, 0.99) });
    page.drawRectangle({ x: 0, y: headerTop, width: pageWidth, height: 2.5, color: emerald });

    // Builder logo (left side, max height 40px)
    if (builderLogoImage) {
      const logoDims = builderLogoImage.scale(1);
      const maxH = 40;
      const maxW = 140;
      const scale = Math.min(maxH / logoDims.height, maxW / logoDims.width, 1);
      const logoW = logoDims.width * scale;
      const logoH = logoDims.height * scale;
      page.drawImage(builderLogoImage, {
        x: margin,
        y: headerTop + (headerHeight - logoH) / 2,
        width: logoW,
        height: logoH,
      });
    } else if (builder?.company_name) {
      // Fallback: company name text
      drawText(builder.company_name, margin, headerTop + 30, 14, helveticaBold, darkColor);
    }

    // Right side: BuildMatch "Platform Verified" + contract ref + timestamp
    const rightX = pageWidth - margin;
    const bmText = "BuildMatch";
    const bmWidth = helveticaBold.widthOfTextAtSize(bmText, 11);
    drawText(bmText, rightX - bmWidth, headerTop + 44, 11, helveticaBold, emerald);

    const pvText = "Platform Verified";
    const pvWidth = helvetica.widthOfTextAtSize(pvText, 7.5);
    drawText(pvText, rightX - pvWidth, headerTop + 32, 7.5, helvetica, grayColor);

    const refText = contractRef;
    const refWidth = helvetica.widthOfTextAtSize(refText, 7);
    drawText(refText, rightX - refWidth, headerTop + 18, 7, helvetica, grayColor);

    const tsText = formattedDate.split(",").slice(0, 2).join(",");
    const tsWidth = helvetica.widthOfTextAtSize(tsText, 6.5);
    drawText(tsText, rightX - tsWidth, headerTop + 8, 6.5, helvetica, grayColor);

    y = headerTop - 20;

    // ═══════════════════════════════════════════
    // DOCUMENT TITLE — centered
    // ═══════════════════════════════════════════
    const projectAddress = `${job.suburb || ""}, ${job.state || ""}`.trim().replace(/^,|,$/g, "");
    const docTitle = isDraft ? "DRAFT SUBCONTRACT AGREEMENT" : "SUBCONTRACT AGREEMENT";
    const docSubtitle = job.title || projectAddress || "Project";
    const docTitleWidth = helveticaBold.widthOfTextAtSize(docTitle, 14);
    drawText(docTitle, (pageWidth - docTitleWidth) / 2, y, 14, helveticaBold, darkColor);
    y -= 18;

    const subtitleFull = docSubtitle.toUpperCase();
    const subtitleWidth = helveticaBold.widthOfTextAtSize(subtitleFull, 10);
    drawText(subtitleFull, (pageWidth - subtitleWidth) / 2, y, 10, helveticaBold, emerald);
    y -= 16;

    const isAcceptedHeader = job.status === "in_progress" || job.status === "completed" || bid.status === "accepted";
    const execLine = isAcceptedHeader
      ? `Executed via the BuildMatch Platform on ${formattedDate}`
      : "DRAFT - Not yet executed";
    const execWidth = helvetica.widthOfTextAtSize(execLine, 8);
    drawText(execLine, (pageWidth - execWidth) / 2, y, 8, helvetica, grayColor);
    y -= 22;

    // Reference info block
    page.drawRectangle({ x: margin, y: y - 52, width: contentWidth, height: 56, color: rgb(0.97, 0.98, 0.99) });
    y -= 6;
    drawFieldPair(isAcceptedHeader ? "Date of Acceptance" : "Status", isAcceptedHeader ? formattedDate + " (AEST)" : "PENDING ACCEPTANCE");
    drawFieldPair("Contract Reference", contractRef);

    // Quote validity
    const validityDays = bid.quote_validity_days || 30;
    const bidDate = new Date(bid.created_at);
    const expiryDate = new Date(bidDate.getTime() + validityDays * 86400000);
    const expiryStr = expiryDate.toLocaleDateString("en-AU", { dateStyle: "long", timeZone: "Australia/Sydney" });
    drawFieldPair("Quote Validity", `${validityDays} days (expires ${expiryStr})`);
    y -= 8;

    // ═══════════════════════════════════════════
    // 1. BUILDER ENTITY & LEGAL IDENTITY
    // ═══════════════════════════════════════════
    drawSectionHeader("1. BUILDER DETAILS");

    if (builder) {
      drawFieldPair("Company", builder.company_name || "—");
      drawFieldPair("Contact", builder.full_name || "—");
      drawFieldPair("ABN", builder.abn || "—");
      drawFieldPair("License No.", builder.builder_license_number || "—");
      drawFieldPair("Email", builder.email || "—");
      drawFieldPair("Phone", builder.phone || "—");
    }
    y -= 8;

    // ═══════════════════════════════════════════
    // 2. SUBCONTRACTOR ENTITY & LEGAL IDENTITY
    // ═══════════════════════════════════════════
    drawSectionHeader("2. SUBCONTRACTOR DETAILS");

    if (subcontractor) {
      drawFieldPair("Business Name", subcontractor.company_name || subcontractor.full_name || "—");
      drawFieldPair("Contact", subcontractor.full_name || "—");
      drawFieldPair("ABN", subcontractor.abn || "—");
      if (subProfile?.license_number) {
        drawFieldPair("Trade Licence", subProfile.license_number);
      }
      if (subProfile?.trades?.length) {
        drawFieldPair("Trade(s)", subProfile.trades.join(", "));
      }
      drawFieldPair("Email", subcontractor.email || "—");
      drawFieldPair("Phone", subcontractor.phone || "—");
    }
    y -= 8;

    // ═══════════════════════════════════════════
    // 3. SCOPE OF WORKS
    // ═══════════════════════════════════════════
    drawSectionHeader("3. SCOPE OF WORKS");

    drawFieldPair("Job Title", job.title || "—");
    drawFieldPair("Trade", job.trade_type || "—");
    drawFieldPair("Location", `${job.suburb || ""}, ${job.state || ""}`.trim().replace(/^,|,$/g, "") || "—");
    drawFieldPair(
      "Payment terms",
      job.payment_terms_days != null
        ? `${job.payment_terms_days} days (non-standard)`
        : "7 days"
    );

    checkNewPage(20);
    const paymentDueDays = job.payment_terms_days != null ? job.payment_terms_days : 7;
    drawText(
      `Approved payments are due within ${paymentDueDays} days.`,
      margin + 10,
      y,
      9,
      helvetica,
      darkColor
    );
    y -= 14;

    if (job.description) {
      checkNewPage(30);
      drawText("Description:", margin, y, 9, helveticaBold, grayColor);
      y -= 14;
      const descLines = wrapText(job.description, contentWidth - 10, 9);
      for (const line of descLines) {
        checkNewPage(14);
        drawText(line, margin + 10, y, 9, helvetica, darkColor);
        y -= 13;
      }
      y -= 4;
    }

    if (bid.inclusions) {
      checkNewPage(30);
      drawText("Inclusions:", margin, y, 9, helveticaBold, grayColor);
      y -= 14;
      const inclLines = wrapText(bid.inclusions, contentWidth - 10, 9);
      for (const line of inclLines) {
        checkNewPage(14);
        drawText(line, margin + 10, y, 9, helvetica, darkColor);
        y -= 13;
      }
      y -= 4;
    }

    if (bid.exclusions) {
      checkNewPage(30);
      drawText("Exclusions:", margin, y, 9, helveticaBold, grayColor);
      y -= 14;
      const exclLines = wrapText(bid.exclusions, contentWidth - 10, 9);
      for (const line of exclLines) {
        checkNewPage(14);
        drawText(line, margin + 10, y, 9, helvetica, darkColor);
        y -= 13;
      }
      y -= 4;
    }
    y -= 8;

    // ═══════════════════════════════════════════
    // 4. FINANCIAL BREAKDOWN
    // ═══════════════════════════════════════════
    drawSectionHeader("4. FINANCIAL BREAKDOWN");

    const bidAmount =
      bid.pricing_type === "cost_plus" && bid.margin_percent != null
        ? Math.round(Number(bid.amount) * (1 + Number(bid.margin_percent) / 100) * 100) / 100
        : Number(bid.amount);
    const isHourly = bid.pricing_type === "hourly";
    const isCostPlus = bid.pricing_type === "cost_plus";

    if (isHourly) {
      drawFieldPair("Pricing Type", "Hourly Rate");
      drawFieldPair("Hourly Rate", `$${Number(bid.hourly_rate || 0).toFixed(2)}/hr`);
      if (bid.estimated_hours) drawFieldPair("Est. Hours", `${bid.estimated_hours}`);
      if (bid.estimated_workers && bid.estimated_workers > 1) drawFieldPair("Workers", `${bid.estimated_workers}`);
    } else if (isCostPlus) {
      drawFieldPair("Pricing Type", "Cost Plus");
    } else {
      drawFieldPair("Pricing Type", "Fixed Price");
    }

    // Calculate GST
    let netAmount: number;
    let gstAmount: number;
    let grossAmount: number;

    if (subGstRegistered) {
      if (isGstInclusive) {
        grossAmount = bidAmount;
        netAmount = Math.round(bidAmount / 1.1 * 100) / 100;
        gstAmount = Math.round((grossAmount - netAmount) * 100) / 100;
      } else {
        netAmount = bidAmount;
        gstAmount = Math.round(bidAmount * 0.1 * 100) / 100;
        grossAmount = netAmount + gstAmount;
      }
    } else {
      netAmount = bidAmount;
      gstAmount = 0;
      grossAmount = bidAmount;
    }

    const fmt = (v: number) => `$${v.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    // Financial summary table
    checkNewPage(subGstRegistered ? 90 : 60);
    const tableX = margin;
    const tableW = contentWidth;
    const rowH = 22;
    const labelX = tableX + 12;
    const valueX = tableX + tableW - 12;

    // Row 1: Net Amount
    page.drawRectangle({ x: tableX, y: y - 6, width: tableW, height: rowH, color: rgb(0.97, 0.98, 0.99) });
    drawText("Net Quote Amount (ex-GST)", labelX, y, 9, helvetica, darkColor);
    const netStr = fmt(netAmount);
    const netW = helvetica.widthOfTextAtSize(netStr, 9);
    drawText(netStr, valueX - netW, y, 9, helvetica, darkColor);
    y -= rowH;

    // Row 2: GST
    page.drawRectangle({ x: tableX, y: y - 6, width: tableW, height: rowH, color: white });
    if (subGstRegistered) {
      drawText("GST (10%)", labelX, y, 9, helvetica, darkColor);
      const gstStr = fmt(gstAmount);
      const gstW = helvetica.widthOfTextAtSize(gstStr, 9);
      drawText(gstStr, valueX - gstW, y, 9, helvetica, darkColor);
    } else {
      drawText("GST", labelX, y, 9, helvetica, grayColor);
      const naStr = "N/A - Not GST registered";
      const naW = helvetica.widthOfTextAtSize(naStr, 9);
      drawText(naStr, valueX - naW, y, 9, helvetica, grayColor);
    }
    y -= rowH;

    // Row 3: Total — bold emerald accent
    page.drawRectangle({ x: tableX, y: y - 6, width: tableW, height: rowH + 4, color: rgb(0.94, 0.99, 0.96) });
    page.drawRectangle({ x: tableX, y: y - 6, width: 3, height: rowH + 4, color: emerald });
    drawText("Total Contract Value", labelX, y, 10, helveticaBold, darkColor);
    const totalStr = fmt(grossAmount);
    const totalW = helveticaBold.widthOfTextAtSize(totalStr, 11);
    drawText(totalStr, valueX - totalW, y, 11, helveticaBold, emerald);
    y -= rowH + 6;

    if (subGstRegistered && isGstInclusive) {
      drawText("Quoted amount was GST-inclusive. Breakdown shown for reference.", labelX, y, 7.5, helvetica, grayColor);
      y -= 12;
    } else if (subGstRegistered) {
      drawText("Quoted amount was ex-GST. GST has been added above.", labelX, y, 7.5, helvetica, grayColor);
      y -= 12;
    }

    drawFieldPair("Quote Validity", `Valid for ${validityDays} days from ${bidDate.toLocaleDateString("en-AU", { dateStyle: "long", timeZone: "Australia/Sydney" })}`);
    y -= 4;
    checkNewPage(14);
    const paymentNote = isHourly
      ? "Payments are subject to Builder-approved timesheets. Final amounts are calculated based on actual hours worked at the agreed hourly rate."
      : "Payment milestones become payable only upon Builder approval within the Platform.";
    drawText(paymentNote, margin + 10, y, 8, helvetica, grayColor);
    if (isHourly) { y -= 10; drawText("", margin, y, 1, helvetica, grayColor); }
    y -= 16;

    // ═══════════════════════════════════════════
    // 5. MILESTONE PAYMENT SCHEDULE
    // ═══════════════════════════════════════════
    if (milestonesData.length > 0) {
      drawSectionHeader("5. PAYMENT MILESTONES");

      // Column positions for milestone table
      const msCol1 = margin + 6;    // #
      const msCol2 = margin + 22;   // Milestone name
      const msColExGst = pageWidth - margin - 180;
      const msColGst = pageWidth - margin - 120;
      const msColIncGst = pageWidth - margin - 60;

      // Table header with background
      page.drawRectangle({ x: margin, y: y - 4, width: contentWidth, height: 18, color: rgb(0.96, 0.97, 0.98) });
      drawText("#", msCol1, y, 8, helveticaBold, grayColor);
      drawText("Milestone", msCol2, y, 8, helveticaBold, grayColor);
      drawText("Ex-GST", msColExGst, y, 8, helveticaBold, grayColor);
      if (subGstRegistered) {
        drawText("GST", msColGst, y, 8, helveticaBold, grayColor);
        drawText("Inc-GST", msColIncGst, y, 8, helveticaBold, grayColor);
      } else {
        drawText("Total", msColExGst, y, 8, helveticaBold, grayColor);
      }
      y -= 4;
      drawLine(y, lightGray);
      y -= 12;

      let totalNet = 0;
      let totalGstAmt = 0;
      let totalGross = 0;

      for (let i = 0; i < milestonesData.length; i++) {
        const m = milestonesData[i];
        checkNewPage(30);
        if (i % 2 === 0) {
          page.drawRectangle({ x: margin, y: y - 5, width: contentWidth, height: 18, color: rgb(0.98, 0.99, 0.99) });
        }
        drawText(`${i + 1}`, msCol1, y, 9, helvetica, grayColor);
        const titleText = m.title || `Milestone ${i + 1}`;
        drawText(titleText.substring(0, 45), msCol2, y, 9, helvetica, darkColor);
        const amount = Number(m.amount);

        let msNet: number, msGst: number, msGross: number;
        if (subGstRegistered) {
          if (isGstInclusive) {
            msGross = amount;
            msNet = Math.round(amount / 1.1 * 100) / 100;
            msGst = Math.round((msGross - msNet) * 100) / 100;
          } else {
            msNet = amount;
            msGst = Math.round(amount * 0.1 * 100) / 100;
            msGross = msNet + msGst;
          }
        } else {
          msNet = amount;
          msGst = 0;
          msGross = amount;
        }
        totalNet += msNet;
        totalGstAmt += msGst;
        totalGross += msGross;

        drawText(fmt(msNet), msColExGst, y, 9, helvetica, darkColor);
        if (subGstRegistered) {
          drawText(fmt(msGst), msColGst, y, 9, helvetica, darkColor);
          drawText(fmt(msGross), msColIncGst, y, 9, helvetica, darkColor);
        }
        y -= 14;

        if (m.description) {
          const descLines = wrapText(m.description, msColExGst - msCol2 - 10, 8);
          for (const line of descLines) {
            checkNewPage(12);
            drawText(line, msCol2, y, 8, helvetica, grayColor);
            y -= 12;
          }
        }
        y -= 4;
      }

      drawLine(y + 4, emerald, 1);
      y -= 10;
      drawText("Total", msCol2, y, 9, helveticaBold, darkColor);
      drawText(fmt(totalNet), msColExGst, y, 9, helveticaBold, darkColor);
      if (subGstRegistered) {
        drawText(fmt(totalGstAmt), msColGst, y, 9, helveticaBold, darkColor);
        drawText(fmt(totalGross), msColIncGst, y, 9, helveticaBold, emerald);
      }
      y -= 4;

      if (subGstRegistered) {
        y -= 8;
        const gstMsNote = isGstInclusive
          ? "Milestone amounts were quoted GST-inclusive. Breakdown shown for reference."
          : "GST has been calculated on ex-GST milestone amounts.";
        drawText(gstMsNote, margin + 20, y, 8, helvetica, grayColor);
      }
      y -= 20;
    }

    // ═══════════════════════════════════════════
    // 6. COMPLIANCE & TIMING
    // ═══════════════════════════════════════════
    drawSectionHeader("6. COMPLIANCE & TIMING");

    // Insurance status
    const hasPL = bid.bid_insurance_public_liability ?? subProfile?.insurance_public_liability ?? false;
    const hasWC = bid.bid_insurance_workers_comp ?? subProfile?.insurance_workers_comp ?? false;
    const hasPIInsurance = subProfile?.pi_insurance_held ?? false;

    drawText("Insurance Declaration:", margin, y, 9, helveticaBold, grayColor);
    y -= 14;
    drawFieldPair("Public Liability", hasPL ? "Declared current by Subcontractor" : "Not applicable / Not declared");
    drawFieldPair("Workers Compensation", hasWC ? "Declared current by Subcontractor" : "Not applicable / Not declared");
    drawFieldPair("Professional Indemnity", hasPIInsurance ? "Declared current by Subcontractor" : "Not held / Not declared");
    if (subProfile?.insurance_provider) drawFieldPair("PL Insurer", subProfile.insurance_provider);
    if (subProfile?.insurance_expiry) drawFieldPair("PL Insurance Expiry", subProfile.insurance_expiry);
    if (hasPIInsurance && subProfile?.pi_insurance_provider) drawFieldPair("PI Insurer", subProfile.pi_insurance_provider);
    if (hasPIInsurance && subProfile?.pi_insurance_expiry) drawFieldPair("PI Insurance Expiry", subProfile.pi_insurance_expiry);
    if (job.insurance_required) {
      drawText("Note: This job requires current insurance.", margin + 10, y, 8, helvetica, grayColor);
      y -= 14;
    }
    drawText("Note: PI insurance is mandatory for NSW registered building practitioners from 1 July 2026.", margin + 10, y, 7, helvetica, grayColor);
    y -= 14;
    checkNewPage(14);
    drawText("BuildMatch does not independently verify insurance policies. Users are responsible for ensuring", margin + 10, y, 8, helvetica, grayColor);
    y -= 11;
    drawText("appropriate coverage.", margin + 10, y, 8, helvetica, grayColor);
    y -= 14;

    // Timing
    if (job.start_date) drawFieldPair("Est. Start Date", job.start_date);
    if (bid.estimated_days) drawFieldPair("Est. Duration", `${bid.estimated_days} days`);
    if (bid.pricing_type === "hourly" && bid.estimated_hours) {
      const durationLabel = bid.duration_type === "weeks" ? "weeks" : bid.duration_type === "days" ? "days" : "hours";
      drawFieldPair("Est. Duration", `${bid.estimated_hours} ${durationLabel}`);
    }
    if (job.urgency) drawFieldPair("Urgency", job.urgency);
    y -= 8;

    // ═══════════════════════════════════════════
    // 7. ATTACHMENTS & REFERENCES
    // ═══════════════════════════════════════════
    drawSectionHeader("7. ATTACHMENTS & REFERENCES");

    // List attached documents
    const attachments: string[] = [];
    if (bid.swms_url) attachments.push("SWMS / Compliance Document");

    // Check for job images/plans
    if (job.images?.length) attachments.push(`${job.images.length} job photo(s)/document(s) attached`);

    if (attachments.length > 0) {
      for (const att of attachments) {
        checkNewPage(14);
        drawText(`• ${att}`, margin + 10, y, 9, helvetica, darkColor);
        y -= 14;
      }
    } else {
      drawText("No additional documents attached.", margin + 10, y, 9, helvetica, grayColor);
      y -= 14;
    }
    y -= 8;

    // ═══════════════════════════════════════════
    // 8. DIGITAL SIGNATURE / EXECUTION
    // ═══════════════════════════════════════════
    drawSectionHeader("8. DIGITAL EXECUTION");

    const isAccepted = job.status === "in_progress" || job.status === "completed" || bid.status === "accepted";
    const bidSubmitted = bid.status === "pending" || bid.status === "accepted" || bid.status === "rejected";

    if (isAccepted) {
      drawText("This contract was digitally executed by the following parties:", margin, y, 9, helvetica, grayColor);
    } else if (bidSubmitted) {
      drawText("This contract has been executed by the Subcontractor and is pending Builder acceptance.", margin, y, 9, helvetica, grayColor);
    } else {
      drawText("This contract has not yet been fully executed.", margin, y, 9, helvetica, grayColor);
    }
    y -= 20;

    // Subcontractor signature (at bid submission)
    drawText("Subcontractor:", margin, y, 9, helveticaBold, grayColor);
    y -= 14;
    drawText(`Name: ${subcontractor?.full_name || "—"}`, margin + 10, y, 9, helvetica, darkColor);
    y -= 13;
    if (bidSubmitted || isAccepted) {
      const subSignedDate = new Date(bid.created_at).toLocaleString("en-AU", { dateStyle: "full", timeStyle: "short", timeZone: "Australia/Sydney" });
      drawText(`Signed at: ${subSignedDate} AEST`, margin + 10, y, 9, helvetica, darkColor);
      y -= 13;
      if (bid.submission_ip_address) {
        drawText(`IP Address: ${bid.submission_ip_address}`, margin + 10, y, 9, helvetica, darkColor);
        y -= 13;
      }
      drawText(`Action: Bid Submission`, margin + 10, y, 9, helvetica, darkColor);
    } else {
      drawText(`Status: DRAFT - PENDING SUBMISSION`, margin + 10, y, 9, helveticaBold, rgb(0.85, 0.55, 0.0));
    }
    y -= 20;

    // Builder signature (at acceptance)
    drawText("Builder:", margin, y, 9, helveticaBold, grayColor);
    y -= 14;
    drawText(`Name: ${builder?.full_name || "—"}`, margin + 10, y, 9, helvetica, darkColor);
    y -= 13;
    if (isAccepted) {
      drawText(`Signed at: ${formattedDate} AEST`, margin + 10, y, 9, helvetica, darkColor);
      y -= 13;
      if (acceptance_ip_address) {
        drawText(`IP Address: ${acceptance_ip_address}`, margin + 10, y, 9, helvetica, darkColor);
        y -= 13;
      }
      drawText(`Action: Quote Acceptance`, margin + 10, y, 9, helvetica, darkColor);
    } else {
      drawText(`Status: PENDING ACCEPTANCE`, margin + 10, y, 9, helveticaBold, rgb(0.85, 0.55, 0.0));
    }
    y -= 24;

    // Agreement reference
    checkNewPage(40);
    drawText("Terms Agreement:", margin, y, 9, helveticaBold, grayColor);
    y -= 14;
    drawText("Electronic signatures are legally binding under the Electronic Transactions Act 1999 (Cth).", margin + 10, y, 8, helvetica, grayColor);
    y -= 12;
    drawText("Both parties agreed to the BuildMatch Master Terms of Service at the time of signup.", margin + 10, y, 8, helvetica, grayColor);
    y -= 12;
    drawText("All payments relating to this contract must be processed exclusively through the BuildMatch Platform", margin + 10, y, 8, helvetica, grayColor);
    y -= 11;
    drawText("in accordance with the Master Terms of Service.", margin + 10, y, 8, helvetica, grayColor);
    y -= 12;
    drawText("BuildMatch is not a party to this agreement and bears no responsibility for performance of the works.", margin + 10, y, 8, helvetica, grayColor);
    y -= 20;

    // ── Branded Footer — Legal Anchoring ──
    checkNewPage(100);
    y -= 4;

    // Footer box with emerald top border
    const footerBoxHeight = 76;
    page.drawRectangle({ x: margin, y: y - footerBoxHeight, width: contentWidth, height: footerBoxHeight, color: rgb(0.97, 0.98, 0.99) });
    page.drawRectangle({ x: margin, y: y, width: contentWidth, height: 2, color: emerald });
    y -= 14;

    drawText(
      "This document is a legally binding agreement facilitated by BuildMatch Pty Ltd (ABN: 99 679 615 558).",
      margin + 10, y, 7.5, helveticaBold, darkColor
    );
    y -= 12;
    drawText(
      "All payments relating to this agreement must be processed via the BuildMatch platform in accordance",
      margin + 10, y, 7.5, helvetica, grayColor
    );
    y -= 10;
    drawText(
      "with the Terms of Service.",
      margin + 10, y, 7.5, helvetica, grayColor
    );
    y -= 14;
    drawText(
      "Scope, pricing, or milestones can only be changed via a formal Variation request through BuildMatch.",
      margin + 10, y, 7.5, helvetica, grayColor
    );
    y -= 12;
    drawText(
      `${contractRef}  |  Generated: ${new Date().toLocaleString("en-AU", { timeZone: "Australia/Sydney" })} AEST`,
      margin + 10, y, 7, helvetica, grayColor
    );

    // ═══════════════════════════════════════════
    // LEGAL ANNEX — SECURITY OF PAYMENT (SOPA)
    // ═══════════════════════════════════════════
    page = pdfDoc.addPage([pageWidth, pageHeight]);
    y = pageHeight - margin;

    // Header bar
    page.drawRectangle({ x: 0, y: pageHeight - 28, width: pageWidth, height: 28, color: emerald });
    drawText(contractRef, margin, pageHeight - 20, 8, helvetica, white);
    drawText("Legal Annex", pageWidth - margin - 60, pageHeight - 20, 8, helvetica, rgb(0.85, 1, 0.93));
    y = pageHeight - 50;

    const annexTitle = "LEGAL ANNEX: SECURITY OF PAYMENT NOTICE";
    const annexTitleWidth = helveticaBold.widthOfTextAtSize(annexTitle, 13);
    drawText(annexTitle, (pageWidth - annexTitleWidth) / 2, y, 13, helveticaBold, darkColor);
    y -= 24;

    drawLine(y, emerald, 1.5);
    y -= 18;

    const jobState = (job.state || "").toUpperCase();

    const sopaTexts = [
      "IMPORTANT NOTICE: SECURITY OF PAYMENT",
      "",
      "This contract may be subject to Security of Payment legislation in the relevant Australian",
      "State or Territory. The applicable legislation includes but is not limited to:",
      "",
      "  - NSW: Building and Construction Industry Security of Payment Act 1999",
      "  - VIC: Building and Construction Industry Security of Payment Act 2002",
      "  - QLD: Building Industry Fairness (Security of Payment) Act 2017",
      "  - WA: Building and Construction Industry (Security of Payment) Act 2021",
      "  - SA: Building and Construction Industry Security of Payment Act 2009",
      "  - TAS: Building and Construction Industry Security of Payment Act 2009",
      "  - ACT: Building and Construction Industry (Security of Payment) Act 2009",
      "  - NT: Construction Contracts (Security of Payments) Act 2004",
      "",
      "Under these Acts, a person who has undertaken to carry out construction work, or supply",
      "related goods and services, under a construction contract is entitled to a progress payment.",
      "",
      "KEY RIGHTS AND OBLIGATIONS:",
      "",
      "1. Payment Claims: The Subcontractor is entitled to serve a Payment Claim for construction",
      "   work carried out or related goods and services supplied under this contract.",
      "",
      "2. Payment Schedules: The Builder must respond with a Payment Schedule within the",
      "   timeframe prescribed by the applicable legislation (typically 10-15 business days).",
      "",
      "3. Adjudication: If there is a dispute about a payment claim, either party may apply for",
      "   adjudication under the relevant Act.",
      "",
      "4. Suspension of Work: In certain jurisdictions, the Subcontractor may be entitled to suspend",
      "   work if a payment is not made by the due date.",
    ];

    for (const line of sopaTexts) {
      checkNewPage(14);
      if (line === "") {
        y -= 6;
      } else if (line === "IMPORTANT NOTICE: SECURITY OF PAYMENT" || line === "KEY RIGHTS AND OBLIGATIONS:") {
        drawText(line, margin, y, 9.5, helveticaBold, darkColor);
        y -= 14;
      } else if (line.startsWith("  - ")) {
        const stateCode = line.substring(4, 7).trim();
        const isCurrentState = stateCode === jobState;
        drawText(line, margin + 10, y, 8.5, helvetica, isCurrentState ? emerald : darkColor);
        if (isCurrentState) {
          drawText(" (this contract)", margin + 10 + helvetica.widthOfTextAtSize(line, 8.5), y, 8.5, helveticaBold, emerald);
        }
        y -= 13;
      } else if (line.match(/^[0-9]\./)) {
        drawText(line, margin, y, 9, helveticaBold, darkColor);
        y -= 13;
      } else {
        drawText(line, margin, y, 9, helvetica, darkColor);
        y -= 13;
      }
    }

    // ── Security of Payment Guide & Information Statement ──
    y -= 10;
    checkNewPage(120);
    drawText("SECURITY OF PAYMENT GUIDE & INFORMATION STATEMENT:", margin, y, 9.5, helveticaBold, darkColor);
    y -= 16;

    drawText("Under NSW law, it is mandatory to provide the Security of Payment Information Statement", margin, y, 9, helvetica, darkColor);
    y -= 13;
    drawText("with every construction contract.", margin, y, 9, helvetica, darkColor);
    y -= 18;

    // NSW link
    const nswUrl = "https://www.nsw.gov.au/housing-and-construction/compliance-and-regulation/security-of-payment/about";
    drawText("NSW:", margin, y, 9, helveticaBold, darkColor);
    const nswLinkText = "Access the NSW Fair Trading Security of Payment Guide here.";
    const nswLinkX = margin + helveticaBold.widthOfTextAtSize("NSW: ", 9);
    drawText(nswLinkText, nswLinkX, y, 9, helvetica, rgb(0.0, 0.35, 0.75));
    // Add clickable link annotation
    const nswLinkWidth = helvetica.widthOfTextAtSize(nswLinkText, 9);
    const nswAnnot = pdfDoc.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: [nswLinkX, y - 2, nswLinkX + nswLinkWidth, y + 10],
      Border: [0, 0, 0],
      A: {
        Type: "Action",
        S: "URI",
        URI: nswUrl,
      },
    });
    const existingAnnots = page.node.get(PDFName.of("Annots"));
    if (existingAnnots) {
      (existingAnnots as any).push(pdfDoc.context.register(nswAnnot));
    } else {
      page.node.set(PDFName.of("Annots"), pdfDoc.context.obj([pdfDoc.context.register(nswAnnot)]));
    }
    y -= 18;

    drawText("By executing this contract, the Builder acknowledges they have been provided with, and have had", margin, y, 9, helvetica, darkColor);
    y -= 13;
    drawText("the opportunity to review, the relevant State Security of Payment Guide linked above.", margin, y, 9, helvetica, darkColor);
    y -= 18;

    drawText("Failure to include the required guide may result in penalties under State legislation.", margin, y, 9, helvetica, darkColor);
    y -= 13;
    drawText("In NSW, fines may exceed $8,800 per offence.", margin, y, 9, helvetica, darkColor);
    y -= 20;

    // Disclaimer
    drawText("DISCLAIMER:", margin, y, 9.5, helveticaBold, darkColor);
    y -= 14;
    drawText("BuildMatch provides this notice for informational purposes only and does not provide legal", margin, y, 9, helvetica, darkColor);
    y -= 13;
    drawText("advice. Both parties should seek independent legal advice regarding their rights and", margin, y, 9, helvetica, darkColor);
    y -= 13;
    drawText("obligations under the applicable Security of Payment legislation.", margin, y, 9, helvetica, darkColor);

    y -= 16;
    checkNewPage(30);
    page.drawRectangle({ x: margin, y: y - 24, width: contentWidth, height: 28, color: rgb(0.97, 0.98, 0.99) });
    page.drawRectangle({ x: margin, y: y + 4, width: contentWidth, height: 2, color: emerald });
    drawText(
      `This Legal Annex forms part of Contract ${contractRef} and is provided in accordance with Australian construction law.`,
      margin + 10, y - 10, 8, helvetica, grayColor
    );

    // Bottom emerald bar on every page
    const allPages = pdfDoc.getPages();
    for (const p of allPages) {
      p.drawRectangle({ x: 0, y: 0, width: pageWidth, height: 6, color: emerald });
    }

    // ── Save PDF ──
    const pdfBytes = await pdfDoc.save();

    // Only upload and store the contract once both parties have signed (accepted)
    const isContractAccepted = job.status === "in_progress" || job.status === "completed" || bid.status === "accepted";

    if (isContractAccepted && !isDraft) {
      const bucketName = "contract-documents";

      // Ensure bucket exists before upload
      const { data: buckets } = await supabase.storage.listBuckets();
      const bucketExists = buckets?.some((b: { id: string }) => b.id === bucketName);
      if (!bucketExists) {
        const { error: createErr } = await supabase.storage.createBucket(bucketName, { public: true });
        if (createErr && !createErr.message?.includes("already exists")) {
          throw new Error(`Bucket creation failed: ${createErr.message}`);
        }
      }

      const fileName = `contract-${job_id.substring(0, 8)}-${Date.now()}.pdf`;
      const filePath = `${job_id}/${fileName}`;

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

      const assignedBy = job.builder_id;
      const contractDocName = `Contract Summary - ${job.title || "Job"}`;
      const contractDocId = `contract-${bid_id}`;

      await supabase.from("job_document_assignments").insert({
        job_id,
        document_id: contractDocId,
        document_name: contractDocName,
        document_url: documentUrl,
        document_type: "contract",
        assigned_by: assignedBy,
      });

      return new Response(
        JSON.stringify({
          success: true,
          document_url: documentUrl,
          file_path: filePath,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // For drafts/previews, return the PDF inline as base64 without storing
    const base64Pdf = btoa(String.fromCharCode(...pdfBytes));
    return new Response(
      JSON.stringify({
        success: true,
        pdf_base64: base64Pdf,
        draft: true,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error generating contract PDF:", error);
    return new Response(
      JSON.stringify({ error: error.message || "Failed to generate contract" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
