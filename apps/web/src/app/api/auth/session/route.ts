import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import type { Database } from "@/integrations/supabase/types";

/**
 * POST /api/auth/session — sync Supabase auth session to cookies for SSR.
 *
 * Body: { access_token: string, refresh_token: string } to set session in cookies.
 * Body: {} or omit tokens to clear session (sign out on server).
 *
 * Call this from the client after sign-in / token refresh so the server can read
 * the session via createServerSupabaseClient(). Call with no tokens after sign-out.
 */
export async function POST(request: NextRequest) {
	const response = NextResponse.json({ ok: true });

	const supabase = createServerClient<Database>(
		process.env.NEXT_PUBLIC_SUPABASE_URL!,
		process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
		{
			cookies: {
				getAll() {
					return request.cookies.getAll();
				},
				setAll(cookiesToSet) {
					cookiesToSet.forEach(({ name, value, options }) =>
						response.cookies.set(name, value, options),
					);
				},
			},
		},
	);

	const body = await request.json().catch(() => ({}));
	const access_token =
		typeof body?.access_token === "string" ? body.access_token : undefined;
	const refresh_token =
		typeof body?.refresh_token === "string" ? body.refresh_token : undefined;

	if (access_token && refresh_token) {
		await supabase.auth.setSession({ access_token, refresh_token });
	} else {
		await supabase.auth.signOut();
	}

	return response;
}
