/**
 * Shared authentication helper for Stripe API routes
 * Reduces duplication of Bearer token extraction, JWT decoding, and profile loading
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import {
	createFetchWithTimeout,
	isSupabaseConnectionTimeout,
} from "@/lib/supabase-api";

const SUPABASE_URL =
	process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

export interface AuthenticatedUser {
	userId: string;
	profile: {
		id: string;
		role: "builder" | "subcontractor";
		stripe_customer_id?: string | null;
		default_payment_method_id?: string | null;
		[key: string]: unknown;
	};
	/** Supabase admin client (service role). Use for server-side DB access; table types may be untyped (e.g. stripe_accounts). */
	admin: SupabaseClient;
}

/**
 * Extracts Bearer token from Authorization header
 */
function getBearerToken(req: NextRequest): string | null {
	const auth = req.headers.get("Authorization") || "";
	const match = auth.match(/^Bearer\s+(.+)$/i);
	return match?.[1] ?? null;
}

/**
 * Decodes JWT payload to extract user ID and email
 */
function decodeJwtPayload(
	jwt: string,
): { sub?: string; email?: string } | null {
	try {
		const parts = jwt.split(".");
		if (parts.length !== 3) return null;
		const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
		const decoded = atob(payload);
		return JSON.parse(decoded);
	} catch {
		return null;
	}
}

/**
 * Creates a Supabase admin client with timeout configuration
 */
function createAdminClient() {
	if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
		throw new Error("Server misconfigured: Missing Supabase credentials");
	}

	return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
		auth: {
			persistSession: false,
			autoRefreshToken: false,
		},
		db: {
			schema: "public",
		},
		global: {
			fetch: createFetchWithTimeout(),
			headers: {
				apikey: SUPABASE_SERVICE_ROLE_KEY,
			},
		},
	});
}

/**
 * Authenticates the request and returns user info
 * @param req - Next.js request object
 * @param options - Optional configuration
 * @returns Authenticated user info or throws NextResponse with error
 */
export async function getAuthenticatedUser(
	req: NextRequest,
	options?: {
		/** Required role - if provided, validates user has this role */
		requiredRole?: "builder" | "subcontractor";
		/** Allowed roles - if provided (and requiredRole not set), user role must be in this list */
		allowedRoles?: ("builder" | "subcontractor")[];
		/** Additional profile fields to select */
		selectFields?: string[];
	},
): Promise<AuthenticatedUser> {
	// Check server configuration
	if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
		throw NextResponse.json(
			{ error: "Server misconfigured" },
			{ status: 500 },
		);
	}

	// Extract and validate JWT
	const jwt = getBearerToken(req);
	if (!jwt) {
		throw NextResponse.json(
			{ error: "Missing Authorization bearer token" },
			{ status: 401 },
		);
	}

	const jwtPayload = decodeJwtPayload(jwt);
	if (!jwtPayload?.sub) {
		throw NextResponse.json({ error: "Invalid JWT" }, { status: 401 });
	}

	const userId = jwtPayload.sub;

	// Create admin client
	const admin = createAdminClient();

	// Build select query - always include id and role
	const selectFields = options?.selectFields
		? [...options.selectFields]
		: ["id", "role"];
	// Always ensure id is included
	if (!selectFields.includes("id")) {
		selectFields.push("id");
	}
	// Always ensure role is included (needed for role validation)
	if (!selectFields.includes("role")) {
		selectFields.push("role");
	}
	if (!selectFields.includes("stripe_customer_id")) {
		selectFields.push("stripe_customer_id");
	}
	if (!selectFields.includes("default_payment_method_id")) {
		selectFields.push("default_payment_method_id");
	}

	const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

	// Load profile (retry once on transient Supabase connection timeouts)
	let profile:
		| (AuthenticatedUser["profile"] & Record<string, unknown>)
		| null
		| undefined;
	let profileError: unknown = null;
	for (let attempt = 0; attempt < 2; attempt++) {
		const res = await admin
			.from("profiles")
			.select(selectFields.join(", "))
			.eq("user_id", userId)
			.maybeSingle();

		profile = res.data as any;
		profileError = res.error;

		if (!profileError) break;
		if (!isSupabaseConnectionTimeout(profileError) || attempt === 1) break;

		console.warn(
			"Transient Supabase error fetching profile; retrying once",
			profileError,
		);
		await sleep(250);
	}

	if (profileError) {
		console.error("Error fetching profile:", profileError);
		throw NextResponse.json(
			{ error: "Failed to fetch profile" },
			{ status: 500 },
		);
	}

	if (!profile) {
		throw NextResponse.json({ error: "Profile not found" }, { status: 404 });
	}

	// Validate role if required
	if (options?.requiredRole && profile.role !== options.requiredRole) {
		const roleName =
			options.requiredRole === "builder" ? "builders" : "subcontractors";
		throw NextResponse.json(
			{ error: `Only ${roleName} can perform this action` },
			{ status: 403 },
		);
	}
	if (
		options?.allowedRoles &&
		options.allowedRoles.length > 0 &&
		!options.allowedRoles.includes(profile.role as "builder" | "subcontractor")
	) {
		throw NextResponse.json(
			{ error: "You do not have permission to perform this action" },
			{ status: 403 },
		);
	}

	return {
		userId,
		profile: profile as AuthenticatedUser["profile"],
		admin,
	};
}

/**
 * Helper to extract email from JWT token (for cases where email is needed)
 */
export function getEmailFromRequest(req: NextRequest): string | undefined {
	const jwt = getBearerToken(req);
	if (!jwt) return undefined;

	const jwtPayload = decodeJwtPayload(jwt);
	return jwtPayload?.email;
}
