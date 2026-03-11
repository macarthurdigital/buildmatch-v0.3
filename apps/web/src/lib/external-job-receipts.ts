import type { ExternalJobDocument, ExternalTimeLog } from "@/lib/types";

export interface ExternalJobReceiptItem {
	id: string;
	document_id: string | null;
	external_time_log_id: string;
	name: string;
	url: string;
	file_size: number | null;
	file_type: string | null;
	created_at: string;
	work_date: string;
	time_log_description: string | null;
	is_legacy_attachment: boolean;
}

export function getExternalJobReceiptItems(
	documents: ExternalJobDocument[],
	timeLogs: ExternalTimeLog[],
): ExternalJobReceiptItem[] {
	const timeLogById = new Map(timeLogs.map((timeLog) => [timeLog.id, timeLog]));
	const linkedReceiptUrls = new Set<string>();

	const linkedReceipts = documents
		.filter(
			(document) =>
				document.category === "receipt" &&
				typeof document.external_time_log_id === "string" &&
				document.external_time_log_id.length > 0,
		)
		.flatMap((document) => {
			const linkedTimeLog = timeLogById.get(
				document.external_time_log_id ?? "",
			);
			if (!linkedTimeLog) return [];
			if (linkedReceiptUrls.has(document.url)) return [];
			linkedReceiptUrls.add(document.url);
			return [
				{
					id: document.id,
					document_id: document.id,
					external_time_log_id: linkedTimeLog.id,
					name: document.name,
					url: document.url,
					file_size: document.file_size,
					file_type: document.file_type,
					created_at: document.created_at,
					work_date: linkedTimeLog.work_date,
					time_log_description: linkedTimeLog.description,
					is_legacy_attachment: false,
				},
			];
		});

	const legacyReceipts = timeLogs.flatMap((timeLog) => {
		const attachmentUrls = Array.isArray(timeLog.attachment_urls)
			? timeLog.attachment_urls
			: [];
		return attachmentUrls
			.filter((url) => !linkedReceiptUrls.has(url))
			.map((url, index) => ({
				id: `legacy-${timeLog.id}-${index}`,
				document_id: null,
				external_time_log_id: timeLog.id,
				name: `Receipt ${index + 1}`,
				url,
				file_size: null,
				file_type: null,
				created_at: timeLog.created_at,
				work_date: timeLog.work_date,
				time_log_description: timeLog.description,
				is_legacy_attachment: true,
			}));
	});

	return [...linkedReceipts, ...legacyReceipts].sort((a, b) => {
		if (a.work_date !== b.work_date) return a.work_date < b.work_date ? 1 : -1;
		return a.created_at < b.created_at ? 1 : -1;
	});
}
