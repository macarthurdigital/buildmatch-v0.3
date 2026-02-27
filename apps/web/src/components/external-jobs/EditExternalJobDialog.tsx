"use client";

import { useEffect, useState } from "react";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";
import type { ExternalJob } from "@/lib/types";
import { useUpdateExternalJob } from "@/hooks/useExternalJobs";
import { toast } from "sonner";

const tradeOptions = (
	Object.entries(TRADE_TYPE_LABELS) as [TradeType, string][]
).sort((a, b) => a[1].localeCompare(b[1]));

interface EditExternalJobDialogProps {
	job: ExternalJob | null;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export function EditExternalJobDialog({
	job,
	open,
	onOpenChange,
}: EditExternalJobDialogProps) {
	const updateJob = useUpdateExternalJob(job?.id ?? "", {
		onSuccess: () => {
			toast.success("Job updated");
			onOpenChange(false);
		},
		onError: (e) => toast.error(e.message),
	});

	const [title, setTitle] = useState("");
	const [clientName, setClientName] = useState("");
	const [clientCompany, setClientCompany] = useState("");
	const [clientEmail, setClientEmail] = useState("");
	const [clientPhone, setClientPhone] = useState("");
	const [clientAddress, setClientAddress] = useState("");
	const [tradeType, setTradeType] = useState<string>("");
	const [location, setLocation] = useState("");
	const [hourlyRate, setHourlyRate] = useState("");
	const [contractValue, setContractValue] = useState("");
	const [pricingType, setPricingType] = useState<"lump_sum" | "hourly">(
		"lump_sum",
	);
	const [startDate, setStartDate] = useState("");
	const [status, setStatus] = useState("active");
	const [notes, setNotes] = useState("");

	useEffect(() => {
		if (!job) return;
		setTitle(job.title);
		setClientName(job.client_name ?? "");
		setClientCompany(job.client_company ?? "");
		setClientEmail(job.client_email ?? "");
		setClientPhone(job.client_phone ?? "");
		setClientAddress(job.client_address ?? "");
		setTradeType(job.trade_type ?? "");
		setLocation(job.location ?? "");
		setHourlyRate(
			job.hourly_rate != null ? String(job.hourly_rate) : "",
		);
		setContractValue(
			job.contract_value != null ? String(job.contract_value) : "",
		);
		setPricingType((job.pricing_type as "lump_sum" | "hourly") || "lump_sum");
		setStartDate(job.start_date ?? "");
		setStatus(job.status ?? "active");
		setNotes(job.notes ?? "");
	}, [job]);

	function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!job || !title.trim()) {
			toast.error("Title is required");
			return;
		}
		updateJob.mutate({
			title: title.trim(),
			client_name: clientName.trim() || undefined,
			client_company: clientCompany.trim() || undefined,
			client_email: clientEmail.trim() || undefined,
			client_phone: clientPhone.trim() || undefined,
			client_address: clientAddress.trim() || undefined,
			trade_type: tradeType || undefined,
			location: location.trim() || undefined,
			hourly_rate: hourlyRate ? Number(hourlyRate) : undefined,
			contract_value: contractValue ? Number(contractValue) : undefined,
			pricing_type: pricingType,
			start_date: startDate || undefined,
			status,
			notes: notes.trim() || undefined,
		});
	}

	if (!job) return null;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>Edit job</DialogTitle>
				</DialogHeader>
				<form onSubmit={handleSubmit} className="space-y-4">
					<div className="space-y-2">
						<Label htmlFor="edit-title">Job title *</Label>
						<Input
							id="edit-title"
							value={title}
							onChange={(e) => setTitle(e.target.value)}
							required
						/>
					</div>
					<div className="grid grid-cols-2 gap-4">
						<div className="space-y-2">
							<Label htmlFor="edit-client_name">Client name</Label>
							<Input
								id="edit-client_name"
								value={clientName}
								onChange={(e) => setClientName(e.target.value)}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="edit-client_company">Company</Label>
							<Input
								id="edit-client_company"
								value={clientCompany}
								onChange={(e) => setClientCompany(e.target.value)}
							/>
						</div>
					</div>
					<div className="space-y-2">
						<Label htmlFor="edit-client_email">Client email</Label>
						<Input
							id="edit-client_email"
							type="email"
							value={clientEmail}
							onChange={(e) => setClientEmail(e.target.value)}
						/>
					</div>
					<div className="space-y-2">
						<Label htmlFor="edit-client_phone">Client phone</Label>
						<Input
							id="edit-client_phone"
							value={clientPhone}
							onChange={(e) => setClientPhone(e.target.value)}
						/>
					</div>
					<div className="space-y-2">
						<Label htmlFor="edit-client_address">Client address</Label>
						<Input
							id="edit-client_address"
							value={clientAddress}
							onChange={(e) => setClientAddress(e.target.value)}
						/>
					</div>
					<div className="space-y-2">
						<Label>Trade type</Label>
						<Select value={tradeType} onValueChange={setTradeType}>
							<SelectTrigger>
								<SelectValue placeholder="Select trade" />
							</SelectTrigger>
							<SelectContent>
								{tradeOptions.map(([value, label]) => (
									<SelectItem key={value} value={value}>
										{label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					<div className="space-y-2">
						<Label htmlFor="edit-location">Location</Label>
						<Input
							id="edit-location"
							value={location}
							onChange={(e) => setLocation(e.target.value)}
						/>
					</div>
					<div className="grid grid-cols-2 gap-4">
						<div className="space-y-2">
							<Label>Pricing type</Label>
							<Select
								value={pricingType}
								onValueChange={(v) =>
									setPricingType(v as "lump_sum" | "hourly")
								}
							>
								<SelectTrigger>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="lump_sum">Lump sum</SelectItem>
									<SelectItem value="hourly">Hourly</SelectItem>
								</SelectContent>
							</Select>
						</div>
						<div className="space-y-2">
							<Label>Status</Label>
							<Select value={status} onValueChange={setStatus}>
								<SelectTrigger>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="active">Active</SelectItem>
									<SelectItem value="completed">Completed</SelectItem>
									<SelectItem value="on_hold">On hold</SelectItem>
								</SelectContent>
							</Select>
						</div>
					</div>
					<div className="space-y-2">
						<Label htmlFor="edit-start_date">Start date</Label>
						<Input
							id="edit-start_date"
							type="date"
							value={startDate}
							onChange={(e) => setStartDate(e.target.value)}
						/>
					</div>
					<div className="grid grid-cols-2 gap-4">
						<div className="space-y-2">
							<Label htmlFor="edit-hourly_rate">Hourly rate ($)</Label>
							<Input
								id="edit-hourly_rate"
								type="number"
								min={0}
								step={0.01}
								value={hourlyRate}
								onChange={(e) => setHourlyRate(e.target.value)}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="edit-contract_value">Contract value ($)</Label>
							<Input
								id="edit-contract_value"
								type="number"
								min={0}
								step={0.01}
								value={contractValue}
								onChange={(e) => setContractValue(e.target.value)}
							/>
						</div>
					</div>
					<div className="space-y-2">
						<Label htmlFor="edit-notes">Notes</Label>
						<Input
							id="edit-notes"
							value={notes}
							onChange={(e) => setNotes(e.target.value)}
						/>
					</div>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => onOpenChange(false)}
						>
							Cancel
						</Button>
						<Button type="submit" disabled={updateJob.isPending}>
							{updateJob.isPending ? "Saving…" : "Save changes"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
