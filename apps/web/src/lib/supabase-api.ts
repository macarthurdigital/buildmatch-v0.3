/**
 * Helpers for Supabase used in API routes (server-side).
 * - Custom fetch with longer timeout to avoid connect timeouts on slow networks.
 * - Consistent detection of connection/timeout errors for fallback logic.
 */

const DEFAULT_SUPABASE_TIMEOUT_MS = 25_000;

/**
 * Returns a fetch function that aborts after the given timeout (ms).
 * Used when creating Supabase admin client in API routes so slow connections
 * don't hit the default ~10s connect timeout.
 */
export function createFetchWithTimeout(
	timeoutMs: number = DEFAULT_SUPABASE_TIMEOUT_MS
): typeof fetch {
	return async (input: RequestInfo | URL, init?: RequestInit) => {
		const controller = new AbortController();
		const id = setTimeout(() => controller.abort(), timeoutMs);
		try {
			const res = await fetch(input, {
				...init,
				signal: init?.signal ?? controller.signal,
			});
			return res;
		} finally {
			clearTimeout(id);
		}
	};
}

/**
 * Returns true if the error is a Supabase/network connection or connect timeout error.
 * Used to trigger fallback behavior (e.g. trust caller profile ID) instead of failing.
 */
export function isSupabaseConnectionTimeout(error: unknown): boolean {
	if (!error || typeof error !== "object") return false;
	const o = error as Record<string, unknown>;
	const msg = [o.message, o.details].filter(Boolean).join(" ");
	const str = typeof msg === "string" ? msg : String(msg);
	const matches =
		/timeout/i.test(str) ||
		/ConnectTimeoutError/i.test(str) ||
		/UND_ERR_CONNECT_TIMEOUT/i.test(str) ||
		str.includes("fetch failed");
	if (matches) return true;
	const cause = o.cause;
	if (cause && typeof cause === "object" && cause !== null)
		return isSupabaseConnectionTimeout(cause);
	return false;
}
