"use client";
import UpcomingCapacityPanel from "@/components/builder/UpcomingCapacityPanel";

export default function BuilderCapacityBoardPage() {
	return (
		<div className="space-y-6">
			<div>
				<h1 className="font-bold text-2xl text-foreground">Capacity Board</h1>
				<p className="text-muted-foreground">
					Subcontractors broadcasting upcoming availability
				</p>
			</div>
			<UpcomingCapacityPanel />
		</div>
	);
}
