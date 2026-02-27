import { supabase } from "@/integrations/supabase/client";
import type { EmailType } from "@/lib/email-types";
import { logger } from "@/lib/logger";

export type { EmailType };

export interface SendEmailParams {
	type: EmailType;
	email?: string;
	name?: string;
	resetLink?: string;
	/** Required when type is admin_application_submitted */
	role?: "builder" | "subcontractor";
	/** For site_diary_report: recipient, subject, html */
	to?: string;
	subject?: string;
	html?: string;
}

export interface SendEmailResponse {
	success: boolean;
	data?: {
		id: string;
	};
	error?: string;
}

/**
 * Sends an email via the Next.js API route
 * @param params - Email parameters (type, email, name, optional resetLink)
 * @returns Promise resolving to the API response
 * @throws Error if email sending fails
 */
export async function sendEmail(
	params: SendEmailParams,
): Promise<SendEmailResponse> {
	try {
		// Get the current session to extract the JWT token
		const {
			data: { session },
		} = await supabase.auth.getSession();

		if (!session?.access_token) {
			throw new Error("Not authenticated");
		}

		const response = await fetch("/api/email", {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${session.access_token}`,
			},
			body: JSON.stringify({
				type: params.type,
				email: params.email ?? null,
				name: params.name ?? null,
				resetLink: params.resetLink || null,
				role: params.role || null,
				to: params.to ?? null,
				subject: params.subject ?? null,
				html: params.html ?? null,
			}),
		});

		if (!response.ok) {
			const errorData = await response.json().catch(() => ({}));
			const errorMessage =
				errorData.error || `Failed to send email: ${response.statusText}`;
			logger.error("Error sending email (API):", errorMessage);
			throw new Error(errorMessage);
		}

		const data = await response.json();
		logger.debug("Email sent successfully:", data);
		return data;
	} catch (error: any) {
		logger.error("Error sending email:", error);
		if (error?.message) {
			logger.error("Error message:", error.message);
		}
		throw error; // Re-throw so caller knows it failed
	}
}
