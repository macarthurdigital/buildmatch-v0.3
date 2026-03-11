"use client";

import { Copy, Link2, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

interface ShareableLinkGeneratorProps {
	inviteType: "job" | "tender";
	jobId?: string;
	tenderId?: string;
}

export default function ShareableLinkGenerator({
	inviteType,
	jobId,
	tenderId,
}: ShareableLinkGeneratorProps) {
	const { profile } = useAuth();
	const [inviteToken, setInviteToken] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);
	const [creating, setCreating] = useState(false);

	const fetchExistingInvite = useCallback(async () => {
		if (!profile) return;
		setLoading(true);
		try {
			let query = supabase
				.from("shareable_invites")
				.select("invite_token")
				.eq("invite_type", inviteType)
				.eq("created_by", profile.id);

			if (inviteType === "job" && jobId) query = query.eq("job_id", jobId);
			if (inviteType === "tender" && tenderId)
				query = query.eq("tender_id", tenderId);

			const { data } = await query.maybeSingle();
			setInviteToken(data?.invite_token ?? null);
		} catch (error) {
			logger.error("Error fetching invite:", error);
		} finally {
			setLoading(false);
		}
	}, [profile?.id, inviteType, jobId, tenderId]);

	useEffect(() => {
		fetchExistingInvite();
	}, [fetchExistingInvite]);

	const createInvite = async () => {
		if (!profile) return;
		setCreating(true);
		try {
			const insertData: Record<string, unknown> = {
				invite_type: inviteType,
				created_by: profile.id,
			};
			if (inviteType === "job") insertData.job_id = jobId;
			if (inviteType === "tender") insertData.tender_id = tenderId;

			const { data, error } = await supabase
				.from("shareable_invites")
				.insert(insertData)
				.select("invite_token")
				.single();

			if (error) throw error;
			setInviteToken(data.invite_token);
			toast({ title: "Invite link created" });
		} catch (error: unknown) {
			logger.error("Error creating invite:", error);
			toast({
				title: "Failed to create invite link",
				variant: "destructive",
			});
		} finally {
			setCreating(false);
		}
	};

	const path =
		inviteType === "tender"
			? `/tender-invite/${inviteToken}`
			: `/invite/${inviteToken}`;
	const inviteUrl = inviteToken
		? `${typeof window !== "undefined" ? window.location.origin : ""}${path}`
		: "";

	const copyLink = () => {
		navigator.clipboard.writeText(inviteUrl);
		toast({ title: "Link copied to clipboard" });
	};

	if (loading) {
		return (
			<div className="flex items-center justify-center py-4">
				<Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
			</div>
		);
	}

	return (
		<div className="space-y-3">
			{inviteToken ? (
				<div className="flex gap-2">
					<Input value={inviteUrl} readOnly className="font-mono text-sm" />
					<Button variant="outline" onClick={copyLink}>
						<Copy className="h-4 w-4" />
					</Button>
				</div>
			) : (
				<Button onClick={createInvite} disabled={creating}>
					{creating ? (
						<Loader2 className="mr-2 h-4 w-4 animate-spin" />
					) : (
						<Link2 className="mr-2 h-4 w-4" />
					)}
					Generate Invite Link
				</Button>
			)}
		</div>
	);
}
