"use client";

import { format } from "date-fns";
import { Calendar, Clock, CreditCard, FileText, Image as ImageIcon, MapPin, Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { useSignedUrlCached } from "@/hooks/useSignedUrlCached";
import { TRADE_TYPE_LABELS } from "@/lib/types";
import type { SubcontractorJobOverviewCardProps } from "./types";

function CachedJobImage({ url, index }: { url: string; index: number }) {
	const { signedUrl } = useSignedUrlCached(url);
	const displayUrl = signedUrl ?? url;
	const isImage =
		displayUrl.match(/\.(jpg|jpeg|png|gif|webp)/i) || displayUrl.includes("image");

	return (
		<a
			href={displayUrl}
			target="_blank"
			rel="noopener noreferrer"
			className="relative aspect-square overflow-hidden rounded-lg border transition-colors hover:border-primary"
		>
			{isImage ? (
				<img
					src={displayUrl}
					alt={`Job attachment ${index + 1}`}
					className="h-full w-full object-cover"
				/>
			) : (
				<div className="flex h-full w-full flex-col items-center justify-center bg-secondary/50">
					<FileText className="mb-1 h-8 w-8 text-muted-foreground" />
					<span className="text-muted-foreground text-xs">Document</span>
				</div>
			)}
		</a>
	);
}

/**
 * Read-only job details card for the subcontractor job detail page.
 * Shows title, badges, description, site access, job photos/documents, location, dates, and insurance.
 */
export function SubcontractorJobOverviewCard({
	job,
	signedImageUrls,
}: SubcontractorJobOverviewCardProps) {
	return (
		<Card>
			<CardHeader>
				<div className="flex items-start justify-between">
					<div>
						<CardTitle className="text-2xl">{job.title}</CardTitle>
						<CardDescription className="mt-2 flex items-center gap-2">
							<Badge variant="secondary">
								{TRADE_TYPE_LABELS[job.trade_type]}
							</Badge>
							<Badge
								variant={
									job.status === "open" ? "default" : "secondary"
								}
							>
								{job.status.charAt(0).toUpperCase() +
									job.status.slice(1).replace("_", " ")}
							</Badge>
						</CardDescription>
					</div>
				</div>
			</CardHeader>
			<CardContent className="space-y-6">
				<div>
					<h3 className="mb-2 font-semibold">Description</h3>
					<p className="whitespace-pre-wrap text-muted-foreground">
						{job.description}
					</p>
				</div>

				{job.site_access_details && (
					<div>
						<h3 className="mb-2 font-semibold">Site Access Details</h3>
						<p className="text-muted-foreground">
							{job.site_access_details}
						</p>
					</div>
				)}

				{signedImageUrls.length > 0 && (
					<div>
						<h3 className="mb-2 flex items-center gap-2 font-semibold">
							<ImageIcon className="h-4 w-4" />
							Job Photos & Documents
						</h3>
						<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
							{signedImageUrls.map((url, index) => (
								<CachedJobImage key={index} url={url} index={index} />
							))}
						</div>
					</div>
				)}

				<div className="grid gap-4 sm:grid-cols-2">
					<div className="flex items-center gap-3 rounded-lg bg-secondary/50 p-3">
						<MapPin className="h-5 w-5 text-primary" />
						<div>
							<p className="text-muted-foreground text-sm">Location</p>
							<p className="font-medium">
								{job.suburb ? `${job.suburb}, ` : ""}
								{job.state || job.location}
							</p>
						</div>
					</div>

					{job.start_date && (
						<div className="flex items-center gap-3 rounded-lg bg-secondary/50 p-3">
							<Calendar className="h-5 w-5 text-primary" />
							<div>
								<p className="text-muted-foreground text-sm">
									Start Date
								</p>
								<p className="font-medium">
									{format(new Date(job.start_date), "dd MMM yyyy")}
								</p>
							</div>
						</div>
					)}

					{job.end_date && (
						<div className="flex items-center gap-3 rounded-lg bg-secondary/50 p-3">
							<Clock className="h-5 w-5 text-primary" />
							<div>
								<p className="text-muted-foreground text-sm">
									End Date
								</p>
								<p className="font-medium">
									{format(new Date(job.end_date), "dd MMM yyyy")}
								</p>
							</div>
						</div>
					)}

					{job.insurance_required && (
						<div className="flex items-center gap-3 rounded-lg bg-secondary/50 p-3">
							<Shield className="h-5 w-5 text-primary" />
							<div>
								<p className="text-muted-foreground text-sm">
									Insurance
								</p>
								<p className="font-medium">Required</p>
							</div>
						</div>
					)}

					<div className="flex items-center gap-3 rounded-lg bg-secondary/50 p-3">
						<CreditCard className="h-5 w-5 text-primary" />
						<div>
							<p className="text-muted-foreground text-sm">Payment terms</p>
							<p className="font-medium">
								{job.payment_terms_days != null
									? `${job.payment_terms_days} days`
									: "Standard (14 days)"}
							</p>
							{job.payment_terms_days != null && (
								<p className="text-muted-foreground text-xs">Non-standard</p>
							)}
						</div>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}
