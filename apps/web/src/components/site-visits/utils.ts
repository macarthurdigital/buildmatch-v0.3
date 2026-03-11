import { format } from "date-fns";

/**
 * Normalize a date to yyyy-MM-dd for consistent key usage (e.g. in calendar, site visits).
 */
export function toDateKey(d: Date | string): string {
	return format(new Date(d), "yyyy-MM-dd");
}
