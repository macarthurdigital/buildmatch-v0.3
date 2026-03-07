import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/integrations/supabase/types";

/**
 * Creates a Supabase client for use in Server Components and Route Handlers.
 * Reads the auth session from cookies set by the browser client after login.
 *
 * No middleware is used; session is available on the server only if the browser
 * has already stored it in cookies via the Supabase auth flow.
 */
export async function createServerSupabaseClient() {
	const cookieStore = await cookies();

	return createServerClient<Database>(
		process.env.NEXT_PUBLIC_SUPABASE_URL!,
		process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
		{
			cookies: {
				getAll() {
					return cookieStore.getAll();
				},
				setAll(cookiesToSet) {
					try {
						cookiesToSet.forEach(({ name, value, options }) =>
							cookieStore.set(name, value, options),
						);
					} catch {
						// Ignored in Server Components; cookies can only be set in Route Handlers / Server Actions.
					}
				},
			},
		},
	);
}
