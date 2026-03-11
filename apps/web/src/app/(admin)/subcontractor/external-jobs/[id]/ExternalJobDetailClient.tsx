"use client";

import {
	Briefcase,
	Clock,
	DollarSign,
	FolderOpen,
	MapPin,
	Pencil,
	Receipt,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { useState } from "react";
import EditExternalJobDialog from "@/components/external-jobs/EditExternalJobDialog";
import ExternalDocumentsTab from "@/components/external-jobs/ExternalDocumentsTab";
import ExternalInvoicesTab from "@/components/external-jobs/ExternalInvoicesTab";
import ExternalTimesheetsTab from "@/components/external-jobs/ExternalTimesheetsTab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/useAuth";
import { useExternalJob } from "@/hooks/useExternalJobs";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";

interface ExternalJobDetailClientProps {
	id: string;
}

function getStatusBadge(status: string) {
	switch (status) {
		case "active":
			return <Badge className="bg-blue-500">Active</Badge>;
		case "completed":
			return <Badge className="bg-green-500">Completed</Badge>;
		case "archived":
			return <Badge variant="secondary">Archived</Badge>;
		default:
			return <Badge variant="secondary">{status}</Badge>;
	}
}

export default function ExternalJobDetailClient({
	id,
}: ExternalJobDetailClientProps) {
	const { profile } = useAuth();
	const { data, isLoading, isError } = useExternalJob(id);
	const [editOpen, setEditOpen] = useState(false);

	if (isLoading) {
		return (
			<div className="space-y-6">
				<div>
					<Skeleton className="mb-2 h-8 w-48" />
					<Skeleton className="mb-4 h-4 w-64" />
					<Skeleton className="h-9 w-32" />
				</div>
				<Skeleton className="h-10 w-full max-w-md" />
				<Skeleton className="h-64 w-full" />
			</div>
		);
	}

	if (isError || !data?.job) {
		notFound();
	}

	const job = data.job;

	return (
		<div className="space-y-6">
			<div>
				<div className="mb-1 flex flex-wrap items-center gap-2">
					<h1 className="font-bold text-2xl text-foreground">{job.title}</h1>
					{getStatusBadge(job.status)}
				</div>
				<p className="text-muted-foreground">
					Contact: {job.client_name ?? ""}
					{job.client_company ? ` — ${job.client_company}` : ""}
				</p>
				<div className="mt-2 flex flex-wrap gap-3 text-muted-foreground text-sm">
					{job.trade_type && (
						<span className="flex items-center gap-1">
							<Briefcase className="h-4 w-4" />
							{TRADE_TYPE_LABELS[job.trade_type as TradeType] || job.trade_type}
						</span>
					)}
					{job.location && (
						<span className="flex items-center gap-1">
							<MapPin className="h-4 w-4" />
							{job.location}
						</span>
					)}
					<span className="flex items-center gap-1">
						<DollarSign className="h-4 w-4" />
						{job.pricing_type === "hourly"
							? `$${(job.hourly_rate ?? 0).toLocaleString()}/hr`
							: `$${(job.contract_value ?? 0).toLocaleString()}`}
					</span>
				</div>
				<div className="mt-4 flex items-center gap-3">
					<Link
						href="/subcontractor/my-jobs"
						className="inline-flex items-center text-primary text-sm hover:underline"
					>
						← Back to My Jobs
					</Link>
					<Button
						variant="outline"
						size="sm"
						onClick={() => setEditOpen(true)}
						className="gap-1"
					>
						<Pencil className="h-4 w-4" />
						Edit Job
					</Button>
				</div>
			</div>

			<Tabs defaultValue="timesheets" className="w-full">
				<TabsList className="grid w-full max-w-md grid-cols-3">
					<TabsTrigger value="timesheets" className="gap-1">
						<Clock className="h-4 w-4" />
						Timesheets
					</TabsTrigger>
					<TabsTrigger value="invoices" className="gap-1">
						<Receipt className="h-4 w-4" />
						Invoices
					</TabsTrigger>
					<TabsTrigger value="documents" className="gap-1">
						<FolderOpen className="h-4 w-4" />
						Documents
					</TabsTrigger>
				</TabsList>
				<TabsContent value="timesheets" className="mt-4">
					<ExternalTimesheetsTab
						externalJobId={id}
						hourlyRate={job.hourly_rate ?? 0}
					/>
				</TabsContent>
				<TabsContent value="invoices" className="mt-4">
					<ExternalInvoicesTab
						externalJobId={id}
						clientName={job.client_name ?? ""}
						clientCompany={job.client_company ?? null}
						clientEmail={job.client_email ?? null}
						clientAddress={job.client_address ?? null}
						isGstRegistered={profile?.is_gst_registered ?? false}
					/>
				</TabsContent>
				<TabsContent value="documents" className="mt-4">
					<ExternalDocumentsTab externalJobId={id} />
				</TabsContent>
			</Tabs>

			<EditExternalJobDialog
				open={editOpen}
				onOpenChange={setEditOpen}
				job={job}
				onUpdated={() => {}}
			/>
		</div>
	);
}
