import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
	PDFDocument,
	type PDFFont,
	type RGB,
	rgb,
	StandardFonts,
} from "pdf-lib";

const BUCKET_NAME = "contract-documents";
const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 50;

interface GenerateVariationAddendumParams {
	admin: SupabaseClient;
	variationId: string;
	jobId: string;
}

export async function generateVariationAddendum({
	admin,
	variationId,
	jobId,
}: GenerateVariationAddendumParams) {
	let uploadedFilePath: string | null = null;

	try {
		const { data: variation, error: varError } = await admin
			.from("job_variations")
			.select(
				"*, requester:profiles!job_variations_requested_by_fkey(full_name, company_name), milestone:job_milestones!job_variations_milestone_id_fkey(id, title, amount)",
			)
			.eq("id", variationId)
			.single();

		if (varError || !variation) {
			throw new Error("Variation not found");
		}

		if (variation.status !== "approved") {
			throw new Error("Variation must be approved before generating addendum");
		}

		const { data: job, error: jobError } = await admin
			.from("jobs")
			.select("*")
			.eq("id", jobId)
			.single();

		if (jobError || !job) {
			throw new Error("Job not found");
		}

		const contractDocId = `variation-${variationId}`;
		const { data: existingAssignment } = await admin
			.from("job_document_assignments")
			.select("document_url")
			.eq("job_id", jobId)
			.eq("document_id", contractDocId)
			.maybeSingle();

		if (existingAssignment) {
			const { data: approvedForLabel } = await admin
				.from("job_variations")
				.select("id, reviewed_at")
				.eq("job_id", jobId)
				.eq("status", "approved")
				.order("reviewed_at", { ascending: true });

			const idx = (approvedForLabel || []).findIndex(
				(v: { id: string }) => v.id === variationId,
			);
			const num = idx >= 0 ? idx + 1 : approvedForLabel?.length || 1;
			const addendumLabel = `Contract Addendum ${String(num).padStart(2, "0")}`;

			return {
				success: true,
				document_url: existingAssignment.document_url,
				addendum_label: addendumLabel,
			};
		}

		const { data: bid } = await admin
			.from("bids")
			.select(
				"*, subcontractor:profiles!bids_subcontractor_id_fkey(id, full_name, company_name, abn)",
			)
			.eq("job_id", jobId)
			.eq("status", "accepted")
			.single();

		const { data: builder } = await admin
			.from("profiles")
			.select(
				"id, full_name, company_name, abn, builder_license_number, company_logo_url",
			)
			.eq("id", job.builder_id)
			.single();

		const { data: subProfile } = await admin
			.from("subcontractor_profiles")
			.select("is_gst_registered")
			.eq("profile_id", bid?.subcontractor_id)
			.single();

		const subGstRegistered = subProfile?.is_gst_registered ?? false;
		const isGstInclusive = bid?.is_gst_inclusive ?? true;

		let reviewerProfile: any = null;
		if (variation.reviewed_by) {
			const { data: rp } = await admin
				.from("profiles")
				.select("full_name, company_name")
				.eq("id", variation.reviewed_by)
				.single();
			reviewerProfile = rp;
		}

		const { data: approvedVariations } = await admin
			.from("job_variations")
			.select("id, reviewed_at")
			.eq("job_id", jobId)
			.eq("status", "approved")
			.order("reviewed_at", { ascending: true });

		const variationIndex = (approvedVariations || []).findIndex(
			(v: { id: string }) => v.id === variationId,
		);
		const addendumNumber =
			variationIndex >= 0
				? variationIndex + 1
				: approvedVariations?.length || 1;
		const addendumLabel = `Contract Addendum ${String(addendumNumber).padStart(2, "0")}`;

		const { data: originalContract } = await admin
			.from("job_document_assignments")
			.select("assigned_at, document_id")
			.eq("job_id", jobId)
			.eq("document_type", "contract")
			.not("document_id", "like", "variation-%")
			.order("assigned_at", { ascending: true })
			.limit(1);

		const originalContractDate = originalContract?.[0]?.assigned_at
			? new Date(originalContract[0].assigned_at).toLocaleString("en-AU", {
					dateStyle: "medium",
					timeZone: "Australia/Sydney",
				})
			: "N/A";

		function calcGst(amount: number) {
			if (!subGstRegistered) return { net: amount, gst: 0, gross: amount };
			if (isGstInclusive) {
				const net = Math.round((amount / 1.1) * 100) / 100;
				const gst = Math.round((amount - net) * 100) / 100;
				return { net, gst, gross: amount };
			}
			const gst = Math.round(amount * 0.1 * 100) / 100;
			return { net: amount, gst, gross: amount + gst };
		}

		const originalTotal = bid
			? bid.pricing_type === "cost_plus" && bid.margin_percent != null
				? (bid.amount ?? 0) * (1 + (bid.margin_percent ?? 0) / 100)
				: (bid.amount ?? 0)
			: 0;
		const originalGst = calcGst(originalTotal);
		const previousVariationTotal =
			(job.variation_total || 0) - (variation.amount_change || 0);
		const previousVarGst = calcGst(previousVariationTotal);
		const currentVariationAmount = variation.amount_change || 0;
		const currentVarGst = calcGst(currentVariationAmount);
		const newAdjustedTotal = originalTotal + (job.variation_total || 0);
		const newAdjustedGst = calcGst(newAdjustedTotal);

		const pdfDoc = await PDFDocument.create();
		const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
		const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

		const contentWidth = PAGE_WIDTH - MARGIN * 2;
		let page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
		let y = PAGE_HEIGHT - MARGIN;

		const darkColor = rgb(0.12, 0.16, 0.22);
		const grayColor = rgb(0.37, 0.42, 0.49);
		const accentColor = rgb(0.02, 0.73, 0.51);
		const lightGray = rgb(0.93, 0.94, 0.95);
		const white = rgb(1, 1, 1);

		const contractId = `BM-${jobId.substring(0, 8).toUpperCase()}`;

		function sanitizeText(text: string) {
			return text
				.replace(/[\r\n]+/g, " ")
				.replace(/[^\x20-\x7e\xa0-\xff]/gi, "");
		}

		function drawText(
			text: string,
			x: number,
			yPos: number,
			size: number,
			font: PDFFont = helvetica,
			color: RGB = darkColor,
		) {
			page.drawText(sanitizeText(text), { x, y: yPos, size, font, color });
		}

		function drawLine(yPos: number, color = lightGray) {
			page.drawLine({
				start: { x: MARGIN, y: yPos },
				end: { x: PAGE_WIDTH - MARGIN, y: yPos },
				thickness: 0.5,
				color,
			});
		}

		function checkNewPage(needed: number) {
			if (y - needed < MARGIN + 80) {
				drawFooter();
				page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
				y = PAGE_HEIGHT - MARGIN;
				page.drawRectangle({
					x: 0,
					y: PAGE_HEIGHT - 30,
					width: PAGE_WIDTH,
					height: 30,
					color: accentColor,
				});
				drawText(
					`${addendumLabel} — ${contractId}`,
					MARGIN,
					PAGE_HEIGHT - 20,
					8,
					helvetica,
					white,
				);
				y = PAGE_HEIGHT - 50;
			}
		}

		function wrapText(
			text: string,
			maxWidth: number,
			fontSize: number,
			font: PDFFont = helvetica,
		): string[] {
			const words = sanitizeText(text).split(" ").filter(Boolean);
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
			page.drawRectangle({
				x: MARGIN,
				y: y - 2,
				width: 3,
				height: 14,
				color: accentColor,
			});
			drawText(title, MARGIN + 10, y, 11, helveticaBold, darkColor);
			y -= 18;
			drawLine(y);
			y -= 14;
		}

		function drawFooter() {
			const footerY = MARGIN + 46;
			page.drawRectangle({
				x: MARGIN,
				y: footerY - 6,
				width: contentWidth,
				height: 50,
				color: rgb(0.97, 0.98, 0.99),
			});
			page.drawRectangle({
				x: MARGIN,
				y: footerY - 6,
				width: contentWidth,
				height: 2,
				color: accentColor,
			});
			drawText(
				"This document is a legally binding agreement facilitated by BuildMatch Pty Ltd (ABN: 99 679 615 558).",
				MARGIN + 8,
				footerY + 30,
				7,
				helveticaBold,
				darkColor,
			);
			drawText(
				"All payments relating to this agreement must be processed via the BuildMatch platform in accordance with the Terms of Service.",
				MARGIN + 8,
				footerY + 19,
				7,
				helvetica,
				grayColor,
			);
			drawText(
				"This Addendum was created after both parties approved the variation through BuildMatch. It amends the original Scope of Works and/or Price as specified above.",
				MARGIN + 8,
				footerY + 8,
				6.5,
				helvetica,
				grayColor,
			);
			drawText(
				"All other terms, conditions, insurance requirements, and warranties of the original Subcontract Agreement remain in full force and effect.",
				MARGIN + 8,
				footerY,
				6.5,
				helvetica,
				grayColor,
			);
			page.drawRectangle({
				x: 0,
				y: 0,
				width: PAGE_WIDTH,
				height: 6,
				color: accentColor,
			});
		}

		const fmt = (v: number) =>
			`$${v.toLocaleString("en-AU", {
				minimumFractionDigits: 2,
				maximumFractionDigits: 2,
			})}`;

		page.drawRectangle({
			x: 0,
			y: PAGE_HEIGHT - 80,
			width: PAGE_WIDTH,
			height: 80,
			color: accentColor,
		});

		let logoDrawn = false;
		if (builder?.company_logo_url) {
			try {
				const logoResponse = await fetch(builder.company_logo_url);
				if (logoResponse.ok) {
					const logoBytes = new Uint8Array(await logoResponse.arrayBuffer());
					const contentType = logoResponse.headers.get("content-type") || "";
					const logoImage = contentType.includes("png")
						? await pdfDoc.embedPng(logoBytes)
						: await pdfDoc.embedJpg(logoBytes);
					const scale = Math.min(40 / logoImage.height, 120 / logoImage.width);
					const logoW = logoImage.width * scale;
					const logoH = logoImage.height * scale;
					page.drawImage(logoImage, {
						x: MARGIN,
						y: PAGE_HEIGHT - 20 - logoH,
						width: logoW,
						height: logoH,
					});
					logoDrawn = true;
				}
			} catch {
				// Fall back to text branding.
			}
		}

		if (!logoDrawn) {
			drawText(
				builder?.company_name || builder?.full_name || "Builder",
				MARGIN,
				PAGE_HEIGHT - 40,
				14,
				helveticaBold,
				white,
			);
		}

		const rightX = PAGE_WIDTH - MARGIN;
		const bmText = "BuildMatch — Platform Verified";
		const bmWidth = helveticaBold.widthOfTextAtSize(bmText, 9);
		drawText(
			bmText,
			rightX - bmWidth,
			PAGE_HEIGHT - 30,
			9,
			helveticaBold,
			white,
		);

		const refLine1 = `Contract: ${contractId}`;
		const refW1 = helvetica.widthOfTextAtSize(refLine1, 7.5);
		drawText(
			refLine1,
			rightX - refW1,
			PAGE_HEIGHT - 44,
			7.5,
			helvetica,
			rgb(0.85, 1, 0.93),
		);

		const approvedDate = variation.reviewed_at
			? new Date(variation.reviewed_at).toLocaleString("en-AU", {
					dateStyle: "medium",
					timeStyle: "short",
					timeZone: "Australia/Sydney",
				})
			: new Date().toLocaleString("en-AU", {
					dateStyle: "medium",
					timeStyle: "short",
					timeZone: "Australia/Sydney",
				});
		const refLine2 = `Executed: ${approvedDate} AEST`;
		const refW2 = helvetica.widthOfTextAtSize(refLine2, 7.5);
		drawText(
			refLine2,
			rightX - refW2,
			PAGE_HEIGHT - 56,
			7.5,
			helvetica,
			rgb(0.85, 1, 0.93),
		);

		y = PAGE_HEIGHT - 100;

		const docTitle = `${addendumLabel.toUpperCase()} — VARIATION: ${variation.title.toUpperCase()}`;
		const titleLines = wrapText(docTitle, contentWidth, 14, helveticaBold);
		for (const line of titleLines) {
			const tw = helveticaBold.widthOfTextAtSize(line, 14);
			drawText(
				line,
				MARGIN + (contentWidth - tw) / 2,
				y,
				14,
				helveticaBold,
				darkColor,
			);
			y -= 18;
		}
		y -= 4;

		const projectLine = `${job.title || "Subcontract Agreement"} — ${job.location || ""}`;
		const plLines = wrapText(projectLine, contentWidth, 10, helvetica);
		for (const line of plLines) {
			const tw = helvetica.widthOfTextAtSize(line, 10);
			drawText(
				line,
				MARGIN + (contentWidth - tw) / 2,
				y,
				10,
				helvetica,
				grayColor,
			);
			y -= 14;
		}

		const executedLine = `Created after both parties approved via the BuildMatch Platform on ${approvedDate} AEST`;
		const elW = helvetica.widthOfTextAtSize(executedLine, 9);
		drawText(
			executedLine,
			MARGIN + (contentWidth - elW) / 2,
			y,
			9,
			helvetica,
			grayColor,
		);
		y -= 22;

		page.drawRectangle({
			x: MARGIN,
			y: y - 4,
			width: contentWidth,
			height: 22,
			color: rgb(0.96, 0.97, 0.98),
		});
		page.drawRectangle({
			x: MARGIN,
			y: y - 4,
			width: 3,
			height: 22,
			color: accentColor,
		});
		drawText(
			`This is an Addendum to Subcontract Agreement #${contractId} dated ${originalContractDate}.`,
			MARGIN + 10,
			y + 4,
			8.5,
			helveticaBold,
			darkColor,
		);
		y -= 30;

		drawSectionHeader("PARTIES");
		if (builder) {
			drawText("Builder:", MARGIN, y, 9, helveticaBold, grayColor);
			drawText(
				builder.company_name || builder.full_name || "—",
				MARGIN + 90,
				y,
				9,
				helvetica,
				darkColor,
			);
			if (builder.abn) {
				drawText(
					`ABN: ${builder.abn}`,
					MARGIN + 320,
					y,
					8,
					helvetica,
					grayColor,
				);
			}
			y -= 14;
		}
		if (bid?.subcontractor) {
			const sub = bid.subcontractor as any;
			drawText("Subcontractor:", MARGIN, y, 9, helveticaBold, grayColor);
			drawText(
				sub.company_name || sub.full_name || "—",
				MARGIN + 90,
				y,
				9,
				helvetica,
				darkColor,
			);
			if (sub.abn) {
				drawText(`ABN: ${sub.abn}`, MARGIN + 320, y, 8, helvetica, grayColor);
			}
			y -= 14;
		}
		y -= 10;

		drawSectionHeader("VARIATION DETAILS");
		const variationTypeLabels: Record<string, string> = {
			scope_increase: "Scope Increase",
			scope_decrease: "Scope Decrease",
			timeline_extension: "Timeline Extension",
			timeline_reduction: "Timeline Reduction",
			material_change: "Material/Specification Change",
			other: "Other",
		};

		const detailRows: [string, string][] = [
			[
				"Type:",
				variationTypeLabels[variation.variation_type] ||
					variation.variation_type,
			],
			["Title:", variation.title],
			[
				"Requested By:",
				(variation.requester as any)?.company_name ||
					(variation.requester as any)?.full_name ||
					"—",
			],
			[
				"Requested On:",
				new Date(variation.created_at).toLocaleString("en-AU", {
					dateStyle: "medium",
					timeZone: "Australia/Sydney",
				}),
			],
		];

		for (const [label, value] of detailRows) {
			drawText(label, MARGIN, y, 9, helveticaBold, grayColor);
			drawText(value, MARGIN + 100, y, 9, helvetica, darkColor);
			y -= 14;
		}
		y -= 6;

		drawText("Description:", MARGIN, y, 9, helveticaBold, grayColor);
		y -= 14;
		const descLines = wrapText(variation.description, contentWidth - 10, 9);
		for (const line of descLines) {
			checkNewPage(14);
			drawText(line, MARGIN + 10, y, 9, helvetica, darkColor);
			y -= 13;
		}
		y -= 10;

		if (variation.days_change && variation.days_change !== 0) {
			drawText("Timeline Change:", MARGIN, y, 9, helveticaBold, grayColor);
			const daysLabel =
				variation.days_change > 0
					? `+${variation.days_change} days`
					: `${variation.days_change} days`;
			drawText(daysLabel, MARGIN + 100, y, 9, helvetica, darkColor);
			y -= 14;
		}

		if (variation.milestone) {
			const milestone = variation.milestone as any;
			drawText("Applied to Milestone:", MARGIN, y, 9, helveticaBold, grayColor);
			drawText(
				`${milestone.title} (${fmt(milestone.amount)})`,
				MARGIN + 130,
				y,
				9,
				helvetica,
				darkColor,
			);
			y -= 14;
		}
		y -= 8;

		checkNewPage(180);
		drawSectionHeader("FINANCIAL SUMMARY");

		const tableX = MARGIN;
		const tableW = contentWidth;
		const rowH = 22;
		const col1W = tableW * 0.4;
		const col2W = tableW * 0.2;
		const col3W = tableW * 0.2;
		const col4W = tableW * 0.2;
		const col2X = tableX + col1W;
		const col3X = col2X + col2W;
		const col4X = col3X + col3W;

		page.drawRectangle({
			x: tableX,
			y: y - rowH + 6,
			width: tableW,
			height: rowH,
			color: rgb(0.96, 0.97, 0.98),
		});
		drawText("Description", tableX + 8, y - 8, 8, helveticaBold, grayColor);
		drawText("Ex-GST", col2X + 8, y - 8, 8, helveticaBold, grayColor);
		if (subGstRegistered) {
			drawText("GST (10%)", col3X + 8, y - 8, 8, helveticaBold, grayColor);
			drawText("Inc-GST", col4X + 8, y - 8, 8, helveticaBold, grayColor);
		} else {
			drawText("Total", col3X + 8, y - 8, 8, helveticaBold, grayColor);
		}
		y -= rowH;

		const financialRows = [
			{ label: "Original Contract Value:", data: originalGst },
			{ label: "Previous Variations (Total):", data: previousVarGst },
			{
				label: "Current Variation Amount:",
				data: currentVarGst,
				valueColor:
					currentVariationAmount > 0
						? rgb(0.0, 0.5, 0.0)
						: currentVariationAmount < 0
							? rgb(0.8, 0.0, 0.0)
							: undefined,
			},
		];

		for (const [index, row] of financialRows.entries()) {
			if (index % 2 === 0) {
				page.drawRectangle({
					x: tableX,
					y: y - rowH + 6,
					width: tableW,
					height: rowH,
					color: rgb(0.99, 0.99, 1),
				});
			}
			const valueColor = row.valueColor || darkColor;
			drawText(row.label, tableX + 8, y - 8, 9, helvetica, darkColor);
			drawText(fmt(row.data.net), col2X + 8, y - 8, 9, helvetica, valueColor);
			if (subGstRegistered) {
				drawText(fmt(row.data.gst), col3X + 8, y - 8, 9, helvetica, valueColor);
				drawText(
					fmt(row.data.gross),
					col4X + 8,
					y - 8,
					9,
					helvetica,
					valueColor,
				);
			} else {
				drawText(
					fmt(row.data.gross),
					col3X + 8,
					y - 8,
					9,
					helvetica,
					valueColor,
				);
			}
			y -= rowH;
		}

		page.drawRectangle({
			x: tableX,
			y: y - rowH + 6,
			width: tableW,
			height: rowH,
			color: accentColor,
		});
		drawText(
			"New Adjusted Contract Value:",
			tableX + 8,
			y - 8,
			10,
			helveticaBold,
			white,
		);
		drawText(
			fmt(newAdjustedGst.net),
			col2X + 8,
			y - 8,
			9,
			helveticaBold,
			white,
		);
		if (subGstRegistered) {
			drawText(
				fmt(newAdjustedGst.gst),
				col3X + 8,
				y - 8,
				9,
				helveticaBold,
				white,
			);
			drawText(
				fmt(newAdjustedGst.gross),
				col4X + 8,
				y - 8,
				10,
				helveticaBold,
				white,
			);
		} else {
			drawText(
				fmt(newAdjustedGst.gross),
				col3X + 8,
				y - 8,
				10,
				helveticaBold,
				white,
			);
		}
		y -= rowH + 4;

		if (subGstRegistered) {
			drawText(
				isGstInclusive
					? "All amounts shown are based on GST-inclusive quoted values."
					: "GST has been calculated on ex-GST quoted values.",
				tableX + 8,
				y,
				7.5,
				helvetica,
				grayColor,
			);
			y -= 10;
		} else {
			drawText(
				"Subcontractor is not registered for GST. No GST applies.",
				tableX + 8,
				y,
				7.5,
				helvetica,
				grayColor,
			);
			y -= 10;
		}
		y -= 8;

		checkNewPage(60);
		drawSectionHeader("TWO-PARTY APPROVAL RECORD");
		drawText("Status:", MARGIN, y, 9, helveticaBold, grayColor);
		drawText(
			"Fully approved by both parties",
			MARGIN + 100,
			y,
			9,
			helveticaBold,
			rgb(0.0, 0.5, 0.0),
		);
		y -= 14;
		drawText("Approved At:", MARGIN, y, 9, helveticaBold, grayColor);
		drawText(`${approvedDate} AEST`, MARGIN + 100, y, 9, helvetica, darkColor);
		y -= 14;

		if (variation.review_notes) {
			drawText("Approver Notes:", MARGIN, y, 9, helveticaBold, grayColor);
			y -= 14;
			const noteLines = wrapText(variation.review_notes, contentWidth - 10, 9);
			for (const line of noteLines) {
				checkNewPage(14);
				drawText(line, MARGIN + 10, y, 9, helvetica, darkColor);
				y -= 13;
			}
		}
		y -= 16;

		checkNewPage(120);
		drawSectionHeader("DIGITAL EXECUTION");
		page.drawRectangle({
			x: MARGIN,
			y: y - 4,
			width: contentWidth,
			height: 50,
			color: rgb(0.97, 0.98, 0.99),
		});
		page.drawRectangle({
			x: MARGIN,
			y: y - 4,
			width: contentWidth,
			height: 2,
			color: accentColor,
		});

		const proposerName =
			(variation.requester as any)?.company_name ||
			(variation.requester as any)?.full_name ||
			"—";
		const proposedDate = new Date(variation.created_at).toLocaleString(
			"en-AU",
			{
				dateStyle: "medium",
				timeStyle: "short",
				timeZone: "Australia/Sydney",
			},
		);
		drawText(
			"Proposed & Signed By:",
			MARGIN + 8,
			y + 30,
			8,
			helveticaBold,
			grayColor,
		);
		drawText(proposerName, MARGIN + 90, y + 30, 8, helvetica, darkColor);
		drawText(
			`Date: ${proposedDate} AEST`,
			MARGIN + 280,
			y + 30,
			8,
			helvetica,
			grayColor,
		);
		if (variation.proposer_ip_address) {
			drawText(
				`IP: ${variation.proposer_ip_address}`,
				MARGIN + 420,
				y + 30,
				7,
				helvetica,
				grayColor,
			);
		}

		const acceptorName =
			reviewerProfile?.company_name || reviewerProfile?.full_name || "—";
		drawText(
			"Final Approved By:",
			MARGIN + 8,
			y + 16,
			8,
			helveticaBold,
			grayColor,
		);
		drawText(acceptorName, MARGIN + 90, y + 16, 8, helvetica, darkColor);
		drawText(
			`Date: ${approvedDate} AEST`,
			MARGIN + 280,
			y + 16,
			8,
			helvetica,
			grayColor,
		);
		if (variation.acceptor_ip_address) {
			drawText(
				`IP: ${variation.acceptor_ip_address}`,
				MARGIN + 420,
				y + 16,
				7,
				helvetica,
				grayColor,
			);
		}
		y -= 60;

		drawFooter();
		const pdfBytes = await pdfDoc.save();

		const { data: buckets } = await admin.storage.listBuckets();
		const bucketExists = buckets?.some(
			(b: { id: string }) => b.id === BUCKET_NAME,
		);
		if (!bucketExists) {
			const { error: createErr } = await admin.storage.createBucket(
				BUCKET_NAME,
				{
					public: true,
				},
			);
			if (createErr && !String(createErr.message).includes("already exists")) {
				throw new Error(`Bucket creation failed: ${createErr.message}`);
			}
		}

		const fileName = `addendum-${String(addendumNumber).padStart(2, "0")}-${jobId.substring(0, 8)}-${Date.now()}.pdf`;
		const filePath = `${jobId}/${fileName}`;
		uploadedFilePath = filePath;

		const { error: uploadError } = await admin.storage
			.from(BUCKET_NAME)
			.upload(filePath, pdfBytes, {
				contentType: "application/pdf",
				upsert: false,
			});

		if (uploadError) {
			throw new Error(`Upload failed: ${uploadError.message}`);
		}

		const { data: urlData } = admin.storage
			.from(BUCKET_NAME)
			.getPublicUrl(filePath);

		const documentUrl = urlData?.publicUrl || filePath;
		const executedDateShort = new Date(
			variation.reviewed_at || Date.now(),
		).toLocaleDateString("en-AU", {
			day: "2-digit",
			month: "short",
			year: "numeric",
			timeZone: "Australia/Sydney",
		});
		const contractDocName = `${addendumLabel} – ${variation.title} (${executedDateShort})`;

		const { error: assignmentError } = await admin
			.from("job_document_assignments")
			.insert({
				job_id: jobId,
				document_id: contractDocId,
				document_name: contractDocName,
				document_url: documentUrl,
				document_type: "contract",
				assigned_by: job.builder_id,
			});

		if (assignmentError) {
			throw new Error(`Document assignment failed: ${assignmentError.message}`);
		}

		return {
			success: true,
			document_url: documentUrl,
			file_path: filePath,
			addendum_label: addendumLabel,
		};
	} catch (error) {
		if (uploadedFilePath) {
			const { error: cleanupError } = await admin.storage
				.from(BUCKET_NAME)
				.remove([uploadedFilePath]);

			if (cleanupError) {
				console.error("Error cleaning up orphaned addendum PDF:", cleanupError);
			}
		}

		throw error;
	}
}
