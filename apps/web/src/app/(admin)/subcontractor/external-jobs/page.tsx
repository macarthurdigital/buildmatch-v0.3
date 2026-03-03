"use client";

import PageHeader from "@/components/portal/PageHeader";
import { ExternalJobsTabContent } from "@/app/(admin)/subcontractor/my-jobs/ExternalJobsTabContent";

export default function SubcontractorExternalJobsPage() {
	return (
		<div className="space-y-6">
			<PageHeader
				title="External Jobs"
				description="Manage jobs you do outside BuildMatch and share invoices with clients"
			/>
			<ExternalJobsTabContent />
		</div>
	);
}
