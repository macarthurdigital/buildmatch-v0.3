/**
 * Minimal types for contract PDF generation (server-only).
 * Compatible with Supabase row shapes from jobs, bids, profiles, etc.
 */

export interface ContractPdfJob {
  id: string;
  title?: string | null;
  builder_id: string;
  status?: string | null;
  suburb?: string | null;
  state?: string | null;
  trade_type?: string | null;
  description?: string | null;
  images?: string[] | null;
  insurance_required?: boolean | null;
  start_date?: string | null;
  urgency?: string | null;
  /** Payment terms in days (null = standard 7 days; allowed: 14, 30, 45, 60) */
  payment_terms_days?: number | null;
}

export interface ContractPdfBidMilestone {
  title?: string | null;
  description?: string | null;
  amount: number;
  order_index?: number | null;
}

export interface ContractPdfBid {
  id: string;
  subcontractor_id: string;
  amount: number;
  pricing_type?: string | null;
  margin_percent?: number | null;
  hourly_rate?: number | null;
  estimated_hours?: number | null;
  estimated_workers?: number | null;
  duration_type?: string | null;
  is_gst_inclusive?: boolean | null;
  quote_validity_days?: number | null;
  inclusions?: string | null;
  exclusions?: string | null;
  message?: string | null;
  bid_insurance_public_liability?: boolean | null;
  bid_insurance_workers_comp?: boolean | null;
  bid_milestones?: ContractPdfBidMilestone[] | null;
  created_at: string;
  status?: string | null;
  submission_ip_address?: string | null;
  estimated_days?: number | null;
}

export interface ContractPdfBuilder {
  id: string;
  full_name?: string | null;
  company_name?: string | null;
  email?: string | null;
  phone?: string | null;
  abn?: string | null;
  builder_license_number?: string | null;
  company_logo_url?: string | null;
  /** Company/business address for tax invoice letterhead */
  company_address?: string | null;
}

export interface ContractPdfSubcontractor {
  id: string;
  full_name?: string | null;
  company_name?: string | null;
  email?: string | null;
  phone?: string | null;
  abn?: string | null;
  /** Business address for tax invoice letterhead (from subcontractor_profiles.business_address) */
  address?: string | null;
}

export interface ContractPdfSubProfile {
  trades?: string[] | null;
  license_number?: string | null;
  is_gst_registered?: boolean | null;
  insurance_public_liability?: boolean | null;
  insurance_workers_comp?: boolean | null;
  insurance_provider?: string | null;
  insurance_expiry?: string | null;
  pi_insurance_held?: boolean | null;
  pi_insurance_provider?: string | null;
  pi_insurance_expiry?: string | null;
}

export interface ContractPdfMilestone {
  title?: string | null;
  description?: string | null;
  amount: number;
  order_index?: number | null;
}

export interface ContractPdfParams {
  job: ContractPdfJob;
  bid: ContractPdfBid;
  builder: ContractPdfBuilder | null;
  subcontractor: ContractPdfSubcontractor | null;
  subProfile: ContractPdfSubProfile | null;
  milestonesData: ContractPdfMilestone[];
  draft: boolean;
  acceptanceIp?: string | null;
  acceptedAt: string;
}
