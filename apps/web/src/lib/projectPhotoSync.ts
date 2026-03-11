import { supabase } from "@/integrations/supabase/client";

interface ProjectDocument {
	id: string;
	name: string;
	url: string;
	type: "plan" | "schedule" | "photo" | "receipt";
	uploaded_at: string;
	version?: number;
	supersedes_id?: string | null;
	is_current?: boolean;
}

/**
 * Appends new photo URLs to builder_projects.photos JSONB, avoiding duplicates.
 */
export async function syncPhotosToProject(
	projectId: string,
	newPhotoUrls: string[],
): Promise<void> {
	if (!projectId || !newPhotoUrls.length) return;

	try {
		const { data: project } = await supabase
			.from("builder_projects")
			.select("photos")
			.eq("id", projectId)
			.single();

		if (!project) return;

		const existingPhotos: ProjectDocument[] = Array.isArray(project.photos)
			? (project.photos as unknown as ProjectDocument[])
			: [];
		const existingUrls = new Set(existingPhotos.map((p) => p.url));

		const toAdd: ProjectDocument[] = newPhotoUrls
			.filter((url) => !existingUrls.has(url))
			.map((url) => ({
				id: crypto.randomUUID(),
				name: `Site Diary Photo ${new Date().toLocaleDateString("en-AU")}`,
				url,
				type: "photo" as const,
				uploaded_at: new Date().toISOString(),
				version: 1,
				supersedes_id: null,
				is_current: true,
			}));

		if (toAdd.length === 0) return;

		await supabase
			.from("builder_projects")
			.update({ photos: [...existingPhotos, ...toAdd] as object })
			.eq("id", projectId);
	} catch {
		// Silently fail — photo sync is a background operation
	}
}

/**
 * Appends new receipt URLs to builder_projects.receipts JSONB, avoiding duplicates.
 */
export async function syncReceiptsToProject(
	projectId: string,
	receiptUrls: string[],
	label?: string,
): Promise<void> {
	if (!projectId || !receiptUrls.length) return;

	try {
		const { data: project } = await supabase
			.from("builder_projects")
			.select("receipts")
			.eq("id", projectId)
			.single();

		if (!project) return;

		const existingReceipts: ProjectDocument[] = Array.isArray(project.receipts)
			? (project.receipts as unknown as ProjectDocument[])
			: [];
		const existingUrls = new Set(existingReceipts.map((r) => r.url));

		const toAdd: ProjectDocument[] = receiptUrls
			.filter((url) => !existingUrls.has(url))
			.map((url) => ({
				id: crypto.randomUUID(),
				name: label || `Receipt ${new Date().toLocaleDateString("en-AU")}`,
				url,
				type: "receipt" as const,
				uploaded_at: new Date().toISOString(),
				version: 1,
				supersedes_id: null,
				is_current: true,
			}));

		if (toAdd.length === 0) return;

		await supabase
			.from("builder_projects")
			.update({ receipts: [...existingReceipts, ...toAdd] as object })
			.eq("id", projectId);
	} catch {
		// Silently fail
	}
}

/**
 * Looks up the project_id for a given job, then syncs photos.
 */
export async function syncPhotosToProjectByJob(
	jobId: string,
	newPhotoUrls: string[],
): Promise<void> {
	if (!jobId || !newPhotoUrls.length) return;
	try {
		const { data: job } = await supabase
			.from("jobs")
			.select("project_id")
			.eq("id", jobId)
			.single();
		if (job?.project_id) {
			await syncPhotosToProject(job.project_id, newPhotoUrls);
		}
	} catch {
		// Silently fail
	}
}

/**
 * Looks up the project_id for a given job, then syncs receipts.
 */
export async function syncReceiptsToProjectByJob(
	jobId: string,
	receiptUrls: string[],
	label?: string,
): Promise<void> {
	if (!jobId || !receiptUrls.length) return;
	try {
		const { data: job } = await supabase
			.from("jobs")
			.select("project_id")
			.eq("id", jobId)
			.single();
		if (job?.project_id) {
			await syncReceiptsToProject(job.project_id, receiptUrls, label);
		}
	} catch {
		// Silently fail
	}
}
