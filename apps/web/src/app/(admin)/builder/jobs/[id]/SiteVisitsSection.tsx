import { Calendar } from "lucide-react";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import BuilderSiteVisitCard from "@/components/site-visits/BuilderSiteVisitCard";
import { getEffectiveResponseRequiredFrom } from "@/components/site-visits/utils";
import type { SiteVisitWithSubcontractor } from "./types";

interface SiteVisitsSectionProps {
	siteVisits: SiteVisitWithSubcontractor[];
	onAccept: (
		requestId: string,
		acceptedDate: string,
		notes: string,
	) => Promise<void>;
	onCounter: (
		requestId: string,
		dates: Date[],
		notes: string,
		timeSlots?: Record<string, string>,
	) => Promise<void>;
	onReject: (requestId: string, notes: string) => Promise<void>;
	processingSiteVisit: boolean;
}

export function SiteVisitsSection({
	siteVisits,
	onAccept,
	onCounter,
	onReject,
	processingSiteVisit,
}: SiteVisitsSectionProps) {
	if (siteVisits.length === 0) {
		return null;
	}

	const pendingCount = siteVisits.filter(
		(v) =>
			v.status === "pending" &&
			getEffectiveResponseRequiredFrom(v.response_required_from) === "builder",
	).length;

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
						onCounter={onCounter}
						onReject={onReject}
						loading={processingSiteVisit}
					/>
				))}
			</CardContent>
		</Card>
	);
}
