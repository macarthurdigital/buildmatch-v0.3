/**
 * Shared email types for API and client. Single source of truth.
 */
export type EmailType =
	| "welcome"
	| "application_approved"
	| "application_rejected"
	| "password_reset"
	| "password_updated"
	| "admin_application_submitted"
	| "site_diary_report"
	| "confirm_email"
	| "company_invite";
