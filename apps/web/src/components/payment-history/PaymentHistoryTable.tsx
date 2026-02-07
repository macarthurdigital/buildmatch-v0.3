"use client";

import { format } from "date-fns";
import type { PaymentHistoryEntry } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";

interface PaymentHistoryTableProps {
	entries: PaymentHistoryEntry[];
	loading?: boolean;
}

export default function PaymentHistoryTable({
	entries,
	loading = false,
}: PaymentHistoryTableProps) {
	if (loading) {
		return (
			<div className="flex items-center justify-center py-12 text-muted-foreground">
				Loading…
			</div>
		);
	}

	if (entries.length === 0) {
		return (
			<div className="py-12 text-center text-muted-foreground">
				No payments or refunds yet.
			</div>
		);
	}

	return (
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>Date & time</TableHead>
					<TableHead>Description</TableHead>
					<TableHead>Type</TableHead>
					<TableHead className="text-right">Amount</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{entries.map((entry) => (
					<TableRow key={entry.id}>
						<TableCell className="whitespace-nowrap">
							{format(new Date(entry.date), "dd MMM yyyy, HH:mm")}
						</TableCell>
						<TableCell>{entry.description}</TableCell>
						<TableCell>
							<Badge
								variant={
									entry.type === "payment" ? "default" : "secondary"
								}
							>
								{entry.type === "payment" ? "Payment" : "Refund"}
							</Badge>
						</TableCell>
						<TableCell
							className={`text-right font-medium ${
								entry.amount >= 0
									? "text-green-600"
									: "text-destructive"
							}`}
						>
							{entry.amount >= 0 ? "+" : ""}$
							{Math.abs(entry.amount).toLocaleString()}
						</TableCell>
					</TableRow>
				))}
			</TableBody>
		</Table>
	);
}
