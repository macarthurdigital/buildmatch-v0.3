"use client";

import {
	ArrowLeft,
	BookOpen,
	Briefcase,
	Building2,
	Clock,
	DollarSign,
	FileText,
	MapPin,
	Mail,
	Pencil,
	Phone,
	Receipt,
	User,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { EditExternalJobDialog } from "@/components/external-jobs/EditExternalJobDialog";
import { ExternalReceiptsTab } from "@/components/external-jobs/ExternalReceiptsTab";
import { ExternalSiteDiaryTab } from "@/components/external-jobs/ExternalSiteDiaryTab";
import { ExternalTimesheetsTab } from "@/components/external-jobs/ExternalTimesheetsTab";
import { ExternalDocumentsTab } from "@/components/external-jobs/ExternalDocumentsTab";
import { ExternalInvoicesTab } from "@/components/external-jobs/ExternalInvoicesTab";
import { useExternalJob, useUpdateExternalJob } from "@/hooks/useExternalJobs";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";

function getStatusBadge(status: string) {
	switch (status) {
		case "active":
			return <Badge className="bg-blue-500">Active</Badge>;
		case "completed":
			return <Badge className="bg-green-500">Completed</Badge>;
		case "on_hold":
			return <Badge variant="secondary">On hold</Badge>;
		case "archived":
			return <Badge variant="secondary">Archived</Badge>;
		default:
			return <Badge variant="secondary">{status}</Badge>;
	}
}

export default function SubcontractorExternalJobDetailPage() {
	const params = useParams();
	const router = useRouter();
	const id = typeof params.id === "string" ? params.id : params.id?.[0] ?? "";
	const { data, isLoading } = useExternalJob(id);
	const updateJob = useUpdateExternalJob(id);
	const [editOpen, setEditOpen] = useState(false);

	const job = data?.job;
	const timeLogs = data?.time_logs ?? [];
	const documents = data?.documents ?? [];
	const invoices = data?.invoices ?? [];
	const diaryEntries = data?.diary_entries ?? [];

	const handleStatusChange = (newStatus: string) => {
		updateJob.mutate({ status: newStatus });
	};

	if (isLoading) {
		return (
			<div className="space-y-6">
				<Skeleton className="h-8 w-64" />
				<Skeleton className="h-48 w-full" />
			</div>
		);
	}

	if (!job) {
		return (
			<div className="py-12 text-center">
				<h2 className="mb-2 font-semibold text-xl">Job Not Found</h2>
				<Button asChild>
					<Link href="/subcontractor/external-jobs">Back to External Jobs</Link>
				</Button>
			</div>
		);
	}

	const isHourly = job.pricing_type === "hourly";
	const priceLabel = isHourly
		? `$${(job.hourly_rate ?? 0).toLocaleString()}/hr (Hourly)`
		: `$${(job.contract_value ?? 0).toLocaleString()} (Fixed)`;

	return (
		<div className="space-y-6">
			{/* Header */}
			<div className="flex items-center gap-4">
				<Button
					variant="ghost"
					size="icon"
					onClick={() => router.push("/subcontractor/external-jobs")}
				>
					<ArrowLeft className="h-5 w-5" />
				</Button>
				<div className="min-w-0 flex-1">
					<div className="flex flex-wrap items-center gap-3">
						<h1 className="font-bold text-2xl">{job.title}</h1>
						{getStatusBadge(job.status)}
					</div>
					<p className="text-muted-foreground">
						External Job • Not managed on BuildMatch
					</p>
				</div>
				<Button
					variant="outline"
					size="sm"
					className="gap-2"
					onClick={() => setEditOpen(true)}
				>
					<Pencil className="h-4 w-4" />
					Edit
				</Button>
				<Select
					value={job.status}
					onValueChange={handleStatusChange}
					disabled={updateJob.isPending}
				>
					<SelectTrigger className="w-[140px]">
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="active">Active</SelectItem>
						<SelectItem value="completed">Completed</SelectItem>
						<SelectItem value="on_hold">On hold</SelectItem>
						<SelectItem value="archived">Archived</SelectItem>
					</SelectContent>
				</Select>
			</div>

			{/* Job Overview — two cards */}
			<div className="grid gap-6 md:grid-cols-2">
				<Card>
					<CardHeader>
						<CardTitle className="text-base">Job Details</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3 text-sm">
						{job.trade_type && (
							<div className="flex items-center gap-2">
								<Briefcase className="h-4 w-4 text-muted-foreground" />
								<span>
									{TRADE_TYPE_LABELS[job.trade_type as TradeType] ??
										job.trade_type}
								</span>
							</div>
						)}
						{job.location && (
							<div className="flex items-center gap-2">
								<MapPin className="h-4 w-4 text-muted-foreground" />
								<span>{job.location}</span>
							</div>
						)}
						<div className="flex items-center gap-2">
							<DollarSign className="h-4 w-4 text-muted-foreground" />
							<span>{priceLabel}</span>
						</div>
						{job.notes && (
							<p className="border-t pt-2 text-muted-foreground">{job.notes}</p>
						)}
					</CardContent>
				</Card>

				<Card>
					<CardHeader>
						<CardTitle className="text-base">Contact Details</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3 text-sm">
						{job.client_name && (
							<div className="flex items-center gap-2">
								<User className="h-4 w-4 text-muted-foreground" />
								<span className="font-medium">{job.client_name}</span>
							</div>
						)}
						{job.client_company && (
							<div className="flex items-center gap-2">
								<Building2 className="h-4 w-4 text-muted-foreground" />
								<span>{job.client_company}</span>
							</div>
						)}
						{job.client_email && (
							<div className="flex items-center gap-2">
								<Mail className="h-4 w-4 text-muted-foreground" />
								<a
									href={`mailto:${job.client_email}`}
									className="text-primary hover:underline"
								>
									{job.client_email}
								</a>
							</div>
						)}
						{job.client_phone && (
							<div className="flex items-center gap-2">
								<Phone className="h-4 w-4 text-muted-foreground" />
								<a
									href={`tel:${job.client_phone}`}
									className="text-primary hover:underline"
								>
									{job.client_phone}
								</a>
							</div>
						)}
						{job.client_address && (
							<div className="flex items-center gap-2">
								<MapPin className="h-4 w-4 text-muted-foreground" />
								<span>{job.client_address}</span>
							</div>
						)}
					</CardContent>
				</Card>
			</div>

			{/* Tabs */}
			<Tabs defaultValue="timesheets" className="space-y-4">
				<TabsList>
					<TabsTrigger value="timesheets" className="gap-2">
						<Clock className="h-4 w-4" />
						Timesheets
					</TabsTrigger>
					<TabsTrigger value="diary" className="gap-2">
						<BookOpen className="h-4 w-4" />
						Site Diary
					</TabsTrigger>
					<TabsTrigger value="receipts" className="gap-2">
						<Receipt className="h-4 w-4" />
						Receipts
					</TabsTrigger>
					<TabsTrigger value="documents" className="gap-2">
						<FileText className="h-4 w-4" />
						Documents
					</TabsTrigger>
					<TabsTrigger value="invoices" className="gap-2">
						<Receipt className="h-4 w-4" />
						Invoices
					</TabsTrigger>
				</TabsList>
				<TabsContent value="timesheets" className="mt-4">
					<ExternalTimesheetsTab
						jobId={id}
						timeLogs={timeLogs}
						hourlyRate={job.hourly_rate ?? 0}
						jobTitle={job.title}
						clientName={job.client_name}
					/>
				</TabsContent>
				<TabsContent value="diary" className="mt-4">
					<ExternalSiteDiaryTab jobId={id} diaryEntries={diaryEntries} />
				</TabsContent>
				<TabsContent value="receipts" className="mt-4">
					<ExternalReceiptsTab documents={documents} timeLogs={timeLogs} />
				</TabsContent>
				<TabsContent value="documents" className="mt-4">
					<ExternalDocumentsTab
						jobId={id}
						documents={documents}
						timeLogs={timeLogs}
					/>
				</TabsContent>
				<TabsContent value="invoices" className="mt-4">
					<ExternalInvoicesTab
						jobId={id}
						invoices={invoices}
						timeLogs={timeLogs}
						clientName={job.client_name ?? ""}
						clientCompany={job.client_company}
						clientEmail={job.client_email}
						clientAddress={job.client_address}
						hourlyRate={job.hourly_rate ?? 0}
					/>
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
