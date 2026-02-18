"use client";

import { Calendar, MapPin, Wrench } from "lucide-react";
import { format } from "date-fns";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TRADE_TYPE_LABELS } from "@/lib/types";
import { useUpcomingCapacity, type UpcomingCapacityEntry } from "@/hooks/useUpcomingCapacity";
import { Plus } from "lucide-react";

function displayName(entry: UpcomingCapacityEntry): string {
	const name = entry.profile?.company_name || entry.profile?.full_name;
	return name?.trim() || "Subcontractor";
}

export default function UpcomingCapacityPanel() {
	const { entries, loading, error } = useUpcomingCapacity();

	return (
		<Card>
			<CardHeader className="flex flex-row items-center justify-between">
				<CardTitle className="text-lg">Upcoming capacity</CardTitle>
				<Link href="/builder/post-job">
					<Button variant="outline" size="sm">
						<Plus className="mr-1.5 h-4 w-4" />
						Post a job
					</Button>
				</Link>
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
							<Skeleton key={i} className="h-16" />
						))}
					</div>
				)}
				{!loading && !error && entries.length === 0 && (
					<div className="py-8 text-center">
						<Calendar className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<p className="text-muted-foreground font-medium">
							No upcoming capacity listed
						</p>
						<p className="mt-1 text-sm text-muted-foreground">
							When subcontractors add their availability, it will appear here.
						</p>
						<Link href="/builder/post-job" className="mt-3 inline-block">
							<Button variant="link" className="mt-2">
								Post a job
							</Button>
						</Link>
					</div>
				)}
				{!loading && !error && entries.length > 0 && (
					<div className="space-y-3">
						{entries.map((entry) => (
							<div
								key={entry.id}
								className="rounded-lg border border-border p-3 transition-colors hover:bg-secondary/50"
							>
								<div className="flex flex-wrap items-start justify-between gap-2">
									<div className="space-y-1.5">
										<div className="flex items-center gap-2">
											<Wrench className="h-4 w-4 text-primary" />
											<span className="font-medium text-foreground">
												{TRADE_TYPE_LABELS[entry.trade]}
											</span>
										</div>
										<p className="text-muted-foreground text-sm">
											{displayName(entry)}
										</p>
										<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground text-sm">
											<span className="flex items-center gap-1">
												<MapPin className="h-3.5 w-3.5" />
												{entry.service_area}
												{entry.state ? `, ${entry.state}` : ""}
											</span>
											<span className="flex items-center gap-1">
												<Calendar className="h-3.5 w-3.5" />
												{format(new Date(entry.start_date), "dd MMM yyyy")} –{" "}
												{format(new Date(entry.end_date), "dd MMM yyyy")}
											</span>
										</div>
									</div>
								</div>
							</div>
						))}
					</div>
				)}
			</CardContent>
		</Card>
	);
}
