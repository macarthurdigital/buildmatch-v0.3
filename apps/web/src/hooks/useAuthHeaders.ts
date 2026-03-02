"use client";

import { useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";

/**
 * Returns a function to get auth headers for API calls using the session from
 * AuthContext. Avoids calling getSession() on every request.
 */
export function useAuthHeaders(): {
	getHeaders: () => Promise<HeadersInit>;
} {
	const { session } = useAuth();

	const getHeaders = useCallback(async (): Promise<HeadersInit> => {
		if (!session?.access_token) {
			throw new Error("Not authenticated");
		}
		return {
			Authorization: `Bearer ${session.access_token}`,
			"Content-Type": "application/json",
		};
	}, [session?.access_token]);

	return { getHeaders };
}
