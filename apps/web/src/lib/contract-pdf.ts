/**
 * Server-only contract PDF generation using pdf-lib.
 * Ported from Supabase Edge Function generate-contract-pdf.
 * Do not add "use client" — used only by API route.
 */

import {
  PDFDocument,
  rgb,
  StandardFonts,
  PDFName,
  PDFFont,
  RGB,
} from "pdf-lib";
import type { ContractPdfParams } from "./contract-pdf-types";
import { getBidTotalAmount } from "./bid-utils";

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 50;

export async function generateContractPdf(
  params: ContractPdfParams
): Promise<Uint8Array> {
  const {
    job,
    bid,
    builder,
    subcontractor,
    subProfile,
    milestonesData,
    draft: isDraft,
    acceptanceIp: acceptance_ip_address,
    acceptedAt,
  } = params;

  const contractRef = `BM-${job.id.substring(0, 8).toUpperCase()}`;
  const subGstRegistered = subProfile?.is_gst_registered ?? false;
  const isGstInclusive = bid.is_gst_inclusive ?? true;

  const pdfDoc = await PDFDocument.create();

  let builderLogoImage: Awaited<ReturnType<PDFDocument["embedPng"]>> | null =
    null;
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

  const contentWidth = PAGE_WIDTH - MARGIN * 2;

  let page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;

  const emerald = rgb(0.02, 0.73, 0.51);
  const darkColor = rgb(0.12, 0.16, 0.22);
  const grayColor = rgb(0.37, 0.42, 0.49);
  const lightGray = rgb(0.93, 0.94, 0.95);
  const white = rgb(1, 1, 1);

  function drawText(
    text: string,
    x: number,
    yPos: number,
    size: number,
    font: PDFFont = helvetica,
    color: RGB = darkColor
  ) {
    const safe = text
      .replace(/[\r\n]+/g, " ")
      .replace(/[^\x20-\x7e\xa0-\xff]/gi, "");
    page.drawText(safe, { x, y: yPos, size, font, color });
  }

  function drawLine(yPos: number, color = lightGray, thickness = 0.5) {
    page.drawLine({
      start: { x: MARGIN, y: yPos },
      end: { x: PAGE_WIDTH - MARGIN, y: yPos },
      thickness,
      color,
    });
  }

  function checkNewPage(needed: number) {
    if (y - needed < MARGIN + 40) {
      page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      y = PAGE_HEIGHT - MARGIN;
      page.drawRectangle({
        x: 0,
        y: PAGE_HEIGHT - 28,
        width: PAGE_WIDTH,
        height: 28,
        color: emerald,
      });
      drawText(contractRef, MARGIN, PAGE_HEIGHT - 20, 8, helvetica, white);
      drawText(
        "BuildMatch Platform Verified",
        PAGE_WIDTH - MARGIN - 140,
        PAGE_HEIGHT - 20,
        8,
        helvetica,
        rgb(0.85, 1, 0.93)
      );
      y = PAGE_HEIGHT - 50;
    }
  }

  function wrapText(
    text: string,
    maxWidth: number,
    fontSize: number,
    font: PDFFont = helvetica
  ): string[] {
    const sanitized = text
      .replace(/[\r\n]+/g, " ")
      .replace(/[^\x20-\x7e\xa0-\xff]/gi, "");
    const words = sanitized.split(" ").filter((w) => w.length > 0);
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

  function drawFieldPair(
    label: string,
    value: string,
    labelWidth = 130
  ) {
    checkNewPage(16);
    drawText(label, MARGIN + 4, y, 8.5, helvetica, grayColor);
    const valueLines = wrapText(value, contentWidth - labelWidth - 10, 9);
    for (let i = 0; i < valueLines.length; i++) {
      if (i > 0) {
        y -= 13;
        checkNewPage(14);
      }
      drawText(valueLines[i], MARGIN + labelWidth, y, 9, helvetica, darkColor);
    }
    y -= 16;
  }

  function drawSectionHeader(title: string) {
    checkNewPage(44);
    page.drawRectangle({
      x: MARGIN,
      y: y - 2,
      width: 3,
      height: 16,
      color: emerald,
    });
    drawText(title.toUpperCase(), MARGIN + 12, y, 10, helveticaBold, darkColor);
    y -= 20;
    drawLine(y, lightGray, 0.75);
    y -= 14;
  }

  const formattedDate = new Date(acceptedAt).toLocaleString("en-AU", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Australia/Sydney",
  });

  const isAcceptedHeader =
    job.status === "in_progress" ||
    job.status === "completed" ||
    bid.status === "accepted";

  // ── HEADER ──
  const headerHeight = 70;
  const headerTop = PAGE_HEIGHT - headerHeight;

  page.drawRectangle({
    x: 0,
    y: headerTop,
    width: PAGE_WIDTH,
    height: headerHeight,
    color: rgb(0.99, 0.99, 0.99),
  });
  page.drawRectangle({
    x: 0,
    y: headerTop,
    width: PAGE_WIDTH,
    height: 2.5,
    color: emerald,
  });

  if (builderLogoImage) {
    const logoDims = builderLogoImage.scale(1);
    const maxH = 40;
    const maxW = 140;
    const scale = Math.min(maxH / logoDims.height, maxW / logoDims.width, 1);
    const logoW = logoDims.width * scale;
    const logoH = logoDims.height * scale;
    page.drawImage(builderLogoImage, {
      x: MARGIN,
      y: headerTop + (headerHeight - logoH) / 2,
      width: logoW,
      height: logoH,
    });
  } else if (builder?.company_name) {
    drawText(builder.company_name, MARGIN, headerTop + 30, 14, helveticaBold, darkColor);
  }

  const rightX = PAGE_WIDTH - MARGIN;
  const bmText = "BuildMatch";
  const bmWidth = helveticaBold.widthOfTextAtSize(bmText, 11);
  drawText(bmText, rightX - bmWidth, headerTop + 44, 11, helveticaBold, emerald);

  const pvText = "Platform Verified";
  const pvWidth = helvetica.widthOfTextAtSize(pvText, 7.5);
  drawText(pvText, rightX - pvWidth, headerTop + 32, 7.5, helvetica, grayColor);

  const refWidth = helvetica.widthOfTextAtSize(contractRef, 7);
  drawText(contractRef, rightX - refWidth, headerTop + 18, 7, helvetica, grayColor);

  const tsText = formattedDate.split(",").slice(0, 2).join(",");
  const tsWidth = helvetica.widthOfTextAtSize(tsText, 6.5);
  drawText(tsText, rightX - tsWidth, headerTop + 8, 6.5, helvetica, grayColor);

  y = headerTop - 20;

  // ── DOCUMENT TITLE ──
  const projectAddress = `${job.suburb || ""}, ${job.state || ""}`
    .trim()
    .replace(/^,|,$/g, "");
  const docTitle = isDraft
    ? "DRAFT SUBCONTRACT AGREEMENT"
    : "SUBCONTRACT AGREEMENT";
  const docSubtitle = job.title || projectAddress || "Project";
  const docTitleWidth = helveticaBold.widthOfTextAtSize(docTitle, 14);
  drawText(
    docTitle,
    (PAGE_WIDTH - docTitleWidth) / 2,
    y,
    14,
    helveticaBold,
    darkColor
  );
  y -= 18;

  const subtitleFull = docSubtitle.toUpperCase();
  const subtitleWidth = helveticaBold.widthOfTextAtSize(subtitleFull, 10);
  drawText(
    subtitleFull,
    (PAGE_WIDTH - subtitleWidth) / 2,
    y,
    10,
    helveticaBold,
    emerald
  );
  y -= 16;

  const execLine = isAcceptedHeader
    ? `Executed via the BuildMatch Platform on ${formattedDate}`
    : "DRAFT - Not yet executed";
  const execWidth = helvetica.widthOfTextAtSize(execLine, 8);
  drawText(execLine, (PAGE_WIDTH - execWidth) / 2, y, 8, helvetica, grayColor);
  y -= 22;

  page.drawRectangle({
    x: MARGIN,
    y: y - 52,
    width: contentWidth,
    height: 56,
    color: rgb(0.97, 0.98, 0.99),
  });
  y -= 6;
  drawFieldPair(
    isAcceptedHeader ? "Date of Acceptance" : "Status",
    isAcceptedHeader ? `${formattedDate} (AEST)` : "PENDING ACCEPTANCE"
  );
  drawFieldPair("Contract Reference", contractRef);

  const validityDays = bid.quote_validity_days || 30;
  const bidDate = new Date(bid.created_at);
  const expiryDate = new Date(bidDate.getTime() + validityDays * 86400000);
  const expiryStr = expiryDate.toLocaleDateString("en-AU", {
    dateStyle: "long",
    timeZone: "Australia/Sydney",
  });
  drawFieldPair(
    "Quote Validity",
    `${validityDays} days (expires ${expiryStr})`
  );
  y -= 8;

  // ── 1. BUILDER DETAILS ──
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

  // ── 2. SUBCONTRACTOR DETAILS ──
  drawSectionHeader("2. SUBCONTRACTOR DETAILS");
  if (subcontractor) {
    drawFieldPair(
      "Business Name",
      subcontractor.company_name || subcontractor.full_name || "—"
    );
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

  // ── 3. SCOPE OF WORKS ──
  drawSectionHeader("3. SCOPE OF WORKS");
  drawFieldPair("Job Title", job.title || "—");
  drawFieldPair("Trade", job.trade_type || "—");
  drawFieldPair(
    "Location",
    `${job.suburb || ""}, ${job.state || ""}`.trim().replace(/^,|,$/g, "") ||
      "—"
  );
  drawFieldPair(
    "Payment terms",
    job.payment_terms_days != null
      ? `${job.payment_terms_days} days (non-standard)`
      : "7 days"
  );

  checkNewPage(20);
  const paymentDueDays =
    job.payment_terms_days != null ? job.payment_terms_days : 7;
  drawText(
    `Approved payments are due within ${paymentDueDays} days.`,
    MARGIN + 10,
    y,
    9,
    helvetica,
    darkColor
  );
  y -= 14;

  if (job.description) {
    checkNewPage(30);
    drawText("Description:", MARGIN, y, 9, helveticaBold, grayColor);
    y -= 14;
    const descLines = wrapText(job.description, contentWidth - 10, 9);
    for (const line of descLines) {
      checkNewPage(14);
      drawText(line, MARGIN + 10, y, 9, helvetica, darkColor);
      y -= 13;
    }
    y -= 4;
  }
  if (bid.inclusions) {
    checkNewPage(30);
    drawText("Inclusions:", MARGIN, y, 9, helveticaBold, grayColor);
    y -= 14;
    const inclLines = wrapText(bid.inclusions, contentWidth - 10, 9);
    for (const line of inclLines) {
      checkNewPage(14);
      drawText(line, MARGIN + 10, y, 9, helvetica, darkColor);
      y -= 13;
    }
    y -= 4;
  }
  if (bid.exclusions) {
    checkNewPage(30);
    drawText("Exclusions:", MARGIN, y, 9, helveticaBold, grayColor);
    y -= 14;
    const exclLines = wrapText(bid.exclusions, contentWidth - 10, 9);
    for (const line of exclLines) {
      checkNewPage(14);
      drawText(line, MARGIN + 10, y, 9, helvetica, darkColor);
      y -= 13;
    }
    y -= 4;
  }
  y -= 8;

  // ── 4. FINANCIAL BREAKDOWN ──
  drawSectionHeader("4. FINANCIAL BREAKDOWN");
  const bidAmount = getBidTotalAmount(bid);
  const isHourly = bid.pricing_type === "hourly";

  if (isHourly) {
    drawFieldPair("Pricing Type", "Hourly Rate");
    drawFieldPair(
      "Hourly Rate",
      `$${Number(bid.hourly_rate || 0).toFixed(2)}/hr`
    );
    if (bid.estimated_hours)
      drawFieldPair("Est. Hours", `${bid.estimated_hours}`);
    if (bid.estimated_workers && bid.estimated_workers > 1)
      drawFieldPair("Workers", `${bid.estimated_workers}`);
  } else {
    drawFieldPair("Pricing Type", "Fixed Price");
  }

  let netAmount: number;
  let gstAmount: number;
  let grossAmount: number;

  if (subGstRegistered) {
    if (isGstInclusive) {
      grossAmount = bidAmount;
      netAmount = Math.round((bidAmount / 1.1) * 100) / 100;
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

  const fmt = (v: number) =>
    `$${v.toLocaleString("en-AU", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  checkNewPage(subGstRegistered ? 90 : 60);
  const tableX = MARGIN;
  const tableW = contentWidth;
  const rowH = 22;
  const labelX = tableX + 12;
  const valueX = tableX + tableW - 12;

  page.drawRectangle({
    x: tableX,
    y: y - 6,
    width: tableW,
    height: rowH,
    color: rgb(0.97, 0.98, 0.99),
  });
  drawText("Net Quote Amount (ex-GST)", labelX, y, 9, helvetica, darkColor);
  const netStr = fmt(netAmount);
  const netW = helvetica.widthOfTextAtSize(netStr, 9);
  drawText(netStr, valueX - netW, y, 9, helvetica, darkColor);
  y -= rowH;

  page.drawRectangle({
    x: tableX,
    y: y - 6,
    width: tableW,
    height: rowH,
    color: white,
  });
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

  page.drawRectangle({
    x: tableX,
    y: y - 6,
    width: tableW,
    height: rowH + 4,
    color: rgb(0.94, 0.99, 0.96),
  });
  page.drawRectangle({
    x: tableX,
    y: y - 6,
    width: 3,
    height: rowH + 4,
    color: emerald,
  });
  drawText("Total Contract Value", labelX, y, 10, helveticaBold, darkColor);
  const totalStr = fmt(grossAmount);
  const totalW = helveticaBold.widthOfTextAtSize(totalStr, 11);
  drawText(totalStr, valueX - totalW, y, 11, helveticaBold, emerald);
  y -= rowH + 6;

  if (subGstRegistered && isGstInclusive) {
    drawText(
      "Quoted amount was GST-inclusive. Breakdown shown for reference.",
      labelX,
      y,
      7.5,
      helvetica,
      grayColor
    );
    y -= 12;
  } else if (subGstRegistered) {
    drawText(
      "Quoted amount was ex-GST. GST has been added above.",
      labelX,
      y,
      7.5,
      helvetica,
      grayColor
    );
    y -= 12;
  }

  drawFieldPair(
    "Quote Validity",
    `Valid for ${validityDays} days from ${bidDate.toLocaleDateString("en-AU", {
      dateStyle: "long",
      timeZone: "Australia/Sydney",
    })}`
  );
  y -= 4;
  checkNewPage(14);
  const paymentNote = isHourly
    ? "Payments are subject to Builder-approved weekly timesheets. Final amounts are calculated based on actual hours worked at the agreed hourly rate."
    : "Payment milestones become payable only upon Builder approval within the Platform.";
  drawText(paymentNote, MARGIN + 10, y, 8, helvetica, grayColor);
  if (isHourly) {
    y -= 10;
    drawText("", MARGIN, y, 1, helvetica, grayColor);
  }
  y -= 16;

  // ── 5. PAYMENT MILESTONES ──
  if (milestonesData.length > 0) {
    drawSectionHeader("5. PAYMENT MILESTONES");

    const msCol1 = MARGIN + 6;
    const msCol2 = MARGIN + 22;
    const msColExGst = PAGE_WIDTH - MARGIN - 180;
    const msColGst = PAGE_WIDTH - MARGIN - 120;
    const msColIncGst = PAGE_WIDTH - MARGIN - 60;

    page.drawRectangle({
      x: MARGIN,
      y: y - 4,
      width: contentWidth,
      height: 18,
      color: rgb(0.96, 0.97, 0.98),
    });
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
        page.drawRectangle({
          x: MARGIN,
          y: y - 5,
          width: contentWidth,
          height: 18,
          color: rgb(0.98, 0.99, 0.99),
        });
      }
      drawText(`${i + 1}`, msCol1, y, 9, helvetica, grayColor);
      const titleText = m.title || `Milestone ${i + 1}`;
      drawText(titleText.substring(0, 45), msCol2, y, 9, helvetica, darkColor);
      const amount = Number(m.amount);

      let msNet: number, msGst: number, msGross: number;
      if (subGstRegistered) {
        if (isGstInclusive) {
          msGross = amount;
          msNet = Math.round((amount / 1.1) * 100) / 100;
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
        const descLines = wrapText(
          m.description,
          msColExGst - msCol2 - 10,
          8
        );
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
      drawText(gstMsNote, MARGIN + 20, y, 8, helvetica, grayColor);
    }
    y -= 20;
  }

  // ── 6. COMPLIANCE & TIMING ──
  drawSectionHeader("6. COMPLIANCE & TIMING");

  const hasPL =
    bid.bid_insurance_public_liability ??
    subProfile?.insurance_public_liability ??
    false;
  const hasWC =
    bid.bid_insurance_workers_comp ??
    subProfile?.insurance_workers_comp ??
    false;
  const hasPIInsurance = subProfile?.pi_insurance_held ?? false;

  drawText("Insurance Declaration:", MARGIN, y, 9, helveticaBold, grayColor);
  y -= 14;
  drawFieldPair(
    "Public Liability",
    hasPL ? "Declared current by Subcontractor" : "Not applicable / Not declared"
  );
  drawFieldPair(
    "Workers Compensation",
    hasWC ? "Declared current by Subcontractor" : "Not applicable / Not declared"
  );
  drawFieldPair(
    "Professional Indemnity",
    hasPIInsurance
      ? "Declared current by Subcontractor"
      : "Not held / Not declared"
  );
  if (subProfile?.insurance_provider)
    drawFieldPair("PL Insurer", subProfile.insurance_provider);
  if (subProfile?.insurance_expiry)
    drawFieldPair("PL Insurance Expiry", subProfile.insurance_expiry);
  if (hasPIInsurance && subProfile?.pi_insurance_provider)
    drawFieldPair("PI Insurer", subProfile.pi_insurance_provider);
  if (hasPIInsurance && subProfile?.pi_insurance_expiry)
    drawFieldPair("PI Insurance Expiry", subProfile.pi_insurance_expiry);
  if (job.insurance_required) {
    drawText(
      "Note: This job requires current insurance.",
      MARGIN + 10,
      y,
      8,
      helvetica,
      grayColor
    );
    y -= 14;
  }
  drawText(
    "Note: PI insurance is mandatory for NSW registered building practitioners from 1 July 2026.",
    MARGIN + 10,
    y,
    7,
    helvetica,
    grayColor
  );
  y -= 14;
  checkNewPage(14);
  drawText(
    "BuildMatch does not independently verify insurance policies. Users are responsible for ensuring",
    MARGIN + 10,
    y,
    8,
    helvetica,
    grayColor
  );
  y -= 11;
  drawText(
    "appropriate coverage.",
    MARGIN + 10,
    y,
    8,
    helvetica,
    grayColor
  );
  y -= 14;

  if (job.start_date) drawFieldPair("Est. Start Date", job.start_date);
  if (bid.estimated_days)
    drawFieldPair("Est. Duration", `${bid.estimated_days} days`);
  if (bid.pricing_type === "hourly" && bid.estimated_hours) {
    const durationLabel =
      bid.duration_type === "weeks"
        ? "weeks"
        : bid.duration_type === "days"
          ? "days"
          : "hours";
    drawFieldPair(
      "Est. Duration",
      `${bid.estimated_hours} ${durationLabel}`
    );
  }
  if (job.urgency) drawFieldPair("Urgency", job.urgency);
  y -= 8;

  // ── 7. ATTACHMENTS & REFERENCES ──
  drawSectionHeader("7. ATTACHMENTS & REFERENCES");

  const attachments: string[] = [];
  if ((bid as { swms_url?: string }).swms_url)
    attachments.push("SWMS / Compliance Document");
  if (job.images?.length)
    attachments.push(
      `${job.images.length} job photo(s)/document(s) attached`
    );

  if (attachments.length > 0) {
    for (const att of attachments) {
      checkNewPage(14);
      drawText(`• ${att}`, MARGIN + 10, y, 9, helvetica, darkColor);
      y -= 14;
    }
  } else {
    drawText(
      "No additional documents attached.",
      MARGIN + 10,
      y,
      9,
      helvetica,
      grayColor
    );
    y -= 14;
  }
  y -= 8;

  // ── 8. DIGITAL EXECUTION ──
  drawSectionHeader("8. DIGITAL EXECUTION");

  const isAccepted =
    job.status === "in_progress" ||
    job.status === "completed" ||
    bid.status === "accepted";
  const bidSubmitted =
    bid.status === "pending" ||
    bid.status === "accepted" ||
    bid.status === "rejected";

  if (isAccepted) {
    drawText(
      "This contract was digitally executed by the following parties:",
      MARGIN,
      y,
      9,
      helvetica,
      grayColor
    );
  } else if (bidSubmitted) {
    drawText(
      "This contract has been executed by the Subcontractor and is pending Builder acceptance.",
      MARGIN,
      y,
      9,
      helvetica,
      grayColor
    );
  } else {
    drawText(
      "This contract has not yet been fully executed.",
      MARGIN,
      y,
      9,
      helvetica,
      grayColor
    );
  }
  y -= 20;

  drawText("Subcontractor:", MARGIN, y, 9, helveticaBold, grayColor);
  y -= 14;
  drawText(
    `Name: ${subcontractor?.full_name || "—"}`,
    MARGIN + 10,
    y,
    9,
    helvetica,
    darkColor
  );
  y -= 13;
  if (bidSubmitted || isAccepted) {
    const subSignedDate = new Date(bid.created_at).toLocaleString("en-AU", {
      dateStyle: "full",
      timeStyle: "short",
      timeZone: "Australia/Sydney",
    });
    drawText(
      `Signed at: ${subSignedDate} AEST`,
      MARGIN + 10,
      y,
      9,
      helvetica,
      darkColor
    );
    y -= 13;
    if (bid.submission_ip_address) {
      drawText(
        `IP Address: ${bid.submission_ip_address}`,
        MARGIN + 10,
        y,
        9,
        helvetica,
        darkColor
      );
      y -= 13;
    }
    drawText(`Action: Bid Submission`, MARGIN + 10, y, 9, helvetica, darkColor);
  } else {
    drawText(
      `Status: DRAFT - PENDING SUBMISSION`,
      MARGIN + 10,
      y,
      9,
      helveticaBold,
      rgb(0.85, 0.55, 0.0)
    );
  }
  y -= 20;

  drawText("Builder:", MARGIN, y, 9, helveticaBold, grayColor);
  y -= 14;
  drawText(
    `Name: ${builder?.full_name || "—"}`,
    MARGIN + 10,
    y,
    9,
    helvetica,
    darkColor
  );
  y -= 13;
  if (isAccepted) {
    drawText(
      `Signed at: ${formattedDate} AEST`,
      MARGIN + 10,
      y,
      9,
      helvetica,
      darkColor
    );
    y -= 13;
    if (acceptance_ip_address) {
      drawText(
        `IP Address: ${acceptance_ip_address}`,
        MARGIN + 10,
        y,
        9,
        helvetica,
        darkColor
      );
      y -= 13;
    }
    drawText(`Action: Quote Acceptance`, MARGIN + 10, y, 9, helvetica, darkColor);
  } else {
    drawText(
      `Status: PENDING ACCEPTANCE`,
      MARGIN + 10,
      y,
      9,
      helveticaBold,
      rgb(0.85, 0.55, 0.0)
    );
  }
  y -= 24;

  checkNewPage(40);
  drawText("Terms Agreement:", MARGIN, y, 9, helveticaBold, grayColor);
  y -= 14;
  drawText(
    "Electronic signatures are legally binding under the Electronic Transactions Act 1999 (Cth).",
    MARGIN + 10,
    y,
    8,
    helvetica,
    grayColor
  );
  y -= 12;
  drawText(
    "Both parties agreed to the BuildMatch Master Terms of Service at the time of signup.",
    MARGIN + 10,
    y,
    8,
    helvetica,
    grayColor
  );
  y -= 12;
  drawText(
    "All payments relating to this contract must be processed exclusively through the BuildMatch Platform",
    MARGIN + 10,
    y,
    8,
    helvetica,
    grayColor
  );
  y -= 11;
  drawText(
    "in accordance with the Master Terms of Service.",
    MARGIN + 10,
    y,
    8,
    helvetica,
    grayColor
  );
  y -= 12;
  drawText(
    "BuildMatch is not a party to this agreement and bears no responsibility for performance of the works.",
    MARGIN + 10,
    y,
    8,
    helvetica,
    grayColor
  );
  y -= 20;

  // ── Footer ──
  checkNewPage(100);
  y -= 4;

  const footerBoxHeight = 76;
  page.drawRectangle({
    x: MARGIN,
    y: y - footerBoxHeight,
    width: contentWidth,
    height: footerBoxHeight,
    color: rgb(0.97, 0.98, 0.99),
  });
  page.drawRectangle({
    x: MARGIN,
    y: y,
    width: contentWidth,
    height: 2,
    color: emerald,
  });
  y -= 14;

  drawText(
    "This document is a legally binding agreement facilitated by BuildMatch Pty Ltd (ABN: 99 679 615 558).",
    MARGIN + 10,
    y,
    7.5,
    helveticaBold,
    darkColor
  );
  y -= 12;
  drawText(
    "All payments relating to this agreement must be processed via the BuildMatch platform in accordance",
    MARGIN + 10,
    y,
    7.5,
    helvetica,
    grayColor
  );
  y -= 10;
  drawText(
    "with the Terms of Service.",
    MARGIN + 10,
    y,
    7.5,
    helvetica,
    grayColor
  );
  y -= 14;
  drawText(
    "Scope, pricing, or milestones can only be changed via a formal Variation request through BuildMatch.",
    MARGIN + 10,
    y,
    7.5,
    helvetica,
    grayColor
  );
  y -= 12;
  drawText(
    `${contractRef}  |  Generated: ${new Date().toLocaleString("en-AU", { timeZone: "Australia/Sydney" })} AEST`,
    MARGIN + 10,
    y,
    7,
    helvetica,
    grayColor
  );

  // ── LEGAL ANNEX (SOPA) ──
  page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  y = PAGE_HEIGHT - MARGIN;

  page.drawRectangle({
    x: 0,
    y: PAGE_HEIGHT - 28,
    width: PAGE_WIDTH,
    height: 28,
    color: emerald,
  });
  drawText(contractRef, MARGIN, PAGE_HEIGHT - 20, 8, helvetica, white);
  drawText(
    "Legal Annex",
    PAGE_WIDTH - MARGIN - 60,
    PAGE_HEIGHT - 20,
    8,
    helvetica,
    rgb(0.85, 1, 0.93)
  );
  y = PAGE_HEIGHT - 50;

  const annexTitle = "LEGAL ANNEX: SECURITY OF PAYMENT NOTICE";
  const annexTitleWidth = helveticaBold.widthOfTextAtSize(annexTitle, 13);
  drawText(
    annexTitle,
    (PAGE_WIDTH - annexTitleWidth) / 2,
    y,
    13,
    helveticaBold,
    darkColor
  );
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
    } else if (
      line === "IMPORTANT NOTICE: SECURITY OF PAYMENT" ||
      line === "KEY RIGHTS AND OBLIGATIONS:"
    ) {
      drawText(line, MARGIN, y, 9.5, helveticaBold, darkColor);
      y -= 14;
    } else if (line.startsWith("  - ")) {
      const stateCode = line.substring(4, 7).trim();
      const isCurrentState = stateCode === jobState;
      drawText(
        line,
        MARGIN + 10,
        y,
        8.5,
        helvetica,
        isCurrentState ? emerald : darkColor
      );
      if (isCurrentState) {
        drawText(
          " (this contract)",
          MARGIN + 10 + helvetica.widthOfTextAtSize(line, 8.5),
          y,
          8.5,
          helveticaBold,
          emerald
        );
      }
      y -= 13;
    } else if (line.match(/^[0-9]\./)) {
      drawText(line, MARGIN, y, 9, helveticaBold, darkColor);
      y -= 13;
    } else {
      drawText(line, MARGIN, y, 9, helvetica, darkColor);
      y -= 13;
    }
  }

  y -= 10;
  checkNewPage(120);
  drawText(
    "SECURITY OF PAYMENT GUIDE & INFORMATION STATEMENT:",
    MARGIN,
    y,
    9.5,
    helveticaBold,
    darkColor
  );
  y -= 16;

  drawText(
    "Under NSW law, it is mandatory to provide the Security of Payment Information Statement",
    MARGIN,
    y,
    9,
    helvetica,
    darkColor
  );
  y -= 13;
  drawText(
    "with every construction contract.",
    MARGIN,
    y,
    9,
    helvetica,
    darkColor
  );
  y -= 18;

  const nswUrl =
    "https://www.nsw.gov.au/housing-and-construction/compliance-and-regulation/security-of-payment/about";
  drawText("NSW:", MARGIN, y, 9, helveticaBold, darkColor);
  const nswLinkText =
    "Access the NSW Fair Trading Security of Payment Guide here.";
  const nswLinkX = MARGIN + helveticaBold.widthOfTextAtSize("NSW: ", 9);
  const nswLinkWidth = helvetica.widthOfTextAtSize(nswLinkText, 9);
  drawText(nswLinkText, nswLinkX, y, 9, helvetica, rgb(0.0, 0.35, 0.75));

  // Add clickable link annotation (uses pdf-lib internal API)
  const docWithContext = pdfDoc as unknown as {
    context: { obj: (o: object) => unknown; register: (r: unknown) => unknown };
  };
  const pageWithNode = page as unknown as {
    node: {
      get: (n: ReturnType<typeof PDFName.of>) => unknown;
      set: (n: ReturnType<typeof PDFName.of>, v: unknown) => void;
    };
  };
  const nswAnnot = docWithContext.context.obj({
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
  const existingAnnots = pageWithNode.node.get(PDFName.of("Annots"));
  const ctx = docWithContext.context;
  if (existingAnnots && Array.isArray(existingAnnots)) {
    (existingAnnots as unknown[]).push(ctx.register(nswAnnot));
  } else {
    pageWithNode.node.set(
      PDFName.of("Annots"),
      ctx.obj([ctx.register(nswAnnot)])
    );
  }
  y -= 18;

  drawText(
    "By executing this contract, the Builder acknowledges they have been provided with, and have had",
    MARGIN,
    y,
    9,
    helvetica,
    darkColor
  );
  y -= 13;
  drawText(
    "the opportunity to review, the relevant State Security of Payment Guide linked above.",
    MARGIN,
    y,
    9,
    helvetica,
    darkColor
  );
  y -= 18;

  drawText(
    "Failure to include the required guide may result in penalties under State legislation.",
    MARGIN,
    y,
    9,
    helvetica,
    darkColor
  );
  y -= 13;
  drawText(
    "In NSW, fines may exceed $8,800 per offence.",
    MARGIN,
    y,
    9,
    helvetica,
    darkColor
  );
  y -= 20;

  drawText("DISCLAIMER:", MARGIN, y, 9.5, helveticaBold, darkColor);
  y -= 14;
  drawText(
    "BuildMatch provides this notice for informational purposes only and does not provide legal",
    MARGIN,
    y,
    9,
    helvetica,
    darkColor
  );
  y -= 13;
  drawText(
    "advice. Both parties should seek independent legal advice regarding their rights and",
    MARGIN,
    y,
    9,
    helvetica,
    darkColor
  );
  y -= 13;
  drawText(
    "obligations under the applicable Security of Payment legislation.",
    MARGIN,
    y,
    9,
    helvetica,
    darkColor
  );

  y -= 16;
  checkNewPage(30);
  page.drawRectangle({
    x: MARGIN,
    y: y - 24,
    width: contentWidth,
    height: 28,
    color: rgb(0.97, 0.98, 0.99),
  });
  page.drawRectangle({
    x: MARGIN,
    y: y + 4,
    width: contentWidth,
    height: 2,
    color: emerald,
  });
  drawText(
    `This Legal Annex forms part of Contract ${contractRef} and is provided in accordance with Australian construction law.`,
    MARGIN + 10,
    y - 10,
    8,
    helvetica,
    grayColor
  );

  const allPages = pdfDoc.getPages();
  for (const p of allPages) {
    p.drawRectangle({
      x: 0,
      y: 0,
      width: PAGE_WIDTH,
      height: 6,
      color: emerald,
    });
  }

  const pdfBytes = await pdfDoc.save();
  return new Uint8Array(pdfBytes);
}
