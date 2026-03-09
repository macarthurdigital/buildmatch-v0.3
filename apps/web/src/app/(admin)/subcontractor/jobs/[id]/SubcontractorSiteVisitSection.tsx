"use client";

import { Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import SiteVisitStatus from "@/components/site-visits/SiteVisitStatus";
import type { SubcontractorSiteVisitSectionProps } from "./types";

/**
 * Site visit section for subcontractor job detail.
 * Shows request status when a site visit exists, or a CTA to request one when job is open.
 */
export function SubcontractorSiteVisitSection({
	jobStatus,
	siteVisitRequest,
	onAccept,
	onEdit,
	onCancel,
	loading,
}: SubcontractorSiteVisitSectionProps) {
	if (siteVisitRequest) {
		return (
			<SiteVisitStatus
				request={siteVisitRequest}
				onAccept={onAccept}
				onEdit={onEdit}
				onCancel={onCancel}
				loading={loading}
			/>
		);
	}
	if (jobStatus === "open") {
		return (
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2 text-lg">
						<Calendar className="h-5 w-5" />
						Site Visit
					</CardTitle>
					<CardDescription>
						Request a site inspection before submitting your bid.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<Button
						variant="outline"
						className="w-full"
						onClick={onEdit}
					>
						<Calendar className="mr-2 h-4 w-4" />
						Request Site Visit
					</Button>
				</CardContent>
			</Card>
		);
	}
	return null;
}
