"use client";

import PageHeader from "@/components/portal/PageHeader";
import { MyBidsTab } from "@/app/(admin)/subcontractor/my-jobs/MyBidsTab";

export default function MyBidsPage() {
	return (
		<div className="space-y-6">
			<PageHeader
				title="My Bids"
				description="Track the status of all your submitted bids"
			/>
			<MyBidsTab />
		</div>
	);
}
