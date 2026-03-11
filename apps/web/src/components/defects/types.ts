/** Shared defect type used across defect components (project_defects row). */
export interface Defect {
	id: string;
	title: string;
	description: string | null;
	priority: string;
	status: string;
	photos: string[];
	builder_notes: string | null;
	resolution_notes: string | null;
	created_at: string;
	resolved_at: string | null;
	assigned_to: string | null;
	created_by: string;
	plan_image_url: string;
	pin_x: number;
	pin_y: number;
	pin_page?: number | null;
	job_id: string | null;
	published_at: string | null;
}

/** Pin representation for plan viewers (PDF or image). */
export interface DefectPin {
	id: string;
	pin_x: number;
	pin_y: number;
	title: string;
	status: "open" | "in_progress" | "resolved" | "closed";
	priority: "low" | "medium" | "high" | "critical";
	page?: number;
}
