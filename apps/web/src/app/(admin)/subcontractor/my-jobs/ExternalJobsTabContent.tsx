"use client";

import { ExternalLink, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ExternalJobCard } from "@/components/external-jobs/ExternalJobCard";
import { CreateExternalJobDialog } from "@/components/external-jobs/CreateExternalJobDialog";
import { useExternalJobs } from "@/hooks/useExternalJobs";

export function ExternalJobsTabContent() {
	const { data: jobs, isLoading } = useExternalJobs();
	const [createOpen, setCreateOpen] = useState(false);

	if (isLoading) {
		return (
			<div className="space-y-4">
				{[1, 2, 3].map((i) => (
					<Skeleton key={i} className="h-32 w-full" />
				))}
			</div>
		);
	}

	return (
		<div className="space-y-4">
			<div className="flex justify-end">
				<Button onClick={() => setCreateOpen(true)} className="gap-2">
					<Plus className="h-4 w-4" />
					Add External Job
				</Button>
			</div>

			{!jobs?.length ? (
				<Card>
					<CardContent className="py-12 text-center">
						<ExternalLink className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
						<h3 className="mb-2 font-medium text-lg">No External Jobs</h3>
						<p className="mb-4 text-muted-foreground">
							Track jobs outside BuildMatch — manage timesheets, documents, and
							invoicing all in one place.
						</p>
						<Button onClick={() => setCreateOpen(true)} className="gap-2">
							<Plus className="h-4 w-4" />
							Add Your First External Job
						</Button>
					</CardContent>
				</Card>
			) : (
				<div className="grid gap-4">
					{jobs.map((job) => (
						<ExternalJobCard key={job.id} job={job} />
					))}
				</div>
			)}

			<CreateExternalJobDialog
				open={createOpen}
				onOpenChange={setCreateOpen}
			/>
		</div>
	);
}
