import type { CSSProperties } from "react";
import {
	invoicePdfColors,
	invoicePdfFontSizes,
	invoicePdfSpacing,
} from "@/lib/invoices/invoice-pdf-styles";

export const pdfExportColors = {
	page: "#ffffff",
	text: "#000000",
	title: "#111827",
	body: "#374151",
	subtle: "#4b5563",
	muted: "#6b7280",
	borderStrong: "#d1d5db",
	border: "#e5e7eb",
	surface: "#f9fafb",
} as const;

/** Invoice PDF styling – exact match to reference. Use for invoice HTML-to-PDF. */
export const invoicePdfExportStyles = {
	root: {
		backgroundColor: invoicePdfColors.page,
		color: invoicePdfColors.body,
	} satisfies CSSProperties,
	title: {
		color: invoicePdfColors.title,
		fontSize: `${invoicePdfFontSizes.titleSize}px`,
		fontWeight: 700,
	} satisfies CSSProperties,
	invoiceNumber: {
		color: invoicePdfColors.muted,
		fontSize: `${invoicePdfFontSizes.invoiceNumberSize}px`,
	} satisfies CSSProperties,
	description: {
		color: invoicePdfColors.muted,
		fontSize: `${invoicePdfFontSizes.descriptionSize}px`,
	} satisfies CSSProperties,
	dateLabel: {
		color: invoicePdfColors.muted,
		fontSize: `${invoicePdfFontSizes.dateLabelSize}px`,
	} satisfies CSSProperties,
	dateValue: {
		color: invoicePdfColors.title,
		fontSize: `${invoicePdfFontSizes.dateValueSize}px`,
		fontWeight: 600,
	} satisfies CSSProperties,
	tableHeader: {
		backgroundColor: invoicePdfColors.tableHeaderBg,
		color: invoicePdfColors.title,
		fontSize: `${invoicePdfFontSizes.tableHeaderSize}px`,
		fontWeight: 700,
		padding: `${invoicePdfSpacing.tableHeaderPadding}px`,
		borderBottom: `${invoicePdfSpacing.dividerThickness}px solid ${invoicePdfColors.border}`,
	} satisfies CSSProperties,
	tableCell: {
		color: invoicePdfColors.body,
		fontSize: `${invoicePdfFontSizes.tableCellSize}px`,
		padding: `${invoicePdfSpacing.tableHeaderPadding}px`,
	} satisfies CSSProperties,
	totalsBlock: {
		width: `${invoicePdfSpacing.totalsBlockWidth}px`,
		marginLeft: "auto",
	} satisfies CSSProperties,
	totalsLabel: {
		color: invoicePdfColors.muted,
		fontSize: `${invoicePdfFontSizes.totalsLabelSize}px`,
	} satisfies CSSProperties,
	totalsValue: {
		color: invoicePdfColors.title,
		fontSize: `${invoicePdfFontSizes.totalsValueSize}px`,
	} satisfies CSSProperties,
	totalDueLabel: {
		color: invoicePdfColors.title,
		fontSize: `${invoicePdfFontSizes.totalDueSize}px`,
		fontWeight: 700,
		borderTop: `${invoicePdfSpacing.dividerThickness}px solid ${invoicePdfColors.totalsTotalDivider}`,
		paddingTop: invoicePdfSpacing.totalsDividerMargin,
		marginTop: invoicePdfSpacing.totalsDividerMargin,
	} satisfies CSSProperties,
	totalDueValue: {
		color: invoicePdfColors.title,
		fontSize: `${invoicePdfFontSizes.totalDueValueSize}px`,
		fontWeight: 700,
		borderTop: `${invoicePdfSpacing.dividerThickness}px solid ${invoicePdfColors.totalsTotalDivider}`,
		paddingTop: invoicePdfSpacing.totalsDividerMargin,
		marginTop: invoicePdfSpacing.totalsDividerMargin,
	} satisfies CSSProperties,
	divider: {
		borderBottom: `${invoicePdfSpacing.dividerThickness}px solid ${invoicePdfColors.border}`,
		marginBottom: invoicePdfSpacing.sectionGap,
	} satisfies CSSProperties,
} as const;

export const pdfExportStyles = {
	/**
	 * Positions the element off-screen without clipping it.
	 * Do NOT use Tailwind's `sr-only` for html2canvas targets — it clips to 1×1px,
	 * which causes html2canvas to capture only a tiny fragment.
	 */
	hidden: {
		position: "fixed",
		left: "-9999px",
		top: 0,
		width: "794px",
		pointerEvents: "none",
		zIndex: -1,
	} satisfies CSSProperties,
	root: {
		backgroundColor: pdfExportColors.page,
		color: pdfExportColors.text,
	} satisfies CSSProperties,
	title: {
		color: pdfExportColors.title,
	} satisfies CSSProperties,
	bodyText: {
		color: pdfExportColors.body,
	} satisfies CSSProperties,
	subtleText: {
		color: pdfExportColors.subtle,
	} satisfies CSSProperties,
	mutedText: {
		color: pdfExportColors.muted,
	} satisfies CSSProperties,
	headerBorder: {
		borderColor: pdfExportColors.borderStrong,
	} satisfies CSSProperties,
	rowBorder: {
		borderColor: pdfExportColors.border,
	} satisfies CSSProperties,
	panelBorder: {
		borderColor: pdfExportColors.border,
	} satisfies CSSProperties,
	panelSurface: {
		backgroundColor: pdfExportColors.surface,
	} satisfies CSSProperties,
} as const;

const COLOR_PROPERTIES = [
	"color",
	"backgroundColor",
	"borderTopColor",
	"borderRightColor",
	"borderBottomColor",
	"borderLeftColor",
	"textDecorationColor",
	"outlineColor",
	"caretColor",
	"fill",
	"stroke",
	"floodColor",
	"stopColor",
	"lightingColor",
] as const;

function createColorNormalizer() {
	if (typeof document === "undefined") {
		return null;
	}

	const canvas = document.createElement("canvas");
	return canvas.getContext("2d");
}

function normalizeColorValue(
	context: CanvasRenderingContext2D | null,
	value: string,
): string {
	if (!context || !value) {
		return value;
	}

	try {
		context.fillStyle = "#000000";
		context.fillStyle = value;
		return context.fillStyle;
	} catch {
		return value;
	}
}

function getElementTree(root: HTMLElement): HTMLElement[] {
	return [root, ...Array.from(root.querySelectorAll<HTMLElement>("*"))];
}

function camelToKebab(s: string): string {
	return s.replace(/([A-Z])/g, "-$1").toLowerCase();
}

export function sanitizePdfCloneColors(
	sourceRoot: HTMLElement,
	clonedRoot: HTMLElement,
) {
	const context = createColorNormalizer();
	if (!context) {
		return;
	}

	const sourceNodes = getElementTree(sourceRoot);
	const clonedNodes = getElementTree(clonedRoot);
	const nodeCount = Math.min(sourceNodes.length, clonedNodes.length);

	for (let index = 0; index < nodeCount; index += 1) {
		const sourceNode = sourceNodes[index];
		const clonedNode = clonedNodes[index];
		const computedStyle = window.getComputedStyle(sourceNode);

		for (const property of COLOR_PROPERTIES) {
			const value = computedStyle[property as keyof CSSStyleDeclaration];
			if (typeof value !== "string" || !value) continue;
			const normalized = normalizeColorValue(context, value);
			if (normalized) {
				(clonedNode as HTMLElement).style.setProperty(
					camelToKebab(property),
					normalized,
					"important",
				);
			}
		}
	}
}
