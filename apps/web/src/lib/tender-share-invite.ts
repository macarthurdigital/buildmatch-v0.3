import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export class TenderShareInviteError extends Error {
	status: number;

	constructor(message: string, status = 400) {
		super(message);
		this.name = "TenderShareInviteError";
		this.status = status;
	}
}

export interface TenderShareInviteContext {
	inviteId: string;
	tenderId: string;
	expiresAt: string | null;
	title: string;
	deadline: string | null;
	suburb: string | null;
	state: string | null;
	ndaRequired: boolean;
	documentsVisibility: string;
	status: string;
	builderName: string | null;
	builderCompany: string | null;
}

type AdminClient = SupabaseClient<any, "public", any>;

function isExpired(expiresAt: string | null) {
	return !!expiresAt && new Date(expiresAt).getTime() <= Date.now();
}

export async function getTenderShareInviteContext(
	inviteToken: string,
	admin: AdminClient = getSupabaseAdmin(),
): Promise<TenderShareInviteContext> {
	const normalizedToken = inviteToken.trim();
	if (!normalizedToken) {
		throw new TenderShareInviteError("Invalid invite link", 400);
	}

	const { data: invite, error: inviteError } = await admin
		.from("shareable_invites")
		.select("id, invite_type, tender_id, expires_at")
		.eq("invite_token", normalizedToken)
		.maybeSingle();

	if (inviteError) {
		console.error("Error loading tender share invite:", inviteError);
		throw new TenderShareInviteError("Failed to load invite", 500);
	}

	if (!invite || invite.invite_type !== "tender" || !invite.tender_id) {
		throw new TenderShareInviteError("Invalid invite link", 404);
	}

	if (isExpired(invite.expires_at)) {
		throw new TenderShareInviteError("This invite link has expired", 410);
	}

	const { data: tender, error: tenderError } = await admin
		.from("tenders")
		.select(
			"id, title, deadline, suburb, state, nda_required, documents_visibility, status, builder_id",
		)
		.eq("id", invite.tender_id)
		.maybeSingle();

	if (tenderError) {
		console.error("Error loading tender for share invite:", tenderError);
		throw new TenderShareInviteError("Failed to load tender", 500);
	}

	if (!tender) {
		throw new TenderShareInviteError("Tender not found", 404);
	}

	const { data: builder, error: builderError } = await admin
		.from("profiles")
		.select("full_name, company_name")
		.eq("id", tender.builder_id)
		.maybeSingle();

	if (builderError) {
		console.error("Error loading builder for tender share invite:", builderError);
		throw new TenderShareInviteError("Failed to load tender", 500);
	}

	return {
		inviteId: invite.id,
		tenderId: tender.id,
		expiresAt: invite.expires_at,
		title: tender.title,
		deadline: tender.deadline,
		suburb: tender.suburb,
		state: tender.state,
		ndaRequired: tender.nda_required ?? false,
		documentsVisibility: tender.documents_visibility ?? "immediate",
		status: tender.status ?? "open",
		builderName: builder?.full_name ?? null,
		builderCompany: builder?.company_name ?? null,
	};
}

export async function createTenderShareClaim(
	admin: AdminClient,
	inviteId: string,
	profileId: string,
) {
	const { error } = await admin
		.from("shareable_invite_claims")
		.upsert(
			{
				invite_id: inviteId,
				profile_id: profileId,
			},
			{
				onConflict: "invite_id,profile_id",
			},
		);

	if (error) {
		console.error("Error creating tender share claim:", error);
		throw new TenderShareInviteError("Failed to claim invite", 500);
	}
}

export function normalizeInviteEmail(value: string) {
	return value.trim().toLowerCase();
}
