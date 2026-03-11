export interface JobVariation {
	id: string;
	job_id: string;
	requested_by: string;
	variation_type: string;
	title: string;
	description: string;
	amount_change: number;
	days_change: number;
	status: "pending" | "approved" | "rejected" | "withdrawn";
	reviewed_by: string | null;
	reviewed_at: string | null;
	review_notes: string | null;
	created_at: string;
	updated_at: string;
	milestone_id: string | null;
	requester?: {
		full_name: string;
		company_name: string | null;
	};
	milestone?: {
		id: string;
		title: string;
		amount: number;
	} | null;
}

export type VariationType =
	| "scope_increase"
	| "scope_decrease"
	| "timeline_extension"
	| "timeline_reduction"
	| "material_change"
	| "other";

export interface MilestoneOption {
	id: string;
	title: string;
	amount: number;
	order_index: number;
}
