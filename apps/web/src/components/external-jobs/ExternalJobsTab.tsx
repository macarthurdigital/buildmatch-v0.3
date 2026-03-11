"use client";

import { format } from "date-fns";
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
import { useCreateExternalJob, useExternalJobs } from "@/hooks/useExternalJobs";
import {
	type ExternalJob,
	TRADE_TYPE_LABELS,
	type TradeType,
} from "@/lib/types";
import CreateExternalJobDialog from "./CreateExternalJobDialog";

function getStatusBadge(status: string) {
	switch (status) {
		case "active":
			return <Badge className="bg-blue-500">Active</Badge>;
		case "completed":
			return <Badge className="bg-green-500">Completed</Badge>;
		case "archived":
			return <Badge variant="secondary">Archived</Badge>;
		default:
			return <Badge variant="secondary">{status}</Badge>;
	}
}

export default function ExternalJobsTab() {
	const [showCreate, setShowCreate] = useState(false);
	const { data: jobs = [], isLoading } = useExternalJobs();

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
				<Button onClick={() => setShowCreate(true)} className="gap-2">
					<Plus className="h-4 w-4" />
					Add External Job
				</Button>
			</div>

			{jobs.length === 0 ? (
				<Card>
					<CardContent className="py-12 text-center">
						<ExternalLink className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<h3 className="mb-2 font-medium text-lg">No External Jobs</h3>
						<p className="mb-4 text-muted-foreground">
							Track jobs outside BuildMatch — manage timesheets, documents, and
							invoicing all in one place.
						</p>
						<Button onClick={() => setShowCreate(true)}>
							<Plus className="mr-2 h-4 w-4" />
							Add Your First External Job
						</Button>
					</CardContent>
				</Card>
			) : (
				<div className="grid gap-4">
					{jobs.map((job: ExternalJob) => (
						<Card key={job.id} className="transition-shadow hover:shadow-md">
							<CardContent className="p-6">
								<div className="flex flex-col gap-3">
									<div className="flex items-start justify-between">
										<div>
											<div className="mb-1 flex items-center gap-2">
												<h3 className="font-semibold text-lg">{job.title}</h3>
												{getStatusBadge(job.status)}
											</div>
											<p className="text-muted-foreground text-sm">
												Contact: {job.client_name ?? ""}
												{job.client_company ? ` — ${job.client_company}` : ""}
											</p>
										</div>
									</div>
									<div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
										{job.trade_type && (
											<div className="flex items-center gap-2 text-muted-foreground">
												<Briefcase className="h-4 w-4" />
												<span>
													{TRADE_TYPE_LABELS[job.trade_type as TradeType] ||
														job.trade_type}
												</span>
											</div>
										)}
										{job.location && (
											<div className="flex items-center gap-2 text-muted-foreground">
												<MapPin className="h-4 w-4" />
												<span>{job.location}</span>
											</div>
										)}
										<div className="flex items-center gap-2 text-muted-foreground">
											<DollarSign className="h-4 w-4" />
											<span className="font-medium text-foreground">
												{job.pricing_type === "hourly"
													? `$${(job.hourly_rate ?? 0).toLocaleString()}/hr`
													: `$${(job.contract_value ?? 0).toLocaleString()}`}
											</span>
										</div>
										<div className="flex items-center text-muted-foreground text-xs">
											Added {format(new Date(job.created_at), "dd MMM yyyy")}
										</div>
									</div>
									<div className="flex justify-end pt-2">
										<Button asChild variant="outline" size="sm">
											<Link href={`/subcontractor/external-jobs/${job.id}`}>
												Manage Job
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
				open={showCreate}
				onOpenChange={setShowCreate}
				onCreated={() => setShowCreate(false)}
			/>
		</div>
	);
}
