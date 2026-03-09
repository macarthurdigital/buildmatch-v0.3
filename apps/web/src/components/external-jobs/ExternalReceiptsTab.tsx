"use client";

import { format } from "date-fns";
import { Receipt } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getSignedUrlForPath } from "@/hooks/useSignedUrlCached";
import { getExternalJobReceiptItems } from "@/lib/external-job-receipts";
import type { ExternalJobDocument, ExternalTimeLog } from "@/lib/types";

const BUCKET = "external-job-files";

function ReceiptLink({
	path,
	label,
}: {
	path: string;
	label: string;
}) {
	const queryClient = useQueryClient();
	const [href, setHref] = useState("#");

	const getSignedUrl = useCallback(
		async (receiptPath: string) => getSignedUrlForPath(queryClient, BUCKET, receiptPath, 3600),
		[queryClient],
	);

	useEffect(() => {
		let cancelled = false;
		getSignedUrl(path).then((url) => {
			if (!cancelled) setHref(url);
		});
		return () => {
			cancelled = true;
		};
	}, [getSignedUrl, path]);

	return (
		<a
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			className="font-medium text-primary hover:underline"
		>
			{label}
		</a>
	);
}

interface ExternalReceiptsTabProps {
	documents: ExternalJobDocument[];
	timeLogs: ExternalTimeLog[];
}

export function ExternalReceiptsTab({
	documents,
	timeLogs,
}: ExternalReceiptsTabProps) {
	const receiptItems = useMemo(
		() => getExternalJobReceiptItems(documents, timeLogs),
		[documents, timeLogs],
	);

	const groupedReceipts = useMemo(() => {
		const groups = new Map<
			string,
			{
				work_date: string;
				description: string | null;
				items: typeof receiptItems;
			}
		>();

		for (const receipt of receiptItems) {
			const existing = groups.get(receipt.external_time_log_id);
			if (existing) {
				existing.items.push(receipt);
				continue;
			}
			groups.set(receipt.external_time_log_id, {
				work_date: receipt.work_date,
				description: receipt.time_log_description,
				items: [receipt],
			});
		}

		return [...groups.entries()]
			.map(([timeLogId, group]) => ({
				timeLogId,
				workDate: group.work_date,
				description: group.description,
				items: group.items,
			}))
			.sort((a, b) => (a.workDate < b.workDate ? 1 : -1));
	}, [receiptItems]);

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2 text-lg">
					<Receipt className="h-5 w-5" />
					Receipts
				</CardTitle>
				<CardDescription>
					{receiptItems.length} receipt{receiptItems.length === 1 ? "" : "s"} linked to
					timesheets
				</CardDescription>
			</CardHeader>
			<CardContent>
				{groupedReceipts.length === 0 ? (
					<p className="py-8 text-center text-muted-foreground text-sm">
						No timesheet receipts yet.
					</p>
				) : (
					<div className="space-y-4">
						{groupedReceipts.map((group) => (
							<div key={group.timeLogId} className="rounded-lg border">
								<div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-4 py-3">
									<div>
										<p className="font-medium">
											{format(new Date(`${group.workDate}T00:00:00`), "MMM d, yyyy")}
										</p>
										{group.description && (
											<p className="text-muted-foreground text-sm">
												{group.description}
											</p>
										)}
									</div>
									<Badge variant="secondary">
										{group.items.length} receipt{group.items.length === 1 ? "" : "s"}
									</Badge>
								</div>
								<div className="divide-y">
									{group.items.map((receipt) => (
										<div
											key={receipt.id}
											className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
										>
											<div className="min-w-0 flex-1">
												<ReceiptLink path={receipt.url} label={receipt.name} />
												<div className="mt-1 flex flex-wrap items-center gap-2 text-muted-foreground text-xs">
													<span>
														Uploaded{" "}
														{format(new Date(receipt.created_at), "dd MMM yyyy")}
													</span>
													{receipt.is_legacy_attachment && (
														<Badge variant="outline">Legacy attachment</Badge>
													)}
												</div>
											</div>
										</div>
									))}
								</div>
							</div>
						))}
					</div>
				)}
			</CardContent>
		</Card>
	);
}
