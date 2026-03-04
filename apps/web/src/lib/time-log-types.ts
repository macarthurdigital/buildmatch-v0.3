/**
 * Shared types for time log materials and receipts.
 * Used by both external job time logs and internal (BuildMatch job) time logs.
 */

export interface MaterialItem {
	description: string;
	amount: number;
}
