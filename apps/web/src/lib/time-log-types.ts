/**
 * Shared types for time log materials and receipts.
 * Used by both external job time logs and internal (BuildMatch job) time logs.
 */

export interface MaterialItem {
	description: string;
	amount: number;
}

export interface TimeLogWorkerDetail {
	id?: string;
	name?: string;
	rate: number;
	hours: number;
}

export function roundCurrency(value: number): number {
	return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function parseMaterialItems(raw: unknown): MaterialItem[] {
	if (!Array.isArray(raw)) return [];
	return raw
		.filter(
			(item): item is { description?: string; amount?: number } =>
				item != null && typeof item === "object",
		)
		.map((item) => ({
			description:
				typeof item.description === "string" ? item.description.trim() : "",
			amount:
				typeof item.amount === "number" && Number.isFinite(item.amount)
					? item.amount
					: 0,
		}));
}

export function parseWorkerDetails(raw: unknown): TimeLogWorkerDetail[] {
	if (!Array.isArray(raw)) return [];
	return raw
		.filter(
			(
				item,
			): item is {
				id?: string;
				name?: string;
				rate?: number;
				hours?: number;
			} => item != null && typeof item === "object",
		)
		.map((item) => ({
			id: typeof item.id === "string" ? item.id : undefined,
			name: typeof item.name === "string" ? item.name.trim() : undefined,
			rate:
				typeof item.rate === "number" && Number.isFinite(item.rate)
					? item.rate
					: 0,
			hours:
				typeof item.hours === "number" && Number.isFinite(item.hours)
					? item.hours
					: 0,
		}));
}

export function sanitizeMarginPercent(value: unknown): number {
	const margin =
		typeof value === "number"
			? value
			: typeof value === "string" && value.trim() !== ""
				? Number(value)
				: 0;
	if (!Number.isFinite(margin)) return 0;
	return Math.max(0, margin);
}

export function calculateWorkerHours(
	workerDetails: TimeLogWorkerDetail[],
): number {
	return roundCurrency(
		workerDetails.reduce(
			(sum, worker) => sum + Math.max(0, worker.hours || 0),
			0,
		),
	);
}

export function calculateLabourTotal(
	workerDetails: TimeLogWorkerDetail[],
): number {
	return roundCurrency(
		workerDetails.reduce(
			(sum, worker) =>
				sum + Math.max(0, worker.rate || 0) * Math.max(0, worker.hours || 0),
			0,
		),
	);
}

export function calculateMaterialSubtotal(
	materialItems: MaterialItem[],
): number {
	return roundCurrency(
		materialItems.reduce((sum, item) => sum + Math.max(0, item.amount || 0), 0),
	);
}

export function calculateMaterialsMarginAmount(
	materialsSubtotal: number,
	materialsMarginApplied: number,
): number {
	if (materialsSubtotal <= 0 || materialsMarginApplied <= 0) return 0;
	return roundCurrency(materialsSubtotal * (materialsMarginApplied / 100));
}

export function calculateMaterialsTotal(
	materialItems: MaterialItem[],
	materialsMarginApplied: number,
): number {
	const materialsSubtotal = calculateMaterialSubtotal(materialItems);
	return roundCurrency(
		materialsSubtotal +
			calculateMaterialsMarginAmount(materialsSubtotal, materialsMarginApplied),
	);
}

export function calculateTimeLogTotal({
	labourTotal,
	materialItems,
	materialsMarginApplied,
}: {
	labourTotal: number;
	materialItems: MaterialItem[];
	materialsMarginApplied: number;
}): number {
	return roundCurrency(
		Math.max(0, labourTotal || 0) +
			calculateMaterialsTotal(materialItems, materialsMarginApplied),
	);
}
