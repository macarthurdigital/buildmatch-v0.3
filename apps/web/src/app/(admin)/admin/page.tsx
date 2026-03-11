"use client";

import DisputesManagementTab from "@/components/admin/DisputesManagementTab";
import { SupportTicketsTab } from "@/components/admin/SupportTicketsTab";

export default function AdminPage() {
	return (
		<div className="container space-y-6 py-6">
			<div>
				<h1 className="font-bold text-2xl text-foreground">Admin</h1>
				<p className="mt-1 text-muted-foreground">Platform administration</p>
			</div>
			<DisputesManagementTab />
			<SupportTicketsTab />
		</div>
	);
}
