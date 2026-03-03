/**
 * Normalize a date string to YYYY-MM-DD for use as a key into time_slots.
 * Handles both date-only strings and ISO strings (e.g. from Postgres DATE serialization).
 */
export function toDateKey(dateStr: string): string {
	return dateStr.includes("T") ? dateStr.split("T")[0]! : dateStr;
}
