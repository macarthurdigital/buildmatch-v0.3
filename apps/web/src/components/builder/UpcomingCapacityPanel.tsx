"use client";
import { format } from "date-fns";
import { ArrowRight, Calendar, MapPin, Users, Wrench } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";

interface CapacityEntry {
	id: string;
	profile_id: string;
	trade: TradeType;
	service_area: string;
	state: string | null;
	start_date: string;
	end_date: string;
	preferred_job_size: string | null;
	notes: string | null;
	workers_available: number | null;
	profile?: { full_name: string; company_name: string | null };
}

export default function UpcomingCapacityPanel() {
	const { profile } = useAuth();
	const [entries, setEntries] = useState<CapacityEntry[]>([]);
	const [loading, setLoading] = useState(true);

	useEffect(() => {
		if (profile) fetchCapacity();
	}, [profile]);

	const fetchCapacity = async () => {
		if (!profile) return;
		try {
			// Table may be missing from generated types; assert result shape to avoid deep inference and table-type errors
			const result = await (supabase as any)
				.from("subcontractor_capacity")
				.select(
					"*, profile:profiles!subcontractor_capacity_profile_id_fkey(full_name, company_name)",
				)
				.gte("end_date", new Date().toISOString().split("T")[0])
				.order("start_date", { ascending: true })
				.limit(6);
			const { data, error } = result as {
				data: CapacityEntry[] | null;
				error: unknown;
			};

			if (error) throw error;
			setEntries(data || []);
		} catch (err) {
			logger.error("Error fetching capacity:", err);
		} finally {
			setLoading(false);
		}
	};

	if (loading) {
		return (
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2 text-lg">
						<Users className="h-5 w-5" />
						Upcoming Capacity in Your Area
					</CardTitle>
				</CardHeader>
				<CardContent>
					<div className="space-y-3">
						{[1, 2, 3].map((i) => (
							<div key={i} className="h-20 animate-pulse rounded-lg bg-muted" />
						))}
					</div>
				</CardContent>
			</Card>
		);
	}

	if (entries.length === 0) {
		return (
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2 text-lg">
						<Users className="h-5 w-5" />
						Upcoming Capacity in Your Area
					</CardTitle>
				</CardHeader>
				<CardContent>
					<div className="py-6 text-center text-muted-foreground">
						<Calendar className="mx-auto mb-2 h-10 w-10 opacity-40" />
						<p className="text-sm">
							No subcontractors have listed upcoming capacity yet.
						</p>
					</div>
					<p className="mt-3 text-center text-muted-foreground text-xs italic">
						All eligible subcontractors remain available to tender.
					</p>
				</CardContent>
			</Card>
		);
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2 text-lg">
					<Users className="h-5 w-5" />
					Upcoming Capacity in Your Area
				</CardTitle>
				<CardDescription>
					Subcontractors with upcoming availability
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-3">
				{entries.map((entry) => (
					<div
						key={entry.id}
						className="rounded-lg border border-border p-3 transition-colors hover:bg-secondary/30"
					>
						<div className="flex items-start justify-between gap-3">
							<div className="min-w-0 flex-1 space-y-1.5">
								{entry.profile?.full_name && (
									<p className="truncate font-semibold text-sm">
										{entry.profile.full_name}
										{entry.profile.company_name && (
											<span className="font-normal text-muted-foreground">
												{" "}
												· {entry.profile.company_name}
											</span>
										)}
									</p>
								)}
								<div className="flex items-center gap-2">
									<Wrench className="h-4 w-4 shrink-0 text-primary" />
									<span className="truncate font-medium text-sm">
										{TRADE_TYPE_LABELS[entry.trade]}
									</span>
								</div>
								<div className="flex items-center gap-2 text-muted-foreground text-xs">
									<MapPin className="h-3.5 w-3.5 shrink-0" />
									<span>
										{entry.service_area}
										{entry.state ? `, ${entry.state}` : ""}
									</span>
								</div>
								<div className="flex items-center gap-2 text-muted-foreground text-xs">
									<Calendar className="h-3.5 w-3.5 shrink-0" />
									<span>
										{format(new Date(entry.start_date), "dd MMM")} –{" "}
										{format(new Date(entry.end_date), "dd MMM yyyy")}
									</span>
								</div>
								{entry.workers_available && entry.workers_available > 0 && (
									<div className="flex items-center gap-2 text-muted-foreground text-xs">
										<Users className="h-3.5 w-3.5 shrink-0" />
										<span>
											{entry.workers_available} worker
											{entry.workers_available !== 1 ? "s" : ""} available
										</span>
									</div>
								)}
								{entry.preferred_job_size &&
									entry.preferred_job_size !== "any" && (
										<Badge variant="secondary" className="mt-1 text-xs">
											{entry.preferred_job_size === "small"
												? "Small jobs"
												: entry.preferred_job_size === "medium"
													? "Medium jobs"
													: "Large jobs"}
										</Badge>
									)}
							</div>
							<Link
								href={`/builder/post-job?isPrivate=true&inviteSubcontractorId=${entry.profile_id}&tradeType=${entry.trade}`}
							>
								<Button
									size="sm"
									variant="outline"
									className="shrink-0 text-xs"
								>
									Start Job Request
								</Button>
							</Link>
						</div>
					</div>
				))}

				<p className="mt-4 text-center text-muted-foreground text-xs italic">
					All eligible subcontractors remain available to tender.
				</p>
			</CardContent>
		</Card>
	);
}
