"use client";

import {
	ArrowRight,
	Briefcase,
	DollarSign,
	ExternalLink,
	MapPin,
	Plus,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { CreateExternalJobDialog } from "@/components/external-jobs/CreateExternalJobDialog";
import { useExternalJobs } from "@/hooks/useExternalJobs";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";

function getStatusBadge(status: string) {
	switch (status) {
		case "active":
			return <Badge className="bg-blue-500">Active</Badge>;
		case "completed":
			return <Badge className="bg-green-500">Completed</Badge>;
		case "on_hold":
			return <Badge variant="secondary">On hold</Badge>;
		default:
			return <Badge variant="secondary">{status}</Badge>;
	}
}

export function ExternalJobsTabContent() {
	const { data: jobs, isLoading } = useExternalJobs();
	const [createOpen, setCreateOpen] = useState(false);

	if (isLoading) {
		return (
			<div className="space-y-4">
				{[1, 2, 3].map((i) => (
					<Skeleton key={i} className="h-32 w-full" />
				))}
			</div>
		);
	}

	return (
		<div className="space-y-4">
			<div className="flex justify-end">
				<Button onClick={() => setCreateOpen(true)} className="gap-2">
					<Plus className="h-4 w-4" />
					Add External Job
				</Button>
			</div>

			{!jobs?.length ? (
				<Card>
					<CardContent className="py-12 text-center">
						<ExternalLink className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<h3 className="mb-2 font-medium text-lg">No External Jobs</h3>
						<p className="mb-4 text-muted-foreground">
							Track jobs outside BuildMatch — manage timesheets, documents, and
							invoicing all in one place.
						</p>
						<Button onClick={() => setCreateOpen(true)} className="gap-2">
							<Plus className="h-4 w-4" />
							Add Your First External Job
						</Button>
					</CardContent>
				</Card>
			) : (
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{jobs.map((job) => (
						<Card
							key={job.id}
							className="transition-shadow hover:shadow-md"
						>
							<CardContent className="p-6">
								<div className="flex flex-col gap-3">
									<div className="flex items-start justify-between gap-2">
										<h3 className="font-semibold text-lg leading-tight">
											{job.title}
										</h3>
										{getStatusBadge(job.status)}
									</div>
									{(job.client_name || job.client_company) && (
										<p className="text-muted-foreground text-sm">
											{[job.client_company, job.client_name]
												.filter(Boolean)
												.join(" · ")}
										</p>
									)}
									<div className="flex flex-wrap gap-3 text-muted-foreground text-sm">
										{job.trade_type && (
											<span className="flex items-center gap-1">
												<Briefcase className="h-4 w-4" />
												{TRADE_TYPE_LABELS[job.trade_type as TradeType] ??
													job.trade_type}
											</span>
										)}
										{job.location && (
											<span className="flex items-center gap-1">
												<MapPin className="h-4 w-4" />
												{job.location}
											</span>
										)}
										{(job.contract_value != null || job.hourly_rate != null) && (
											<span className="flex items-center gap-1">
												<DollarSign className="h-4 w-4" />
												{job.contract_value != null
													? `$${Number(job.contract_value).toLocaleString()}`
													: job.hourly_rate != null
														? `$${Number(job.hourly_rate)}/hr`
														: null}
											</span>
										)}
									</div>
									<div className="pt-2">
										<Button asChild variant="outline" size="sm" className="w-full">
											<Link href={`/subcontractor/external-jobs/${job.id}`}>
												View details
												<ArrowRight className="ml-2 h-4 w-4" />
											</Link>
										</Button>
									</div>
								</div>
							</CardContent>
						</Card>
					))}
				</div>
			)}

			<CreateExternalJobDialog
				open={createOpen}
				onOpenChange={setCreateOpen}
			/>
		</div>
	);
}
