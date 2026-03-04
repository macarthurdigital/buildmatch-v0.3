export interface UserData {
	id: string;
	full_name: string;
	email: string;
	role: string;
	company_name: string | null;
	phone: string | null;
	created_at: string;
}

export interface JobData {
	id: string;
	title: string;
	trade_type: string;
	location: string;
	status: string;
	builder_name: string;
	budget_min: number | null;
	budget_max: number | null;
	created_at: string;
}

export interface BidData {
	id: string;
	subcontractor_name: string;
	job_title: string;
	amount: number;
	pricing_type: string;
	margin_percent?: number | null;
	status: string;
	created_at: string;
}

export interface SubcontractorApplicationData {
	id: string;
	profile_id: string;
	full_name: string;
	email: string;
	phone: string | null;
	company_name: string | null;
	abn: string | null;
	trades: string[];
	service_areas: string[];
	license_number: string | null;
	insurance_provider: string | null;
	insurance_expiry: string | null;
	bio: string | null;
	years_experience: number | null;
	business_address: string | null;
	website: string | null;
	application_status: string;
	created_at: string;
	user_id: string;
}

export interface BuilderApplicationData {
	id: string;
	full_name: string;
	email: string;
	phone: string | null;
	company_name: string | null;
	abn: string | null;
	application_status: string;
	created_at: string;
	user_id: string;
}

export interface AdminStats {
	users: number;
	jobs: number;
	bids: number;
	pendingSubApps: number;
	pendingBuilderApps: number;
	builders: number;
	subcontractors: number;
	completedJobs: number;
	totalJobValue: number;
}
