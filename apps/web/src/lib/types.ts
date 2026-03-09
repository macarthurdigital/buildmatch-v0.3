export type UserRole = 'builder' | 'subcontractor';

export type JobStatus = 'open' | 'in_progress' | 'completed' | 'cancelled';

export type BidStatus = 'pending' | 'accepted' | 'rejected' | 'withdrawn';

/** Bid pricing models: fixed fee, timesheet (hourly), cost plus, or schedule of rates */
export type PricingType = 'fixed' | 'hourly' | 'cost_plus' | 'schedule_of_rates';

export const PRICING_TYPE_LABELS: Record<PricingType, string> = {
  fixed: 'Fixed Fee',
  hourly: 'Timesheet',
  cost_plus: 'Cost Plus',
  schedule_of_rates: 'Rate schedule',
};

export const PRICING_TYPE_DESCRIPTIONS: Record<PricingType, string> = {
  fixed: 'Lump sum with milestones',
  hourly: 'Hourly rate; submit weekly timesheets, paid on approved actuals',
  cost_plus: 'Actual costs + margin; weekly timesheets and receipts, paid on approved actuals',
  schedule_of_rates: 'Agreed rate list: unit rates × actual quantities (no fixed total upfront)',
};

export type TradeType = 
  | 'venetian_plaster'
  | 'silicone'
  | 'waterproofing'
  | 'electrician' 
  | 'plumber' 
  | 'carpenter' 
  | 'joinery'
  | 'painter' 
  | 'tiler' 
  | 'roofer' 
  | 'windows_doors'
  | 'landscaping'
  | 'concreter' 
  | 'metal_fabrication'
  | 'bricklayer' 
  | 'plasterer'
  | 'aircon_refrigeration'
  | 'glazier' 
  | 'home_automation'
  | 'flooring' 
  | 'demolition' 
  | 'excavation'
  | 'formwork'
  | 'steel_fixing'
  | 'timber_windows_doors'
  | 'aluminium_windows_doors'
  | 'carpet_laying'
  | 'scaffolding'
  | 'off_form_concrete'
  | 'stonemason'
  | 'other';

export const TRADE_TYPE_LABELS: Record<TradeType, string> = {
  venetian_plaster: 'Venetian Plaster / Micro Cement',
  silicone: 'Silicone',
  waterproofing: 'Waterproofing',
  electrician: 'Electrician',
  plumber: 'Plumber',
  carpenter: 'Carpenter',
  joinery: 'Joinery',
  painter: 'Painter',
  tiler: 'Tiler',
  roofer: 'Roofer',
  windows_doors: 'Windows / Doors',
  landscaping: 'Landscaping',
  concreter: 'Concreter',
  metal_fabrication: 'Metal Fabrication',
  bricklayer: 'Bricklayer',
  plasterer: 'Plasterer',
  aircon_refrigeration: 'Air Conditioning / Refrigeration',
  glazier: 'Glazier',
  home_automation: 'Home Automation',
  flooring: 'Flooring',
  demolition: 'Demolition',
  excavation: 'Excavation',
  formwork: 'Formwork',
  steel_fixing: 'Steel Fixing',
  timber_windows_doors: 'Timber Windows / Doors',
  aluminium_windows_doors: 'Aluminium Windows / Doors',
  carpet_laying: 'Carpet Laying',
  scaffolding: 'Scaffolding',
  off_form_concrete: 'Off Form Concrete',
  stonemason: 'Stonemason',
  other: 'Other',
};

// Review category types for builders reviewing subcontractors
export type SubcontractorReviewCategory = 'job_quality' | 'cleanliness' | 'reliability_timeliness' | 'communication';

// Review category types for subcontractors reviewing builders
// NOTE: payment_on_time is auto-calculated, not manually rated
export type BuilderReviewCategory = 'site_readiness' | 'communication';

// Special type for the auto-calculated payment rating (not user-selectable)
export type BuilderAutoCategory = 'payment_on_time';

export const SUBCONTRACTOR_REVIEW_CATEGORIES: Record<SubcontractorReviewCategory, { label: string; description: string }> = {
  job_quality: { label: 'Job Quality', description: 'Quality of work delivered' },
  cleanliness: { label: 'Cleanliness', description: 'Site cleanliness and tidiness' },
  reliability_timeliness: { label: 'Reliability & Timeliness', description: 'Punctuality and reliability' },
  communication: { label: 'Communication', description: 'Clear and timely communication' },
};

// Manual categories that subcontractors rate (25% weight each)
export const BUILDER_REVIEW_CATEGORIES: Record<BuilderReviewCategory, { label: string; description: string }> = {
  site_readiness: { label: 'Site Readiness', description: 'Site was prepared and ready for work' },
  communication: { label: 'Communication', description: 'Clear and timely communication throughout the job' },
};

// Auto-calculated category (50% weight) - displayed but not manually rated
export const BUILDER_AUTO_CATEGORIES: Record<BuilderAutoCategory, { label: string; description: string }> = {
  payment_on_time: { label: 'Payment Speed', description: 'Based on actual payment timing' },
};

// Badge types for subcontractors
export type SubcontractorBadge = 'top_5_trade' | 'always_on_time' | 'site_perfect' | 'consistently_5_star';

// Badge types for builders
export type BuilderBadge = 'pays_on_time' | 'fast_approver' | 'clear_scope' | 'highly_rated';

export const BADGE_CONFIG: Record<string, { label: string; icon: string; color: string }> = {
  // Subcontractor badges
  top_5_trade: { label: 'Top 5% Trade', icon: '✅', color: 'bg-emerald-100 text-emerald-800' },
  always_on_time: { label: 'Always On Time', icon: '⏱', color: 'bg-blue-100 text-blue-800' },
  site_perfect: { label: 'Site-Perfect', icon: '🧹', color: 'bg-purple-100 text-purple-800' },
  consistently_5_star: { label: 'Consistently 5★ Rated', icon: '⭐', color: 'bg-amber-100 text-amber-800' },
  // Builder badges
  pays_on_time: { label: 'Pays On Time', icon: '💸', color: 'bg-green-100 text-green-800' },
  fast_approver: { label: 'Fast Approver', icon: '⚡', color: 'bg-yellow-100 text-yellow-800' },
  clear_scope: { label: 'Clear Scope Builder', icon: '🧠', color: 'bg-indigo-100 text-indigo-800' },
  highly_rated: { label: 'Highly Rated by Subbies', icon: '🤝', color: 'bg-pink-100 text-pink-800' },
};

export const AUSTRALIAN_STATES = [
  'NSW',
  'VIC',
  'QLD',
  'WA',
  'SA',
  'TAS',
  'ACT',
  'NT',
];

export interface Profile {
  id: string;
  user_id: string;
  role: UserRole;
  full_name: string;
  email: string;
  phone: string | null;
  company_name: string | null;
  abn: string | null;
  referred_by: string | null;
  is_gst_registered?: boolean;
  created_at: string;
  updated_at: string;
}

// SECURITY: Public profile type for connected users (excludes sensitive fields)
export type PublicProfile = Pick<Profile, 'id' | 'full_name' | 'company_name' | 'role'>;

export interface SubcontractorProfile {
  id: string;
  profile_id: string;
  trades: TradeType[];
  service_areas: string[];
  license_number: string | null;
  insurance_provider: string | null;
  insurance_policy_number: string | null;
  insurance_expiry: string | null;
  insurance_public_liability_url: string | null;
  bio: string | null;
  years_experience: number | null;
  hourly_rate: number | null;
  portfolio_images: string[];
  created_at: string;
  updated_at: string;
}

export interface Job {
  id: string;
  builder_id: string;
  title: string;
  description: string;
  trade_type: TradeType;
  location: string;
  suburb: string | null;
  state: string | null;
  street_name?: string | null;
  budget_min: number | null;
  budget_max: number | null;
  start_date: string | null;
  /** Start date proposed by subcontractor (awaiting builder approval) */
  proposed_start_date?: string | null;
  /** Start date confirmed by both parties */
  confirmed_start_date?: string | null;
  /** Start date status: none | proposed | approved | alternate_proposed */
  start_date_status?: string | null;
  /** Alternate start date suggested by builder */
  builder_suggested_start_date?: string | null;
  end_date: string | null;
  status: JobStatus;
  site_access_details: string | null;
  insurance_required: boolean;
  payment_terms_days: number | null;
  is_private?: boolean;
  images: string[];
  original_budget_max?: number | null;
  variation_total?: number | null;
  project_id?: string | null;
  default_budget_item_id?: string | null;
  created_at: string;
  updated_at: string;
  builder?: Profile | PublicProfile;
  bids_count?: number;
}

export interface Bid {
  id: string;
  job_id: string;
  subcontractor_id: string;
  amount: number;
  message: string | null;
  estimated_days: number | null;
  status: BidStatus;
  created_at: string;
  updated_at: string;
  job?: Job;
  subcontractor?: Profile & { subcontractor_profile?: SubcontractorProfile };
  pricing_type?: PricingType;
  margin_percent?: number | null;
  bid_rate_items?: BidRateItem[];
}

/** Rate line item for schedule_of_rates bids */
export interface BidRateItem {
  id: string;
  bid_id: string;
  description: string;
  unit: string;
  unit_rate: number;
  estimated_quantity: number;
  line_total?: number;
  order_index: number;
  created_at: string;
}

export interface Review {
  id: string;
  job_id: string;
  reviewer_id: string;
  reviewee_id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  is_visible?: boolean;
  weighted_score?: number | null;
  overall_rating?: number | null;
  reveal_at?: string | null;
  reviewer?: Profile | PublicProfile;
  reviewee?: Profile | PublicProfile;
  job?: Job;
}

export interface ReviewCategory {
  id: string;
  review_id: string;
  category: string;
  rating: number;
  created_at: string;
}

export interface UserBadge {
  id: string;
  profile_id: string;
  badge_type: string;
  awarded_at: string;
  expires_at?: string | null;
}

// ---------------------------------------------------------------------------
// External jobs (subcontractor-side jobs outside BuildMatch)
// ---------------------------------------------------------------------------

export interface ExternalJob {
  id: string;
  subcontractor_id: string;
  title: string;
  client_name: string | null;
  client_company: string | null;
  client_email: string | null;
  client_phone: string | null;
  client_address: string | null;
  trade_type: TradeType | null;
  location: string | null;
  hourly_rate: number | null;
  contract_value: number | null;
  pricing_type: string;
  start_date: string | null;
  status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExternalTimeLog {
  id: string;
  external_job_id: string;
  subcontractor_id: string;
  work_date: string;
  hours_worked: number;
  workers_count: number | null;
  total_amount: number | null;
  description: string | null;
  worker_details: unknown;
  material_items: unknown;
  materials_margin_applied: number | null;
  timesheet_url: string | null;
  attachment_urls: string[];
  created_at: string;
}

export interface ExternalJobDocument {
  id: string;
  external_job_id: string;
  external_time_log_id: string | null;
  subcontractor_id: string;
  name: string;
  url: string;
  file_size: number | null;
  file_type: string | null;
  category: string | null;
  created_at: string;
}

export interface ExternalJobDiaryEntry {
  id: string;
  external_job_id: string;
  subcontractor_id: string;
  entry_date: string;
  notes: string | null;
  weather_conditions: string | null;
  photos: string[];
  created_at: string;
  updated_at: string;
}

export interface SubSiteDiaryAttendee {
  id: string;
  diary_entry_id: string;
  subcontractor_id: string | null;
  name: string | null;
  company: string | null;
  trade: string | null;
  notes: string | null;
  arrival_time: string | null;
  departure_time: string | null;
  created_at: string;
  updated_at: string;
  subcontractor?: Pick<Profile, "id" | "full_name" | "company_name"> | null;
}

export interface SubSiteDiaryEntry {
  id: string;
  subcontractor_id: string;
  job_id: string;
  entry_date: string;
  weather_conditions: string | null;
  notes: string | null;
  photos: string[];
  created_by_profile_id: string;
  created_at: string;
  updated_at: string;
  attendees?: SubSiteDiaryAttendee[];
  job?: Pick<Job, "id" | "title" | "location"> | null;
}

export interface ExternalInvoice {
  id: string;
  external_job_id: string;
  subcontractor_id: string;
  invoice_number: string;
  description: string | null;
  amount: number;
  gst_amount: number;
  total_inc_gst: number;
  invoice_date: string;
  due_date: string | null;
  status: string;
  line_items: unknown;
  share_token: string;
  pdf_url: string | null;
  created_at: string;
}

// ---------------------------------------------------------------------------
// Sub companies (subcontractor teams)
// ---------------------------------------------------------------------------

export type SubCompanyRole = 'admin' | 'foreman' | 'other';

export type SubCompanyMembershipStatus = 'pending' | 'active' | 'revoked';

export type SubCompanyInviteStatus = 'pending' | 'accepted' | 'revoked' | 'expired';

export interface SubCompany {
  id: string;
  name: string;
  owner_profile_id: string;
  created_at: string;
  updated_at: string;
}

export interface SubCompanyMembership {
  id: string;
  company_id: string;
  profile_id: string;
  role: SubCompanyRole;
  status: SubCompanyMembershipStatus;
  permissions: unknown;
  created_at: string;
  updated_at: string;
  profile?: Pick<Profile, 'id' | 'full_name' | 'email'>;
}

export interface SubCompanyInvite {
  id: string;
  company_id: string;
  invited_email: string;
  invite_code: string;
  claim_token: string | null;
  role: SubCompanyRole;
  status: SubCompanyInviteStatus;
  created_by_profile_id: string;
  accepted_at: string | null;
  accepted_by_profile_id: string | null;
  revoked_at: string | null;
  revoked_by_profile_id: string | null;
  expires_at: string;
  created_at: string;
}

export interface SubCompanyJobAssignment {
  id: string;
  membership_id: string;
  job_id: string;
  created_at: string;
  membership?: SubCompanyMembership;
  job?: Job;
}

export interface SubCompanyExternalJobAssignment {
  id: string;
  membership_id: string;
  external_job_id: string;
  created_at: string;
  membership?: SubCompanyMembership;
  external_job?: ExternalJob;
}

// ---------------------------------------------------------------------------
// Project budget (Stage 8)
// ---------------------------------------------------------------------------

export interface ProjectBudgetCategory {
  id: string;
  project_id: string;
  name: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ProjectBudgetItem {
  id: string;
  category_id: string;
  project_id: string;
  cost_code: string;
  description: string;
  budgeted_amount: number;
  notes: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ProjectBudgetModification {
  id: string;
  item_id: string;
  project_id: string;
  previous_amount: number;
  new_amount: number;
  reason: string | null;
  created_at: string;
}

/** Budget actuals by source (totals) */
export interface BudgetActualsBySource {
  invoice: number;
  milestone: number;
  timesheet: number;
}

/** Per budget item: budgeted amount and actual (allocated) amount */
export interface BudgetItemActual {
  budget_item_id: string;
  budgeted_amount: number;
  actual_amount: number;
}

/** GET /api/projects/[id]/budget/actuals response */
export interface BudgetActualsResponse {
  bySource: BudgetActualsBySource;
  byBudgetItem: BudgetItemActual[];
}

/** Cost record for linking to a budget item (invoice, milestone, or timesheet) */
export interface BudgetCostRecord {
  id: string;
  source: 'invoice' | 'milestone' | 'timesheet';
  description: string;
  amount: number;
  budget_item_id: string | null;
  date: string;
}

// ---------------------------------------------------------------------------
// Job history (activity timeline)
// ---------------------------------------------------------------------------

export type JobHistoryEventType =
  | 'job_created'
  | 'bid_submitted'
  | 'bid_accepted'
  | 'bid_rejected'
  | 'milestones_created'
  | 'site_visit_requested'
  | 'site_visit_accepted'
  | 'site_visit_rejected'
  | 'milestone_work_complete'
  | 'milestone_approved'
  | 'time_log_submitted'
  | 'time_log_approved'
  | 'variation_requested'
  | 'variation_approved'
  | 'variation_rejected'
  | 'payment'
  | 'refund'
  | 'refund_requested'
  | 'refund_proposed'
  | 'refund_approved'
  | 'refund_declined'
  | 'completion_requested'
  | 'completion_approved';

export interface JobHistoryEntry {
  id: string;
  date: string;
  type: JobHistoryEventType;
  description: string;
  amount?: number | null;
}
