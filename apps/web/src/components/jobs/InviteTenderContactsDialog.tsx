"use client";

import { Check, Loader2, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import {
	createNotification,
	getUserIdFromProfileId,
} from "@/lib/notifications";

interface PreferredContact {
	id: string;
	subcontractor_id: string;
	subcontractor: {
		id: string;
		full_name: string;
		company_name: string | null;
	};
}

interface InviteTenderContactsDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	tenderId: string;
	tenderTitle: string;
	builderId: string;
	onSuccess?: () => void;
}

export default function InviteTenderContactsDialog({
	open,
	onOpenChange,
	tenderId,
	tenderTitle,
	builderId,
	onSuccess,
}: InviteTenderContactsDialogProps) {
	const [contacts, setContacts] = useState<PreferredContact[]>([]);
	const [existingInvites, setExistingInvites] = useState<Set<string>>(
		new Set(),
	);
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const [loading, setLoading] = useState(true);
	const [submitting, setSubmitting] = useState(false);

	useEffect(() => {
		if (open) fetchData();
	}, [open, builderId, tenderId]);

	const fetchData = async () => {
		setLoading(true);
		try {
			const [contactsRes, invitesRes] = await Promise.all([
				supabase
					.from("preferred_contacts")
					.select(`
            id,
            subcontractor_id,
            subcontractor:profiles!preferred_contacts_subcontractor_id_fkey(
              id,
              full_name,
              company_name
            )
          `)
					.eq("builder_id", builderId),
				supabase
					.from("tender_invites")
					.select("subcontractor_id")
					.eq("tender_id", tenderId),
			]);

			if (contactsRes.error) throw contactsRes.error;
			if (invitesRes.error) throw invitesRes.error;

			setContacts(contactsRes.data as PreferredContact[]);
			setExistingInvites(
				new Set((invitesRes.data || []).map((i: any) => i.subcontractor_id)),
			);
			setSelectedIds(new Set());
		} catch (error) {
			logger.error("Error fetching contacts for tender invite:", error);
			toast.error("Failed to load contacts");
		} finally {
			setLoading(false);
		}
	};

	const toggleContact = (subcontractorId: string) => {
		setSelectedIds((prev) => {
			const next = new Set(prev);
			if (next.has(subcontractorId)) next.delete(subcontractorId);
			else next.add(subcontractorId);
			return next;
		});
	};

	const handleSubmit = async () => {
		if (selectedIds.size === 0) return;
		setSubmitting(true);
		try {
			const invites = Array.from(selectedIds).map((subId) => ({
				tender_id: tenderId,
				subcontractor_id: subId,
			}));

			const { error } = await supabase
				.from("tender_invites")
				.insert(invites as any);
			if (error) throw error;

			for (const subId of selectedIds) {
				const userId = await getUserIdFromProfileId(subId);
				if (userId) {
					await createNotification({
						userId,
						type: "tender_invite",
						title: "Tender Invitation 📋",
						message: `You've been invited to respond to the tender "${tenderTitle}".`,
						link: `/subcontractor/tenders/${tenderId}`,
						tenderId,
					});
				}
			}

			toast.success(
				`Invited ${selectedIds.size} subcontractor${selectedIds.size > 1 ? "s" : ""}`,
			);
			onSuccess?.();
			onOpenChange(false);
		} catch (error: any) {
			logger.error("Error inviting contacts to tender:", error);
			toast.error(error.message || "Failed to send invitations");
		} finally {
			setSubmitting(false);
		}
	};

	const availableContacts = contacts.filter(
		(c) => !existingInvites.has(c.subcontractor_id),
	);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<UserPlus className="h-5 w-5 text-primary" />
						Invite Preferred Contacts
					</DialogTitle>
					<DialogDescription>
						Select contacts to invite to this tender. They'll receive a
						notification and can submit a response.
					</DialogDescription>
				</DialogHeader>

				{loading ? (
					<div className="flex items-center justify-center py-8">
						<Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
					</div>
				) : availableContacts.length === 0 ? (
					<div className="py-8 text-center text-muted-foreground">
						{contacts.length === 0
							? "No preferred contacts found. Add contacts from completed jobs first."
							: "All your preferred contacts have already been invited to this tender."}
					</div>
				) : (
					<>
						<ScrollArea className="max-h-[300px] pr-4">
							<div className="space-y-2">
								{availableContacts.map((contact) => (
									<label
										key={contact.id}
										className="flex cursor-pointer items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-secondary/50"
									>
										<Checkbox
											checked={selectedIds.has(contact.subcontractor_id)}
											onCheckedChange={() =>
												toggleContact(contact.subcontractor_id)
											}
										/>
										<div className="min-w-0 flex-1">
											<p className="truncate font-medium">
												{contact.subcontractor.full_name}
											</p>
											{contact.subcontractor.company_name && (
												<p className="truncate text-muted-foreground text-sm">
													{contact.subcontractor.company_name}
												</p>
											)}
										</div>
									</label>
								))}
							</div>
						</ScrollArea>

						{existingInvites.size > 0 && (
							<div className="flex items-center gap-1 text-muted-foreground text-sm">
								<Check className="h-4 w-4 text-green-500" />
								{existingInvites.size} contact
								{existingInvites.size > 1 ? "s" : ""} already invited
							</div>
						)}

						<div className="flex justify-end gap-2 pt-2">
							<Button variant="outline" onClick={() => onOpenChange(false)}>
								Cancel
							</Button>
							<Button
								onClick={handleSubmit}
								disabled={selectedIds.size === 0 || submitting}
							>
								{submitting ? (
									<>
										<Loader2 className="mr-2 h-4 w-4 animate-spin" />
										Inviting...
									</>
								) : (
									<>
										<UserPlus className="mr-2 h-4 w-4" />
										Invite {selectedIds.size > 0 ? `(${selectedIds.size})` : ""}
									</>
								)}
							</Button>
						</div>
					</>
				)}
			</DialogContent>
		</Dialog>
	);
}
