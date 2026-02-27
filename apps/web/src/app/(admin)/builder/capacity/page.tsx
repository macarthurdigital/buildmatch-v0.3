"use client";

import PageHeader from "@/components/portal/PageHeader";
import UpcomingCapacityPanel from "@/components/builder/UpcomingCapacityPanel";

export default function BuilderCapacityPage() {
	return (
		<div className="space-y-6">
			<PageHeader
				title="Capacity"
				description="View subcontractor availability to help plan your projects."
			/>
			<UpcomingCapacityPanel />
		</div>
	);
}
