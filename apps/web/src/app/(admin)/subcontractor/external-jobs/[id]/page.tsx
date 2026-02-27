"use client";

import { ArrowLeft, Calendar, Pencil } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import PageHeader from "@/components/portal/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";
import { useExternalJob } from "@/hooks/useExternalJobs";
import { EditExternalJobDialog } from "@/components/external-jobs/EditExternalJobDialog";
import { ExternalTimesheetsTab } from "@/components/external-jobs/ExternalTimesheetsTab";
import { ExternalDocumentsTab } from "@/components/external-jobs/ExternalDocumentsTab";
import { ExternalInvoicesTab } from "@/components/external-jobs/ExternalInvoicesTab";
import { Skeleton } from "@/components/ui/skeleton";

export default function SubcontractorExternalJobDetailPage() {
	const params = useParams();
	const router = useRouter();
	const id = typeof params.id === "string" ? params.id : params.id?.[0] ?? "";
	const { data, isLoading } = useExternalJob(id);
	const [editOpen, setEditOpen] = useState(false);

	const job = data?.job;
	const timeLogs = data?.time_logs ?? [];
	const documents = data?.documents ?? [];
	const invoices = data?.invoices ?? [];

	const getStatusBadge = (status: string) => {
		switch (status) {
			case "active":
				return <Badge className="bg-blue-500">Active</Badge>;
			case "completed":
				return <Badge className="bg-green-500">Completed</Badge>;
			case "on_hold":
				return <Badge variant="secondary">On hold</Badge>;
			default:
				return <Badge variant="secondary">{status}</Badge>;
		}
	};

	if (isLoading) {
		return (
			<div className="space-y-6">
				<Skeleton className="h-8 w-48" />
				<Skeleton className="h-32 w-full" />
			</div>
		);
	}

	if (!job) {
		return (
			<div className="space-y-6">
				<p className="text-muted-foreground">Job not found</p>
				<Button asChild>
					<Link href="/subcontractor/external-jobs">Back to External Jobs</Link>
				</Button>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<Button
					variant="ghost"
					onClick={() => router.push("/subcontractor/external-jobs")}
					className="w-fit gap-2"
				>
					<ArrowLeft className="h-4 w-4" /> Back to External Jobs
				</Button>
				<Button
					variant="outline"
					size="sm"
					className="gap-2"
					onClick={() => setEditOpen(true)}
				>
					<Pencil className="h-4 w-4" /> Edit job
				</Button>
			</div>

			<Card>
				<CardContent className="p-6">
					<div className="flex flex-wrap items-start justify-between gap-4">
						<div>
							<h1 className="font-bold text-xl">{job.title}</h1>
							{(job.client_name || job.client_company) && (
								<p className="text-muted-foreground mt-1">
									{[job.client_company, job.client_name]
										.filter(Boolean)
										.join(" · ")}
								</p>
							)}
							<div className="mt-3 flex flex-wrap gap-3 text-muted-foreground text-sm">
								{job.trade_type && (
									<span>
										{TRADE_TYPE_LABELS[job.trade_type as TradeType] ??
											job.trade_type}
									</span>
								)}
								{job.location && <span>{job.location}</span>}
								{job.start_date && (
									<span className="flex items-center gap-1">
										<Calendar className="h-4 w-4" />
										{new Date(job.start_date).toLocaleDateString()}
									</span>
								)}
							</div>
						</div>
						{getStatusBadge(job.status)}
					</div>
				</CardContent>
			</Card>

			<Tabs defaultValue="timesheets" className="space-y-4">
				<TabsList>
					<TabsTrigger value="timesheets">Timesheets</TabsTrigger>
					<TabsTrigger value="documents">Documents</TabsTrigger>
					<TabsTrigger value="invoices">Invoices</TabsTrigger>
				</TabsList>
				<TabsContent value="timesheets" className="mt-4">
					<ExternalTimesheetsTab jobId={id} timeLogs={timeLogs} />
				</TabsContent>
				<TabsContent value="documents" className="mt-4">
					<ExternalDocumentsTab jobId={id} documents={documents} />
				</TabsContent>
				<TabsContent value="invoices" className="mt-4">
					<ExternalInvoicesTab jobId={id} invoices={invoices} />
				</TabsContent>
			</Tabs>

			<EditExternalJobDialog
				job={job}
				open={editOpen}
				onOpenChange={setEditOpen}
			/>
		</div>
	);
}
