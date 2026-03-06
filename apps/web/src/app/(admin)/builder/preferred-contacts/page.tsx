"use client";
import { formatDistanceToNow } from "date-fns";
import {
	Briefcase,
	Filter,
	Mail,
	Phone,
	Plus,
	Search,
	Send,
	Trash2,
	UserPlus,
	X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import PageHeader from "@/components/portal/PageHeader";
import ProfileRatingBadge from "@/components/reviews/ProfileRatingBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";
import { SubcontractorProfileLink } from "@/components/profile/SubcontractorProfileLink";

const MAX_VISIBLE_TRADES = 2;

function TradeBadges({
	trades,
	maxVisible = MAX_VISIBLE_TRADES,
}: {
	trades: TradeType[];
	maxVisible?: number;
}) {
	if (!trades.length) return null;
	const visible = trades.slice(0, maxVisible);
	const remaining = trades.length - maxVisible;
	return (
		<div className="flex flex-wrap gap-1">
			{visible.map((trade) => (
				<Badge key={trade} variant="outline" className="text-xs">
					{TRADE_TYPE_LABELS[trade]}
				</Badge>
			))}
			{remaining > 0 && (
				<Badge variant="outline" className="text-xs">
					+{remaining} more
				</Badge>
			)}
		</div>
	);
}

interface PreferredContact {
	id: string;
	builder_id: string;
	subcontractor_id: string;
	notes: string | null;
	created_at: string;
	subcontractor: {
		id: string;
		full_name: string;
		email: string;
		phone: string | null;
		company_name: string | null;
	};
	rating?: { avgRating: number; totalReviews: number };
	trades?: TradeType[];
}

interface RecommendedSubcontractor {
	id: string;
	full_name: string;
	company_name: string | null;
	email: string;
	phone: string | null;
	jobs_completed: number;
	trades: TradeType[];
	avg_rating: number | null;
}

export default function PreferredContacts() {
	const { profile } = useAuth();
	const [contacts, setContacts] = useState<PreferredContact[]>([]);
	const [recommendations, setRecommendations] = useState<
		RecommendedSubcontractor[]
	>([]);
	const [loading, setLoading] = useState(true);
	const [loadingRecs, setLoadingRecs] = useState(true);
	const [addingId, setAddingId] = useState<string | null>(null);
	const [searchTerm, setSearchTerm] = useState("");
	const [selectedTrades, setSelectedTrades] = useState<TradeType[]>([]);

	const availableTrades = useMemo(() => {
		const set = new Set<TradeType>();
		contacts.forEach((c) => c.trades?.forEach((t) => set.add(t)));
		return Array.from(set).sort((a, b) =>
			TRADE_TYPE_LABELS[a].localeCompare(TRADE_TYPE_LABELS[b]),
		);
	}, [contacts]);

	const toggleTradeFilter = (trade: TradeType) => {
		setSelectedTrades((prev) =>
			prev.includes(trade) ? prev.filter((t) => t !== trade) : [...prev, trade],
		);
	};
	const clearTradeFilters = () => setSelectedTrades([]);

	useEffect(() => {
		if (profile) {
			fetchContacts();
			fetchRecommendations();
		}
	}, [profile]);

	const fetchContacts = async () => {
		if (!profile) return;

		try {
			const { data, error } = await supabase
				.from("preferred_contacts")
				.select(`
          *,
          subcontractor:profiles!preferred_contacts_subcontractor_id_fkey(
            id,
            full_name,
            email,
            phone,
            company_name
          )
        `)
				.eq("builder_id", profile.id)
				.order("created_at", { ascending: false });

			if (error) throw error;

			const rawContacts = (data || []) as PreferredContact[];
			const subIds = rawContacts.map((c) => c.subcontractor_id);
			let ratingsMap: Record<string, { avgRating: number; totalReviews: number }> =
				{};
			let tradesMap: Record<string, TradeType[]> = {};

			if (subIds.length > 0) {
				const { data: ratings } = await supabase
					.from("reviews")
					.select("reviewee_id, overall_rating")
					.in("reviewee_id", subIds)
					.eq("is_visible", true);

				if (ratings?.length) {
					const grouped: Record<string, number[]> = {};
					ratings.forEach((r) => {
						if (r.overall_rating == null) return;
						if (!grouped[r.reviewee_id]) grouped[r.reviewee_id] = [];
						grouped[r.reviewee_id].push(Number(r.overall_rating));
					});
					for (const [id, values] of Object.entries(grouped)) {
						const avg =
							values.reduce((a, b) => a + b, 0) / values.length;
						ratingsMap[id] = {
							avgRating: Math.round(avg * 10) / 10,
							totalReviews: values.length,
						};
					}
				}

				const { data: subProfiles } = await supabase
					.from("subcontractor_profiles")
					.select("profile_id, trades")
					.in("profile_id", subIds);
				if (subProfiles) {
					subProfiles.forEach((sp) => {
						tradesMap[sp.profile_id] = (sp.trades || []) as TradeType[];
					});
				}
			}

			const contactsWithDetails: PreferredContact[] = rawContacts.map((c) => ({
				...c,
				rating: ratingsMap[c.subcontractor_id] ?? {
					avgRating: 0,
					totalReviews: 0,
				},
				trades: tradesMap[c.subcontractor_id] ?? [],
			}));
			setContacts(contactsWithDetails);
		} catch (error) {
			logger.error("Error fetching preferred contacts:", error);
			toast.error("Failed to load preferred contacts");
		} finally {
			setLoading(false);
		}
	};

	const fetchRecommendations = async () => {
		if (!profile) return;

		try {
			// Get subcontractors who have completed jobs with this builder
			// but are NOT already in preferred contacts
			const { data: completedJobs, error: jobsError } = await supabase
				.from("jobs")
				.select(`
          id,
          bids!inner(
            subcontractor_id,
            status
          )
        `)
				.eq("builder_id", profile.id)
				.eq("status", "completed")
				.eq("bids.status", "accepted");

			if (jobsError) throw jobsError;

			// Get existing preferred contact IDs
			const { data: existingContacts, error: contactsError } = await supabase
				.from("preferred_contacts")
				.select("subcontractor_id")
				.eq("builder_id", profile.id);

			if (contactsError) throw contactsError;

			const existingIds = new Set(
				existingContacts?.map((c) => c.subcontractor_id) || [],
			);

			// Count jobs per subcontractor and filter out existing contacts
			const subContractorJobCounts: Record<string, number> = {};
			completedJobs?.forEach((job) => {
				job.bids?.forEach((bid: any) => {
					if (!existingIds.has(bid.subcontractor_id)) {
						subContractorJobCounts[bid.subcontractor_id] =
							(subContractorJobCounts[bid.subcontractor_id] || 0) + 1;
					}
				});
			});

			const subIds = Object.keys(subContractorJobCounts);
			if (subIds.length === 0) {
				setRecommendations([]);
				setLoadingRecs(false);
				return;
			}

			// Fetch subcontractor details
			const { data: subProfiles, error: profilesError } = await supabase
				.from("profiles")
				.select(`
          id,
          full_name,
          company_name,
          email,
          phone
        `)
				.in("id", subIds);

			if (profilesError) throw profilesError;

			// Fetch subcontractor profiles for trades
			const { data: subDetails, error: detailsError } = await supabase
				.from("subcontractor_profiles")
				.select("profile_id, trades")
				.in("profile_id", subIds);

			if (detailsError) throw detailsError;

			// Fetch average ratings for these subcontractors
			const { data: ratings, error: ratingsError } = await supabase
				.from("reviews")
				.select("reviewee_id, overall_rating")
				.in("reviewee_id", subIds)
				.eq("is_visible", true);

			if (ratingsError) throw ratingsError;

			// Calculate average ratings per subcontractor
			const avgRatings: Record<string, { total: number; count: number }> = {};
			ratings?.forEach((r) => {
				if (r.overall_rating) {
					if (!avgRatings[r.reviewee_id]) {
						avgRatings[r.reviewee_id] = { total: 0, count: 0 };
					}
					avgRatings[r.reviewee_id].total += Number(r.overall_rating);
					avgRatings[r.reviewee_id].count += 1;
				}
			});

			// Build trades map
			const tradesMap: Record<string, TradeType[]> = {};
			subDetails?.forEach((s) => {
				tradesMap[s.profile_id] = s.trades as TradeType[];
			});

			// Build recommendations
			const recs: RecommendedSubcontractor[] = (subProfiles || []).map((p) => ({
				id: p.id,
				full_name: p.full_name,
				company_name: p.company_name,
				email: p.email,
				phone: p.phone,
				jobs_completed: subContractorJobCounts[p.id] || 0,
				trades: tradesMap[p.id] || [],
				avg_rating: avgRatings[p.id]
					? avgRatings[p.id].total / avgRatings[p.id].count
					: null,
			}));

			// Sort by jobs completed (most first)
			recs.sort((a, b) => b.jobs_completed - a.jobs_completed);

			setRecommendations(recs);
		} catch (error) {
			logger.error("Error fetching recommendations:", error);
		} finally {
			setLoadingRecs(false);
		}
	};

	const addToPreferred = async (subcontractor: RecommendedSubcontractor) => {
		if (!profile) return;
		setAddingId(subcontractor.id);

		try {
			const { error } = await supabase.from("preferred_contacts").insert({
				builder_id: profile.id,
				subcontractor_id: subcontractor.id,
			});

			if (error) throw error;

			// Refresh both lists
			await Promise.all([fetchContacts(), fetchRecommendations()]);
			toast.success(`${subcontractor.full_name} added to preferred contacts`);
		} catch (error) {
			logger.error("Error adding to preferred:", error);
			toast.error("Failed to add contact");
		} finally {
			setAddingId(null);
		}
	};

	const removeContact = async (contactId: string) => {
		try {
			const { error } = await supabase
				.from("preferred_contacts")
				.delete()
				.eq("id", contactId);

			if (error) throw error;

			setContacts(contacts.filter((c) => c.id !== contactId));
			// Refresh recommendations to show the removed contact
			fetchRecommendations();
			toast.success("Contact removed from preferred list");
		} catch (error) {
			logger.error("Error removing contact:", error);
			toast.error("Failed to remove contact");
		}
	};

	const filteredContacts = useMemo(() => {
		const searchLower = searchTerm.toLowerCase();
		return contacts.filter((contact) => {
			const nameMatch = contact.subcontractor?.full_name
				?.toLowerCase()
				.includes(searchLower);
			const companyMatch = contact.subcontractor?.company_name
				?.toLowerCase()
				.includes(searchLower);
			const emailMatch = contact.subcontractor?.email
				?.toLowerCase()
				.includes(searchLower);
			const tradeMatch = contact.trades?.some((trade) =>
				TRADE_TYPE_LABELS[trade]?.toLowerCase().includes(searchLower),
			);
			const searchMatches =
				nameMatch || companyMatch || emailMatch || tradeMatch;
			if (selectedTrades.length === 0) return searchMatches;
			const hasSelectedTrade = contact.trades?.some((t) =>
				selectedTrades.includes(t),
			);
			return searchMatches && hasSelectedTrade;
		});
	}, [contacts, searchTerm, selectedTrades]);

	return (
		<div className="space-y-6">
				<PageHeader
					title="Preferred Contacts"
					description="Your favourite subcontractors for quick access"
				/>

				{/* Recommendations Section */}
				{!loadingRecs && recommendations.length > 0 && (
					<div className="space-y-4">
						<div className="flex items-center gap-2">
							<Briefcase className="h-5 w-5 text-primary" />
							<h2 className="font-semibold text-foreground text-lg">
								Recommended for You
							</h2>
							<Badge variant="secondary" className="ml-2">
								{recommendations.length} subbie
								{recommendations.length !== 1 ? "s" : ""} you've worked with
							</Badge>
						</div>
						<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
							{recommendations.slice(0, 6).map((sub) => (
								<Card
									key={sub.id}
									className="border-primary/30 border-dashed bg-primary/5"
								>
									<CardHeader className="pb-3">
										<div className="flex items-start justify-between">
											<div className="min-w-0 flex-1">
												<div className="flex flex-wrap items-center gap-2">
													<CardTitle className="truncate text-lg">
														{sub.full_name}
													</CardTitle>
													<ProfileRatingBadge
														avgRating={sub.avg_rating ?? 0}
														totalReviews={0}
														size="sm"
														showCount={false}
														profileId={sub.id}
														clickable={false}
													/>
												</div>
												{sub.company_name && (
													<p className="truncate text-muted-foreground text-sm">
														{sub.company_name}
													</p>
												)}
											</div>
											<Button
												size="sm"
												onClick={() => addToPreferred(sub)}
												disabled={addingId === sub.id}
												className="ml-2 shrink-0"
											>
												<Plus className="mr-1 h-4 w-4" />
												Add
											</Button>
										</div>
									</CardHeader>
									<CardContent className="space-y-3">
										<div className="flex items-center gap-4 text-sm">
											<span className="text-muted-foreground">
												<span className="font-medium text-foreground">
													{sub.jobs_completed}
												</span>{" "}
												job{sub.jobs_completed !== 1 ? "s" : ""} together
											</span>
										</div>
										<TradeBadges trades={sub.trades} />
										<Button
											size="sm"
											className="w-full"
											asChild
										>
											<Link
												href={`/builder/post-job?invite=${sub.id}`}
											>
												<Send className="mr-1 h-4 w-4" />
												Work With Again
											</Link>
										</Button>
									</CardContent>
								</Card>
							))}
						</div>
						{recommendations.length > 6 && (
							<p className="text-center text-muted-foreground text-sm">
								And {recommendations.length - 6} more subcontractors you've
								worked with
							</p>
						)}
					</div>
				)}

				{/* Search and Filter */}
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center">
					<div className="relative max-w-md flex-1">
						<Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
						<Input
							placeholder="Search contacts..."
							value={searchTerm}
							onChange={(e) => setSearchTerm(e.target.value)}
							className="pl-10"
						/>
					</div>
					{availableTrades.length > 0 && (
						<Popover>
							<PopoverTrigger asChild>
								<Button variant="outline" className="gap-2">
									<Filter className="h-4 w-4" />
									Filter by Trade
									{selectedTrades.length > 0 && (
										<Badge
											variant="secondary"
											className="ml-1 h-5 px-1.5"
										>
											{selectedTrades.length}
										</Badge>
									)}
								</Button>
							</PopoverTrigger>
							<PopoverContent
								className="w-72 bg-popover p-3"
								align="start"
							>
								<div className="space-y-3">
									<div className="flex items-center justify-between">
										<span className="text-sm font-medium">
											Filter by Trade
										</span>
										{selectedTrades.length > 0 && (
											<Button
												variant="ghost"
												size="sm"
												onClick={clearTradeFilters}
												className="h-auto px-2 py-1 text-xs"
											>
												Clear all
											</Button>
										)}
									</div>
									<div className="max-h-64 space-y-2 overflow-y-auto">
										{availableTrades.map((trade) => (
											<label
												key={trade}
												className="flex cursor-pointer items-center gap-2 rounded-md p-1.5 transition-colors hover:bg-muted/50"
											>
												<Checkbox
													checked={selectedTrades.includes(trade)}
													onCheckedChange={() =>
														toggleTradeFilter(trade)
													}
												/>
												<span className="text-sm">
													{TRADE_TYPE_LABELS[trade]}
												</span>
											</label>
										))}
									</div>
								</div>
							</PopoverContent>
						</Popover>
					)}
				</div>

				{/* Active trade filters */}
				{selectedTrades.length > 0 && (
					<div className="flex flex-wrap items-center gap-2">
						{selectedTrades.map((trade) => (
							<Badge
								key={trade}
								variant="secondary"
								className="gap-1 pr-1"
							>
								{TRADE_TYPE_LABELS[trade]}
								<button
									type="button"
									onClick={() => toggleTradeFilter(trade)}
									className="ml-1 rounded-full p-0.5 hover:bg-muted"
									aria-label={`Remove ${TRADE_TYPE_LABELS[trade]} filter`}
								>
									<X className="h-3 w-3" />
								</button>
							</Badge>
						))}
						<Button
							variant="ghost"
							size="sm"
							onClick={clearTradeFilters}
							className="h-6 text-xs text-muted-foreground"
						>
							Clear all
						</Button>
					</div>
				)}

				{/* Contacts Grid */}
				{loading ? (
					<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
						{[1, 2, 3].map((i) => (
							<Skeleton key={i} className="h-48" />
						))}
					</div>
				) : filteredContacts.length === 0 ? (
					<Card>
						<CardContent className="flex flex-col items-center justify-center py-12">
							<UserPlus className="mb-4 h-12 w-12 text-muted-foreground" />
							<h3 className="mb-2 font-semibold text-foreground text-lg">
								{searchTerm ? "No contacts found" : "No preferred contacts yet"}
							</h3>
							<p className="max-w-md text-center text-muted-foreground">
								{searchTerm
									? "Try adjusting your search terms"
									: recommendations.length > 0
										? "Add subcontractors from your recommendations above to get started."
										: "When you find subcontractors you love working with, add them to your preferred list for quick access on future jobs."}
							</p>
						</CardContent>
					</Card>
				) : (
					<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
						{filteredContacts.map((contact) => (
							<Card
								key={contact.id}
								className="transition-shadow hover:shadow-md"
							>
								<CardHeader className="pb-3">
									<div className="flex items-start justify-between">
										<div className="min-w-0 flex-1">
											<div className="flex flex-wrap items-center gap-2">
												<CardTitle className="text-lg">
													<SubcontractorProfileLink
														profileId={contact.subcontractor_id}
														displayName={
															contact.subcontractor?.full_name ?? "Subcontractor"
														}
														companyName={contact.subcontractor?.company_name}
													/>
												</CardTitle>
												<ProfileRatingBadge
													avgRating={
														contact.rating?.avgRating ?? 0
													}
													totalReviews={
														contact.rating?.totalReviews ?? 0
													}
													size="sm"
													profileId={contact.subcontractor_id}
													profileName={
														contact.subcontractor?.full_name
													}
												/>
											</div>
											{contact.subcontractor?.company_name && (
												<p className="text-muted-foreground text-sm">
													<SubcontractorProfileLink
														profileId={contact.subcontractor_id}
														displayName={contact.subcontractor.company_name}
														className="text-muted-foreground hover:text-primary"
													/>
												</p>
											)}
										</div>
										<Button
											variant="ghost"
											size="icon"
											onClick={() => removeContact(contact.id)}
											className="text-muted-foreground hover:text-destructive shrink-0"
										>
											<Trash2 className="h-4 w-4" />
										</Button>
									</div>
								</CardHeader>
								<CardContent className="space-y-3">
									<TradeBadges trades={contact.trades ?? []} />
									<div className="flex items-center gap-2 text-muted-foreground text-sm">
										<Mail className="h-4 w-4 shrink-0" />
										<a
											href={`mailto:${contact.subcontractor?.email}`}
											className="hover:text-primary"
										>
											{contact.subcontractor?.email}
										</a>
									</div>
									{contact.subcontractor?.phone && (
										<div className="flex items-center gap-2 text-muted-foreground text-sm">
											<Phone className="h-4 w-4 shrink-0" />
											<a
												href={`tel:${contact.subcontractor.phone}`}
												className="hover:text-primary"
											>
												{contact.subcontractor.phone}
											</a>
										</div>
									)}
									{contact.notes && (
										<p className="text-muted-foreground text-sm italic">
											"{contact.notes}"
										</p>
									)}
									<p className="text-muted-foreground text-xs">
										Added{" "}
										{formatDistanceToNow(new Date(contact.created_at), {
											addSuffix: true,
										})}
									</p>
									<Button
										size="sm"
										className="mt-2 w-full"
										asChild
									>
										<Link
											href={`/builder/post-job?invite=${contact.subcontractor_id}`}
										>
											<Send className="mr-1 h-4 w-4" />
											Work With Again
										</Link>
									</Button>
								</CardContent>
							</Card>
						))}
					</div>
				)}
			</div>
	);
}
