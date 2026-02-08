/**
 * Generic fetch wrapper with configurable timeout and automatic retry on
 * connection/timeout errors (e.g. undici ConnectTimeoutError). Use for
 * external API calls (Supabase, Resend, etc.) to avoid transient failures
 * when the first attempt times out.
 */

const DEFAULT_TIMEOUT_MS = 25_000;
const DEFAULT_MAX_RETRIES = 1;
const DEFAULT_RETRY_DELAY_MS = 500;

export interface FetchWithRetryOptions {
	timeoutMs?: number;
	maxRetries?: number;
	retryDelayMs?: number;
}

/**
 * Returns true if the error is a connection or connect-timeout error.
 * Checks error.message and error.cause recursively. Used for retry logic
 * and for route-level 503 handling.
 */
export function isConnectionTimeoutError(error: unknown): boolean {
	if (!error || typeof error !== "object") return false;
	const o = error as Record<string, unknown>;
	const msg = [o.message, o.details].filter(Boolean).join(" ");
	const str = typeof msg === "string" ? msg : String(msg);
	const matches =
		/ConnectTimeoutError/i.test(str) ||
		/UND_ERR_CONNECT_TIMEOUT/i.test(str) ||
		/timeout/i.test(str) ||
		str.includes("fetch failed");
	if (matches) return true;
	const cause = o.cause;
	if (cause && typeof cause === "object" && cause !== null)
		return isConnectionTimeoutError(cause);
	return false;
}

/**
 * Returns a fetch-compatible function that applies a timeout and retries
 * once on connection/timeout errors. Other errors (4xx, 5xx, auth) are
 * not retried.
 */
export function createFetchWithRetry(
	options: FetchWithRetryOptions = {},
): typeof fetch {
	const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
	const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
	const retryDelayMs = options.retryDelayMs ?? DEFAULT_RETRY_DELAY_MS;

	return async (input: RequestInfo | URL, init?: RequestInit) => {
		let lastError: unknown;
		for (let attempt = 0; attempt <= maxRetries; attempt++) {
			const controller = new AbortController();
			const id = setTimeout(() => controller.abort(), timeoutMs);
			try {
				const res = await fetch(input, {
					...init,
					signal: init?.signal ?? controller.signal,
				});
				return res;
			} catch (err) {
				lastError = err;
				if (attempt < maxRetries && isConnectionTimeoutError(err)) {
					clearTimeout(id);
					await new Promise((r) => setTimeout(r, retryDelayMs));
					continue;
				}
				throw err;
			} finally {
				clearTimeout(id);
			}
		}
		throw lastError;
	};
}

/** Default instance: 25s timeout, 1 retry, 500ms delay. Use for Resend and other external APIs. */
export const fetchWithRetry = createFetchWithRetry();
