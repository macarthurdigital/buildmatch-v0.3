import type { Session } from "@supabase/supabase-js";

/**
 * Syncs the Supabase auth session to cookies so the server can read it via
 * createServerSupabaseClient() (e.g. for the builder job detail server page).
 *
 * Call after sign-in, on token refresh, and on initial load when a session exists.
 * Call with null after sign-out to clear server cookies.
 */
export async function syncSessionToCookies(
	session: Session | null,
): Promise<void> {
	try {
		await fetch("/api/auth/session", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: session
				? JSON.stringify({
						access_token: session.access_token,
						refresh_token: session.refresh_token,
					})
				: "{}",
			credentials: "same-origin",
		});
	} catch {
		// Best-effort; do not break auth flow if cookie sync fails
	}
}
