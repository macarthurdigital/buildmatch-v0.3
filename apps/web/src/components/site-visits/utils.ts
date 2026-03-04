import { format } from "date-fns";

/**
 * Normalize a date string or Date to YYYY-MM-DD for use as a key into time_slots.
 * Handles date-only strings, ISO strings (e.g. from Postgres), space-separated
 * datetimes, and Date objects.
 */
export function toDateKey(dateInput: string | Date): string {
	if (dateInput instanceof Date) {
		return format(dateInput, "yyyy-MM-dd");
	}
	const dateStr = dateInput;
	if (dateStr.includes("T")) {
		return dateStr.split("T")[0]!;
	}
	if (dateStr.includes(" ")) {
		return dateStr.split(" ")[0]!;
	}
	return dateStr;
}
