"use client";

import { Calendar, MapPin, Wrench, Users } from "lucide-react";
import { format } from "date-fns";
import Link from "next/link";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { TRADE_TYPE_LABELS } from "@/lib/types";
import {
	useUpcomingCapacity,
	type UpcomingCapacityEntry,
} from "@/hooks/useUpcomingCapacity";
import { Plus } from "lucide-react";

function displayName(entry: UpcomingCapacityEntry): {
	primary: string;
	secondary: string | null;
} {
	const primary =
		entry.profile?.full_name?.trim() || "Subcontractor";
	const secondary = entry.profile?.company_name?.trim() || null;
	return { primary, secondary };
}

function preferredJobSizeLabel(size: string): string {
	if (size === "small") return "Small jobs";
	if (size === "medium") return "Medium jobs";
	if (size === "large") return "Large jobs";
	return size;
}

export default function UpcomingCapacityPanel() {
	const { entries, loading, error } = useUpcomingCapacity();

	return (
		<Card>
			<CardHeader className="flex flex-row items-center justify-between">
				<div>
					<CardTitle className="text-lg flex items-center gap-2">
						<Users className="h-5 w-5" />
						Upcoming Capacity in Your Area
					</CardTitle>
					<CardDescription>
						Subcontractors with upcoming availability
					</CardDescription>
				</div>
				
			</CardHeader>
			<CardContent>
				{error && (
					<p className="text-destructive text-sm">
						Unable to load capacity. Please try again later.
					</p>
				)}
				{loading && (
					<div className="space-y-3">
						{[1, 2, 3].map((i) => (
							<Skeleton key={i} className="h-20" />
						))}
					</div>
				)}
				{!loading && !error && entries.length === 0 && (
					<>
						<div className="text-center py-6 text-muted-foreground">
							<Calendar className="h-10 w-10 mx-auto mb-2 opacity-40" />
							<p className="text-sm">
								No subcontractors have listed upcoming capacity yet.
							</p>
						</div>
						<p className="text-xs text-muted-foreground mt-3 italic text-center">
							All eligible subcontractors remain available to tender.
						</p>
						<Link href="/builder/post-job" className="mt-3 flex justify-center">
							<Button variant="link" size="sm">
								Post a job
							</Button>
						</Link>
					</>
				)}
				{!loading && !error && entries.length > 0 && (
					<div className="space-y-3">
						{entries.map((entry) => {
							const { primary: namePrimary, secondary: nameSecondary } =
								displayName(entry);
							return (
								<div
									key={entry.id}
									className="p-3 rounded-lg border border-border hover:bg-secondary/30 transition-colors"
								>
									<div className="flex items-start justify-between gap-3">
										<div className="space-y-1.5 flex-1 min-w-0">
											<p className="font-semibold text-sm truncate">
												{namePrimary}
												{nameSecondary && (
													<span className="font-normal text-muted-foreground">
														{" "}
														· {nameSecondary}
													</span>
												)}
											</p>
											<div className="flex items-center gap-2">
												<Wrench className="h-4 w-4 text-primary shrink-0" />
												<span className="font-medium text-sm truncate">
													{TRADE_TYPE_LABELS[entry.trade]}
												</span>
											</div>
											<div className="flex items-center gap-2 text-xs text-muted-foreground">
												<MapPin className="h-3.5 w-3.5 shrink-0" />
												<span>
													{entry.service_area}
													{entry.state ? `, ${entry.state}` : ""}
												</span>
											</div>
											<div className="flex items-center gap-2 text-xs text-muted-foreground">
												<Calendar className="h-3.5 w-3.5 shrink-0" />
												<span>
													{format(new Date(entry.start_date), "dd MMM")} –{" "}
													{format(new Date(entry.end_date), "dd MMM yyyy")}
												</span>
											</div>
											{entry.workers_available != null &&
												entry.workers_available >= 1 && (
													<div className="flex items-center gap-2 text-xs text-muted-foreground">
														<Users className="h-3.5 w-3.5 shrink-0" />
														<span>
															{entry.workers_available} worker
															{entry.workers_available !== 1 ? "s" : ""}{" "}
															available
														</span>
													</div>
												)}
											{entry.preferred_job_size &&
												entry.preferred_job_size !== "any" && (
													<Badge
														variant="secondary"
														className="text-xs mt-1"
													>
														{preferredJobSizeLabel(entry.preferred_job_size)}
													</Badge>
												)}
										</div>
										<Link
											href={`/builder/post-job?invite=${entry.profile_id}`}
											className="shrink-0"
										>
											<Button size="sm" variant="outline" className="text-xs">
												Start Job Request
											</Button>
										</Link>
									</div>
								</div>
							);
						})}
						<p className="text-xs text-muted-foreground mt-4 italic text-center">
							All eligible subcontractors remain available to tender.
						</p>
					</div>
				)}
			</CardContent>
		</Card>
	);
}
