import { logger } from "@/lib/logger";

export interface NotifySignupEmailsParams {
	role: "builder" | "subcontractor";
	email: string;
	name: string;
}

/**
 * Notifies admin of a new application and triggers any role-specific signup emails
 * (e.g. welcome for subcontractor) via the notify-admin-application API.
 * Call after createProfile succeeds. Does not throw; logs errors.
 */
export async function notifySignupEmails(
	params: NotifySignupEmailsParams,
): Promise<void> {
	const { role, email, name } = params;
	console.log("[NOTIFY-EMAILS] Calling /api/notify-admin-application for:", {
		role,
		email,
		name,
	});
	try {
		const res = await fetch("/api/notify-admin-application", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ email, name, role }),
		});
		if (!res.ok) {
			const err = await res.json().catch(() => ({}));
			console.error(
				"[NOTIFY-EMAILS] API returned non-OK status:",
				res.status,
				err,
			);
			logger.error("Failed to send signup notifications:", err);
		} else {
			const result = await res.json().catch(() => ({}));
			console.log("[NOTIFY-EMAILS] API returned OK:", result);
		}
	} catch (err) {
		console.error("[NOTIFY-EMAILS] Fetch threw error:", err);
		logger.error("Failed to send signup notifications:", err);
	}
}
