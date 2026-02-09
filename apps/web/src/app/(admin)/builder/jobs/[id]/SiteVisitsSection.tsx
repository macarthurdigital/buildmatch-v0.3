import { Calendar } from "lucide-react";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import BuilderSiteVisitCard from "@/components/site-visits/BuilderSiteVisitCard";
import type { SiteVisitWithSubcontractor } from "./types";

interface SiteVisitsSectionProps {
	siteVisits: SiteVisitWithSubcontractor[];
	onAccept: (
		requestId: string,
		acceptedDate: string,
		notes: string,
	) => void;
	onReject: (requestId: string, notes: string) => void;
	processingSiteVisit: boolean;
}

export function SiteVisitsSection({
	siteVisits,
	onAccept,
	onReject,
	processingSiteVisit,
}: SiteVisitsSectionProps) {
	if (siteVisits.length === 0) {
		return null;
	}

	const pendingCount = siteVisits.filter((v) => v.status === "pending").length;

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2 text-lg">
					<Calendar className="h-5 w-5" />
					Site Visit Requests ({pendingCount} pending)
				</CardTitle>
				<CardDescription>
					Subcontractors want to inspect the site before bidding
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				{siteVisits.map((visit) => (
					<BuilderSiteVisitCard
						key={visit.id}
						request={visit}
						onAccept={onAccept}
						onReject={onReject}
						loading={processingSiteVisit}
					/>
				))}
			</CardContent>
		</Card>
	);
}
