"use client";

import { Building2, Search, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

interface PreferredContact {
	id: string;
	subcontractor_id: string;
	subcontractor: {
		id: string;
		full_name: string;
		company_name: string | null;
	};
}

interface PreferredContactSelectorProps {
	selectedIds: string[];
	onSelectionChange: (ids: string[]) => void;
	/** Extra profile IDs to always include (e.g. from capacity panel) */
	extraProfileIds?: string[];
}

export default function PreferredContactSelector({
	selectedIds,
	onSelectionChange,
	extraProfileIds = [],
}: PreferredContactSelectorProps) {
	const { profile } = useAuth();
	const [contacts, setContacts] = useState<PreferredContact[]>([]);
	const [loading, setLoading] = useState(true);
	const [searchTerm, setSearchTerm] = useState("");

	useEffect(() => {
		if (profile) {
			fetchContacts();
		}
	}, [profile, extraProfileIds.join(",")]);

	const fetchContacts = async () => {
		if (!profile) return;

		try {
			const { data, error } = await supabase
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
				.eq("builder_id", profile.id)
				.order("created_at", { ascending: false });

			if (error) throw error;
			const result = (data as PreferredContact[]) || [];

			// Merge extra profiles that aren't already preferred contacts
			const existingIds = new Set(result.map((c) => c.subcontractor_id));
			const missingIds = extraProfileIds.filter((id) => !existingIds.has(id));

			if (missingIds.length > 0) {
				const { data: extraProfiles } = await supabase
					.from("profiles")
					.select("id, full_name, company_name")
					.in("id", missingIds);

				if (extraProfiles) {
					for (const ep of extraProfiles) {
						result.unshift({
							id: `extra-${ep.id}`,
							subcontractor_id: ep.id,
							subcontractor: {
								id: ep.id,
								full_name: ep.full_name,
								company_name: ep.company_name,
							},
						});
					}
				}
			}

			setContacts(result);
		} catch (error) {
			logger.error("Error fetching preferred contacts:", error);
		} finally {
			setLoading(false);
		}
	};

	const handleToggle = (subcontractorId: string) => {
		if (selectedIds.includes(subcontractorId)) {
			onSelectionChange(selectedIds.filter((id) => id !== subcontractorId));
		} else {
			onSelectionChange([...selectedIds, subcontractorId]);
		}
	};

	const handleSelectAll = () => {
		if (selectedIds.length === filteredContacts.length) {
			onSelectionChange([]);
		} else {
			onSelectionChange(filteredContacts.map((c) => c.subcontractor_id));
		}
	};

	const filteredContacts = contacts.filter(
		(contact) =>
			contact.subcontractor?.full_name
				?.toLowerCase()
				.includes(searchTerm.toLowerCase()) ||
			contact.subcontractor?.company_name
				?.toLowerCase()
				.includes(searchTerm.toLowerCase()),
	);

	if (loading) {
		return (
			<div className="space-y-2">
				{[1, 2, 3].map((i) => (
					<div key={i} className="h-12 animate-pulse rounded-md bg-muted" />
				))}
			</div>
		);
	}

	if (contacts.length === 0) {
		return (
			<div className="py-6 text-center text-muted-foreground">
				<Users className="mx-auto mb-2 h-8 w-8 opacity-50" />
				<p className="text-sm">No preferred contacts yet</p>
				<p className="mt-1 text-xs">
					Add subcontractors to your preferred list after working with them
				</p>
			</div>
		);
	}

	return (
		<div className="space-y-3">
			{/* Search */}
			<div className="relative">
				<Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
				<Input
					placeholder="Search contacts..."
					value={searchTerm}
					onChange={(e) => setSearchTerm(e.target.value)}
					className="pl-10"
				/>
			</div>

			{/* Select All */}
			<div className="flex items-center justify-between px-1">
				<button
					type="button"
					onClick={handleSelectAll}
					className="text-primary text-sm hover:underline"
				>
					{selectedIds.length === filteredContacts.length
						? "Deselect All"
						: "Select All"}
				</button>
				<span className="text-muted-foreground text-sm">
					{selectedIds.length} selected
				</span>
			</div>

			{/* Contact List */}
			<ScrollArea className="h-[200px] rounded-md border">
				<div className="space-y-1 p-2">
					{filteredContacts.map((contact) => (
						<label
							key={contact.id}
							htmlFor={`contact-${contact.subcontractor_id}`}
							className="flex cursor-pointer items-center space-x-3 rounded-md p-2 hover:bg-muted/50"
						>
							<Checkbox
								id={`contact-${contact.subcontractor_id}`}
								checked={selectedIds.includes(contact.subcontractor_id)}
								onCheckedChange={() => handleToggle(contact.subcontractor_id)}
							/>
							<div className="flex-1">
								<div className="font-medium text-sm">
									{contact.subcontractor?.full_name}
								</div>
								{contact.subcontractor?.company_name && (
									<div className="flex items-center gap-1 text-muted-foreground text-xs">
										<Building2 className="h-3 w-3" />
										{contact.subcontractor.company_name}
									</div>
								)}
							</div>
						</label>
					))}
					{filteredContacts.length === 0 && (
						<p className="py-4 text-center text-muted-foreground text-sm">
							No contacts match your search
						</p>
					)}
				</div>
			</ScrollArea>
		</div>
	);
}
