"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * When Supabase redirects to the site root with hash errors (e.g. expired reset link),
 * redirects the user to /forgot-password?expired=1 so they can request a new link.
 */
export function AuthHashErrorRedirect() {
	const router = useRouter();

	useEffect(() => {
		if (typeof window === "undefined") return;
		const hash = window.location.hash;
		if (!hash) return;
		const params = new URLSearchParams(hash.replace(/^#/, ""));
		const error = params.get("error");
		const errorCode = params.get("error_code");
		const errorDesc = params.get("error_description") ?? "";
		const isExpiredOrInvalid =
			error === "access_denied" ||
			errorCode === "otp_expired" ||
			/expired|invalid/i.test(errorDesc);
		if (isExpiredOrInvalid) {
			window.history.replaceState(
				null,
				"",
				window.location.pathname + window.location.search,
			);
			router.replace("/forgot-password?expired=1");
		}
	}, [router]);

	return null;
}
