import { format } from "date-fns";

/**
 * Parse a date-only string (YYYY-MM-DD) as local midnight.
 * Avoids new Date("YYYY-MM-DD") which is interpreted as UTC midnight and
 * can show the previous day in timezones behind UTC.
 */
export function parseLocalDateString(dateOnly: string): Date {
	const dateStr = dateOnly.includes("T")
		? dateOnly.split("T")[0]!
		: dateOnly.includes(" ")
			? dateOnly.split(" ")[0]!
			: dateOnly;
	const [y, m, d] = dateStr.split("-").map(Number);
	return new Date(y, (m ?? 1) - 1, d ?? 1);
}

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
