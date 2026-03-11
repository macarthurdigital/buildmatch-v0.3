"use client";
import { formatDistanceToNow } from "date-fns";
import {
	Briefcase,
	Filter,
	Plus,
	Search,
	Send,
	Trash2,
	UserPlus,
	X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import ProfileRatingBadge from "@/components/reviews/ProfileRatingBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";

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

export default function BuilderPreferredContactsPage() {
	const { profile } = useAuth();
	const router = useRouter();
	const [contacts, setContacts] = useState<PreferredContact[]>([]);
	const [recommendations, setRecommendations] = useState<
		RecommendedSubcontractor[]
	>([]);
	const [loading, setLoading] = useState(true);
	const [loadingRecs, setLoadingRecs] = useState(true);
	const [addingId, setAddingId] = useState<string | null>(null);
	const [searchTerm, setSearchTerm] = useState("");
	const [selectedTrades, setSelectedTrades] = useState<TradeType[]>([]);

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
				.select(
					"*, subcontractor:profiles!preferred_contacts_subcontractor_id_fkey(id, full_name, email, phone, company_name)",
				)
				.eq("builder_id", profile.id)
				.order("created_at", { ascending: false });
			if (error) throw error;
			const subIds = data?.map((c) => c.subcontractor_id) || [];
			const ratingsMap: Record<
				string,
				{ avgRating: number; totalReviews: number }
			> = {};
			const tradesMap: Record<string, TradeType[]> = {};
			if (subIds.length > 0) {
				const { data: ratings } = await supabase
					.from("reviews")
					.select("reviewee_id, rating")
					.in("reviewee_id", subIds)
					.eq("is_visible", true);
				if (ratings) {
					const grouped: Record<string, number[]> = {};
					ratings.forEach((r) => {
						if (!grouped[r.reviewee_id]) grouped[r.reviewee_id] = [];
						grouped[r.reviewee_id].push(r.rating);
					});
					for (const [id, ratingList] of Object.entries(grouped)) {
						const avg =
							ratingList.reduce((a, b) => a + b, 0) / ratingList.length;
						ratingsMap[id] = {
							avgRating: Math.round(avg * 10) / 10,
							totalReviews: ratingList.length,
						};
					}
				}
				const { data: subProfiles } = await supabase
					.from("subcontractor_profiles")
					.select("profile_id, trades")
					.in("profile_id", subIds);
				if (subProfiles)
					subProfiles.forEach((sp) => {
						tradesMap[sp.profile_id] = (sp.trades as TradeType[]) || [];
					});
			}
			const contactsWithDetails = (data || []).map((c) => ({
				...c,
				rating: ratingsMap[c.subcontractor_id] || {
					avgRating: 0,
					totalReviews: 0,
				},
				trades: tradesMap[c.subcontractor_id] || [],
			}));
			setContacts(contactsWithDetails as PreferredContact[]);
		} catch (error) {
			logger.error("Error fetching preferred contacts:", error);
			toast({
				title: "Error",
				description: "Failed to load preferred contacts",
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	const fetchRecommendations = async () => {
		if (!profile) return;
		try {
			const { data: completedJobs, error: jobsError } = await supabase
				.from("jobs")
				.select("id, bids!inner(subcontractor_id, status)")
				.eq("builder_id", profile.id)
				.eq("status", "completed")
				.eq("bids.status", "accepted");
			if (jobsError) throw jobsError;
			const { data: existingContacts } = await supabase
				.from("preferred_contacts")
				.select("subcontractor_id")
				.eq("builder_id", profile.id);
			const existingIds = new Set(
				existingContacts?.map((c) => c.subcontractor_id) || [],
			);
			const subContractorJobCounts: Record<string, number> = {};
			completedJobs?.forEach((job) => {
				((job as { bids?: { subcontractor_id: string }[] }).bids || []).forEach(
					(bid) => {
						if (!existingIds.has(bid.subcontractor_id)) {
							subContractorJobCounts[bid.subcontractor_id] =
								(subContractorJobCounts[bid.subcontractor_id] || 0) + 1;
						}
					},
				);
			});
			const subIds = Object.keys(subContractorJobCounts);
			if (subIds.length === 0) {
				setRecommendations([]);
				setLoadingRecs(false);
				return;
			}
			const { data: subProfiles, error: profilesError } = await supabase
				.from("profiles")
				.select("id, full_name, company_name, email, phone")
				.in("id", subIds);
			if (profilesError) throw profilesError;
			const { data: subDetails } = await supabase
				.from("subcontractor_profiles")
				.select("profile_id, trades")
				.in("profile_id", subIds);
			const { data: ratings } = await supabase
				.from("reviews")
				.select("reviewee_id, overall_rating")
				.in("reviewee_id", subIds)
				.eq("is_visible", true);
			const avgRatings: Record<string, { total: number; count: number }> = {};
			ratings?.forEach((r) => {
				const val =
					(r as { overall_rating?: number }).overall_rating ??
					(r as { rating?: number }).rating;
				if (val != null) {
					if (!avgRatings[r.reviewee_id])
						avgRatings[r.reviewee_id] = { total: 0, count: 0 };
					avgRatings[r.reviewee_id].total += Number(val);
					avgRatings[r.reviewee_id].count += 1;
				}
			});
			const tradesMap: Record<string, TradeType[]> = {};
			subDetails?.forEach((s) => {
				tradesMap[s.profile_id] = (s.trades as TradeType[]) || [];
			});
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
			const { error } = await supabase
				.from("preferred_contacts")
				.insert({ builder_id: profile.id, subcontractor_id: subcontractor.id });
			if (error) throw error;
			await Promise.all([fetchContacts(), fetchRecommendations()]);
			toast({
				title: "Added",
				description: `${subcontractor.full_name} added to preferred contacts`,
			});
		} catch (error) {
			logger.error("Error adding to preferred:", error);
			toast({
				title: "Error",
				description: "Failed to add contact",
				variant: "destructive",
			});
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
			fetchRecommendations();
			toast({
				title: "Removed",
				description: "Contact removed from preferred list",
			});
		} catch (error) {
			logger.error("Error removing contact:", error);
			toast({
				title: "Error",
				description: "Failed to remove contact",
				variant: "destructive",
			});
		}
	};

	const handleWorkWithAgain = (
		subcontractorId: string,
		trades?: TradeType[],
	) => {
		const trade = trades?.[0] || "";
		router.push(
			`/builder/post-job?invite=${encodeURIComponent(subcontractorId)}&private=1&trade=${encodeURIComponent(trade)}`,
		);
	};

	const availableTrades = useMemo(() => {
		const tradesSet = new Set<TradeType>();
		contacts.forEach((contact) =>
			contact.trades?.forEach((t) => tradesSet.add(t)),
		);
		return Array.from(tradesSet).sort((a, b) =>
			TRADE_TYPE_LABELS[a].localeCompare(TRADE_TYPE_LABELS[b]),
		);
	}, [contacts]);

	const toggleTradeFilter = (trade: TradeType) => {
		setSelectedTrades((prev) =>
			prev.includes(trade) ? prev.filter((t) => t !== trade) : [...prev, trade],
		);
	};

	const filteredContacts = contacts.filter((contact) => {
		const searchLower = searchTerm.toLowerCase();
		const nameMatch = contact.subcontractor?.full_name
			?.toLowerCase()
			.includes(searchLower);
		const companyMatch = contact.subcontractor?.company_name
			?.toLowerCase()
			.includes(searchLower);
		const tradeMatch = contact.trades?.some((t) =>
			TRADE_TYPE_LABELS[t]?.toLowerCase().includes(searchLower),
		);
		const searchMatches = nameMatch || companyMatch || tradeMatch;
		if (selectedTrades.length === 0) return searchMatches;
		const hasSelectedTrade = contact.trades?.some((t) =>
			selectedTrades.includes(t),
		);
		return searchMatches && hasSelectedTrade;
	});

	return (
		<div className="space-y-8">
			<div>
				<h1 className="font-bold text-2xl text-foreground">
					Preferred Contacts
				</h1>
				<p className="text-muted-foreground">
					Your favourite subcontractors for quick access
				</p>
			</div>

			{!loadingRecs && recommendations.length > 0 && (
				<div className="space-y-4">
					<div className="flex items-center gap-2">
						<Briefcase className="h-5 w-5 text-primary" />
						<h2 className="font-semibold text-foreground text-lg">
							Recommended for You
						</h2>
						<Badge variant="secondary" className="ml-2">
							{recommendations.length} subbie
							{recommendations.length !== 1 ? "s" : ""} you&apos;ve worked with
						</Badge>
					</div>
					<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
						{recommendations.slice(0, 6).map((sub) => (
							<Card
								key={sub.id}
								className="border-primary/30 border-dashed bg-primary/5"
							>
								<CardHeader className="pb-3">
									<div className="flex min-w-0 items-start justify-between">
										<div className="min-w-0 flex-1">
											<div className="flex flex-wrap items-center gap-2">
												<button
													type="button"
													onClick={() =>
														router.push(`/builder/subcontractor/${sub.id}`)
													}
													className="truncate text-left font-semibold text-lg hover:text-primary"
												>
													{sub.full_name}
												</button>
												<ProfileRatingBadge
													avgRating={sub.avg_rating || 0}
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
											<Plus className="mr-1 h-4 w-4" /> Add
										</Button>
									</div>
								</CardHeader>
								<CardContent className="space-y-3">
									<span className="text-muted-foreground text-sm">
										<span className="font-medium text-foreground">
											{sub.jobs_completed}
										</span>{" "}
										job{sub.jobs_completed !== 1 ? "s" : ""} together
									</span>
									{sub.trades.length > 0 && (
										<div className="flex flex-wrap gap-1">
											{sub.trades.slice(0, 2).map((trade) => (
												<Badge
													key={trade}
													variant="outline"
													className="text-xs"
												>
													{TRADE_TYPE_LABELS[trade]}
												</Badge>
											))}
											{sub.trades.length > 2 && (
												<Badge variant="outline" className="text-xs">
													+{sub.trades.length - 2} more
												</Badge>
											)}
										</div>
									)}
									<Button
										size="sm"
										onClick={() => handleWorkWithAgain(sub.id, sub.trades)}
										className="w-full"
									>
										<Send className="mr-1 h-4 w-4" /> Work With Again
									</Button>
								</CardContent>
							</Card>
						))}
					</div>
					{recommendations.length > 6 && (
						<p className="text-center text-muted-foreground text-sm">
							And {recommendations.length - 6} more subcontractors you&apos;ve
							worked with
						</p>
					)}
				</div>
			)}

			<div className="flex flex-col gap-3 sm:flex-row">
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
								<Filter className="h-4 w-4" /> Filter by Trade
								{selectedTrades.length > 0 && (
									<Badge variant="secondary" className="ml-1 h-5 px-1.5">
										{selectedTrades.length}
									</Badge>
								)}
							</Button>
						</PopoverTrigger>
						<PopoverContent align="start" className="w-72 bg-popover p-3">
							<div className="space-y-3">
								<div className="flex items-center justify-between">
									<span className="font-medium text-sm">Filter by Trade</span>
									{selectedTrades.length > 0 && (
										<Button
											variant="ghost"
											size="sm"
											onClick={() => setSelectedTrades([])}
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
											className="flex cursor-pointer items-center gap-2 rounded-md p-1.5 hover:bg-muted/50"
										>
											<Checkbox
												checked={selectedTrades.includes(trade)}
												onCheckedChange={() => toggleTradeFilter(trade)}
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

			{selectedTrades.length > 0 && (
				<div className="flex flex-wrap gap-2">
					{selectedTrades.map((trade) => (
						<Badge key={trade} variant="secondary" className="gap-1 pr-1">
							{TRADE_TYPE_LABELS[trade]}
							<button
								type="button"
								onClick={() => toggleTradeFilter(trade)}
								className="ml-1 rounded-full p-0.5 hover:bg-muted"
							>
								<X className="h-3 w-3" />
							</button>
						</Badge>
					))}
					<Button
						variant="ghost"
						size="sm"
						onClick={() => setSelectedTrades([])}
						className="h-6 text-muted-foreground text-xs"
					>
						Clear all
					</Button>
				</div>
			)}

			{loading ? (
				<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
					{[1, 2, 3].map((i) => (
						<div key={i} className="h-48 animate-pulse rounded-lg bg-muted" />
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
								<div className="flex min-w-0 items-start justify-between">
									<div className="min-w-0 flex-1">
										<div className="flex flex-wrap items-center gap-2">
											<button
												type="button"
												onClick={() =>
													router.push(
														`/builder/subcontractor/${contact.subcontractor_id}`,
													)
												}
												className="truncate text-left font-semibold text-lg hover:text-primary"
											>
												{contact.subcontractor?.full_name}
											</button>
											<ProfileRatingBadge
												avgRating={contact.rating?.avgRating || 0}
												totalReviews={contact.rating?.totalReviews || 0}
												size="sm"
												profileId={contact.subcontractor_id}
												profileName={contact.subcontractor?.full_name}
											/>
										</div>
										{contact.subcontractor?.company_name && (
											<p className="truncate text-muted-foreground text-sm">
												{contact.subcontractor.company_name}
											</p>
										)}
									</div>
									<Button
										variant="ghost"
										size="icon"
										onClick={() => removeContact(contact.id)}
										className="shrink-0 text-muted-foreground hover:text-destructive"
									>
										<Trash2 className="h-4 w-4" />
									</Button>
								</div>
							</CardHeader>
							<CardContent className="space-y-3">
								{contact.trades && contact.trades.length > 0 && (
									<div className="flex flex-wrap gap-1">
										{contact.trades.slice(0, 2).map((trade) => (
											<Badge key={trade} variant="outline" className="text-xs">
												{TRADE_TYPE_LABELS[trade]}
											</Badge>
										))}
										{contact.trades.length > 2 && (
											<Badge variant="outline" className="text-xs">
												+{contact.trades.length - 2} more
											</Badge>
										)}
									</div>
								)}
								{contact.notes && (
									<p className="text-muted-foreground text-sm italic">
										&quot;{contact.notes}&quot;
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
									onClick={() =>
										handleWorkWithAgain(
											contact.subcontractor_id,
											contact.trades,
										)
									}
									className="mt-2 w-full"
								>
									<Send className="mr-1 h-4 w-4" /> Work With Again
								</Button>
							</CardContent>
						</Card>
					))}
				</div>
			)}
		</div>
	);
}
