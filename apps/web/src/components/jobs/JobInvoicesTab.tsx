"use client";

import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSignedUrlCached } from "@/hooks/useSignedUrlCached";
import { Card, CardContent } from "@/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { FileText, Receipt } from "lucide-react";
import { format } from "date-fns";

const STORAGE_URL_PATTERN = /\/storage\/v1\/object\/public\//;

interface InvoiceRow {
	id: string;
	type: "payment" | "refund";
	file_name: string;
	file_url: string;
	created_at: string;
}

function InvoiceFileLink({ row }: { row: InvoiceRow }) {
	const isStorageUrl = STORAGE_URL_PATTERN.test(row.file_url);
	const { signedUrl } = useSignedUrlCached(isStorageUrl ? row.file_url : null);
	const href = isStorageUrl ? (signedUrl ?? row.file_url) : row.file_url;
	return (
		<a
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			className="flex min-w-0 items-center gap-2 font-medium text-primary hover:underline"
		>
			{row.type === "payment" ? (
				<FileText className="h-4 w-4 shrink-0" />
			) : (
				<Receipt className="h-4 w-4 shrink-0" />
			)}
			<span className="truncate">{row.file_name}</span>
		</a>
	);
}

interface JobInvoicesTabProps {
	jobId: string;
	onRefresh?: () => void;
}

export default function JobInvoicesTab({ jobId }: JobInvoicesTabProps) {
	const { data: invoiceRows, isLoading } = useQuery({
		queryKey: ["job-stripe-invoice-files", jobId],
		queryFn: async () => {
			const { data, error } = await (supabase as any)
				.from("job_stripe_invoice_files")
				.select("id, file_name, file_url, created_at")
				.eq("job_id", jobId)
				.order("created_at", { ascending: false });
			if (error) throw error;
			return (data ?? []).map((r: { id: string; file_name: string; file_url: string; created_at: string }) => ({
				id: r.id,
				type: "payment" as const,
				file_name: r.file_name,
				file_url: r.file_url,
				created_at: r.created_at,
			}));
		},
		enabled: !!jobId,
	});

	const { data: refundRows, isLoading: refundLoading } = useQuery({
		queryKey: ["job-stripe-refund-files", jobId],
		queryFn: async () => {
			const { data, error } = await (supabase as any)
				.from("job_stripe_refund_files")
				.select("id, file_name, file_url, created_at")
				.eq("job_id", jobId)
				.order("created_at", { ascending: false });
			if (error) throw error;
			return (data ?? []).map((r: { id: string; file_name: string; file_url: string; created_at: string }) => ({
				id: r.id,
				type: "refund" as const,
				file_name: r.file_name,
				file_url: r.file_url,
				created_at: r.created_at,
			}));
		},
		enabled: !!jobId,
	});

	const combined: InvoiceRow[] = [
		...(invoiceRows ?? []),
		...(refundRows ?? []),
	].sort(
		(a, b) =>
			new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
	);

	const loading = isLoading || refundLoading;

	if (loading) {
		return (
			<Card>
				<CardContent className="py-8">
					<div className="h-24 animate-pulse rounded bg-muted" />
				</CardContent>
			</Card>
		);
	}

	if (combined.length === 0) {
		return (
			<Card>
				<CardContent className="py-12 text-center">
					<Receipt className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
					<p className="text-muted-foreground">
						No payment invoices or refund receipts yet.
					</p>
				</CardContent>
			</Card>
		);
	}

	return (
		<Card>
			<CardContent className="pt-6">
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Type</TableHead>
							<TableHead>Document</TableHead>
							<TableHead>Date</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{combined.map((row) => (
							<TableRow key={`${row.type}-${row.id}`}>
								<TableCell>
									{row.type === "payment"
										? "Payment invoice"
										: "Refund receipt"}
								</TableCell>
								<TableCell>
									<InvoiceFileLink row={row} />
								</TableCell>
								<TableCell className="text-muted-foreground">
									{format(new Date(row.created_at), "d MMM yyyy")}
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</CardContent>
		</Card>
	);
}
