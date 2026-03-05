"use client";

import { ArrowRight, Briefcase, DollarSign, MapPin } from "lucide-react";
import Link from "next/link";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { ExternalJob } from "@/lib/types";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";

function getStatusBadge(status: string) {
	switch (status) {
		case "active":
			return <Badge className="bg-blue-500">Active</Badge>;
		case "completed":
			return <Badge className="bg-green-500">Completed</Badge>;
		case "on_hold":
			return <Badge variant="secondary">On hold</Badge>;
		case "archived":
			return <Badge variant="secondary">Archived</Badge>;
		default:
			return <Badge variant="secondary">{status}</Badge>;
	}
}

interface ExternalJobCardProps {
	job: ExternalJob;
}

export function ExternalJobCard({ job }: ExternalJobCardProps) {
	const isHourly = job.pricing_type === "hourly";
	const priceLabel = isHourly
		? `$${(job.hourly_rate ?? 0).toLocaleString()}/hr`
		: `$${(job.contract_value ?? 0).toLocaleString()}`;

	return (
		<Card className="transition-shadow hover:shadow-md">
			<CardContent className="p-6">
				<div className="flex flex-col gap-3">
					<div className="flex items-start justify-between">
						<div>
							<div className="mb-1 flex items-center gap-2">
								<h3 className="font-semibold text-lg">{job.title}</h3>
								{getStatusBadge(job.status)}
							</div>
							{(job.client_name || job.client_company) && (
								<p className="text-muted-foreground text-sm">
									Contact: {job.client_name}
									{job.client_company ? ` — ${job.client_company}` : ""}
								</p>
							)}
						</div>
					</div>
					<div className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
						{job.trade_type && (
							<div className="flex items-center gap-2 text-muted-foreground">
								<Briefcase className="h-4 w-4" />
								<span>
									{TRADE_TYPE_LABELS[job.trade_type as TradeType] ??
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
							<span className="font-medium text-foreground">{priceLabel}</span>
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
	);
}
