"use client";

import { useEffect, useState } from "react";
import FeatureGate from "@/components/portal/FeatureGate";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import ClientInvoicesTab from "./ClientInvoicesTab";
import SubcontractorInvoicesTab from "./SubcontractorInvoicesTab";

interface ProjectInvoicesSectionProps {
	projectId: string;
	projectName: string;
}

export default function ProjectInvoicesSection({
	projectId,
	projectName,
}: ProjectInvoicesSectionProps) {
	const [budgetItems, setBudgetItems] = useState<
		{ id: string; label: string }[]
	>([]);

	useEffect(() => {
		const fetchBudgetItems = async () => {
			const [catRes, itemRes] = await Promise.all([
				supabase
					.from("project_budget_categories")
					.select("id, name")
					.eq("project_id", projectId)
					.order("sort_order"),
				supabase
					.from("project_budget_items")
					.select("id, category_id, cost_code, description")
					.eq("project_id", projectId)
					.order("sort_order"),
			]);
			const cats = catRes.data || [];
			const items = itemRes.data || [];
			const options = items.map((item: any) => {
				const cat = cats.find((c: any) => c.id === item.category_id);
				return {
					id: item.id,
					label: `${cat?.name || ""} → ${item.cost_code ? `[${item.cost_code}] ` : ""}${item.description}`,
				};
			});
			setBudgetItems(options);
		};
		fetchBudgetItems();
	}, [projectId]);

	return (
		<Tabs defaultValue="subcontractor" className="w-full">
			<TabsList className="mb-4">
				<TabsTrigger value="subcontractor">Subcontractor Invoices</TabsTrigger>
				<TabsTrigger value="client">Client Invoices</TabsTrigger>
			</TabsList>

			<TabsContent value="subcontractor">
				<SubcontractorInvoicesTab
					projectId={projectId}
					budgetItems={budgetItems}
				/>
			</TabsContent>

			<TabsContent value="client">
				<FeatureGate feature="client_invoicing">
					<ClientInvoicesTab projectId={projectId} projectName={projectName} />
				</FeatureGate>
			</TabsContent>
		</Tabs>
	);
}
