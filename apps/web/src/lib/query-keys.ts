/**
 * Centralised query keys for TanStack Query.
 * Use these for cache lookups and invalidation so keys stay consistent.
 */

export const builderKeys = {
	projects: (builderId: string) => ["builder", "projects", builderId] as const,
	/** Full builder job detail (server initialData + TanStack client cache). */
	jobDetail: (jobId: string) => ["builder", "job-detail", jobId] as const,
};

export const budgetKeys = {
	all: (projectId: string) => ["project", projectId, "budget"] as const,
	categories: (projectId: string) =>
		["project", projectId, "budget", "categories"] as const,
	items: (projectId: string) => ["project", projectId, "budget", "items"] as const,
	modifications: (projectId: string) =>
		["project", projectId, "budget", "modifications"] as const,
	actuals: (projectId: string) =>
		["project", projectId, "budget", "actuals"] as const,
	costRecords: (projectId: string) =>
		["project", projectId, "budget", "costRecords"] as const,
	summary: (projectId: string) =>
		["project", projectId, "budget", "summary"] as const,
};

export const projectKeys = {
	detail: (id: string) => ["project", id] as const,
	jobs: (id: string) => ["project", id, "jobs"] as const,
	jobDocumentAssignments: (jobId: string) =>
		["project", "job", jobId, "documentAssignments"] as const,
	subcontractors: (projectId: string) =>
		["project", projectId, "subcontractors"] as const,
	invoiceCount: (id: string) => ["project", id, "invoiceCount"] as const,
	invoices: (id: string) => ["project", id, "invoices"] as const,
	clientInvoices: (projectId: string) =>
		["project", projectId, "clientInvoices"] as const,
	defects: (projectId: string) => ["project", projectId, "defects"] as const,
	reports: (projectId: string) => ["project", projectId, "reports"] as const,
};

export const subcontractorKeys = {
	jobs: (profileId: string) =>
		["subcontractor", "jobs", profileId] as const,
	jobDetail: (jobId: string) =>
		["subcontractor", "jobDetail", jobId] as const,
	project: (jobId: string) =>
		["subcontractor", "project", jobId] as const,
	siteDiary: (jobId: string) =>
		["subcontractor", "siteDiary", jobId] as const,
	acceptedJobsForDocuments: (profileId: string) =>
		["subcontractor", "acceptedJobsForDocuments", profileId] as const,
};

export const depotKeys = {
	contents: (
		jobId: string,
		ownerType: string,
		folderId: string | null,
	) => ["depot", jobId, ownerType, folderId ?? "root"] as const,
};

export const subCompanyKeys = {
	all: ["sub-company"] as const,
};

export const calendarKeys = {
	all: (
		start: string,
		end: string,
		projectId?: string,
		viewingAs?: string,
		jobSource?: string,
	) =>
		[
			"calendar",
			start,
			end,
			projectId ?? "",
			viewingAs ?? "",
			jobSource ?? "",
		] as const,
};

/** Use for job detail cache when migrating useBuilderJobDetail / useSubcontractorJobDetail to React Query. */
export const jobKeys = {
	detail: (jobId: string) => ["job", jobId] as const,
	defects: (jobId: string, scope?: "all" | "published") =>
		["job", jobId, "defects", scope ?? "all"] as const,
};

export const adminKeys = {
	profiles: ["admin", "profiles"] as const,
	users: ["admin", "users"] as const,
	jobs: ["admin", "jobs"] as const,
	bids: ["admin", "bids"] as const,
	disputes: ["admin", "disputes"] as const,
	disputeActivityLogs: (issueId: string) =>
		["admin", "disputes", issueId, "activityLogs"] as const,
	subcontractorApplications: ["admin", "subcontractorApplications"] as const,
	builderApplications: ["admin", "builderApplications"] as const,
	stats: ["admin", "stats"] as const,
};
