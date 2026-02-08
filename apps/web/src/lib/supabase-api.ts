/**
 * Helpers for Supabase used in API routes (server-side).
 * - Custom fetch with longer timeout and automatic retry on connect timeouts.
 * - Consistent detection of connection/timeout errors for fallback logic.
 */

import {
	createFetchWithRetry,
	isConnectionTimeoutError,
} from "@/lib/fetch-with-retry";

const DEFAULT_SUPABASE_TIMEOUT_MS = 25_000;

/**
 * Returns a fetch function that aborts after the given timeout (ms) and
 * automatically retries on connection timeout errors (e.g. undici ConnectTimeoutError).
 * This handles cold-start / idle Supabase connections where the first request
 * fails at ~10s but the retry succeeds immediately.
 */
export function createFetchWithTimeout(
	timeoutMs: number = DEFAULT_SUPABASE_TIMEOUT_MS,
	maxRetries: number = 1,
): typeof fetch {
	return createFetchWithRetry({
		timeoutMs,
		maxRetries,
		retryDelayMs: 500,
	});
}

/**
 * Returns true if the error is a Supabase/network connection or connect timeout error.
 * Used to trigger fallback behavior (e.g. trust caller profile ID) instead of failing.
 */
export function isSupabaseConnectionTimeout(error: unknown): boolean {
	return isConnectionTimeoutError(error);
}
