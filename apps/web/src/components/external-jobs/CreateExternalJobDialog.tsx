"use client";

import { useState } from "react";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";
import { useCreateExternalJob } from "@/hooks/useExternalJobs";
import { toast } from "sonner";

const tradeOptions = (
	Object.entries(TRADE_TYPE_LABELS) as [TradeType, string][]
).sort((a, b) => a[1].localeCompare(b[1]));

interface CreateExternalJobDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onCreated?: () => void;
}

export function CreateExternalJobDialog({
	open,
	onOpenChange,
	onCreated,
}: CreateExternalJobDialogProps) {
	const createJob = useCreateExternalJob({
		onSuccess: () => {
			resetForm();
			onOpenChange(false);
			onCreated?.();
			toast.success("Job created");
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

	function resetForm() {
		setTitle("");
		setClientName("");
		setClientCompany("");
		setClientEmail("");
		setClientPhone("");
		setClientAddress("");
		setTradeType("");
		setLocation("");
		setHourlyRate("");
		setContractValue("");
		setPricingType("lump_sum");
		setStartDate("");
		setStatus("active");
		setNotes("");
	}

	function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!title.trim()) {
			toast.error("Title is required");
			return;
		}
		if (!clientName.trim()) {
			toast.error("Contact name is required");
			return;
		}
		createJob.mutate({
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

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>Add external job</DialogTitle>
					<DialogDescription>
						Track a job that's not on BuildMatch.
					</DialogDescription>
				</DialogHeader>
				<form onSubmit={handleSubmit} className="flex flex-col gap-4">
					<div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
						<div className="space-y-2">
							<Label htmlFor="title">Job title *</Label>
							<Input
								id="title"
								value={title}
								onChange={(e) => setTitle(e.target.value)}
								placeholder="e.g. Kitchen renovation"
								required
							/>
						</div>
						<div className="grid grid-cols-2 gap-4">
							<div className="space-y-2">
								<Label htmlFor="client_name">Contact name *</Label>
								<Input
									id="client_name"
									value={clientName}
									onChange={(e) => setClientName(e.target.value)}
									placeholder="e.g. Builder or direct client"
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="client_company">Company</Label>
								<Input
									id="client_company"
									value={clientCompany}
									onChange={(e) => setClientCompany(e.target.value)}
									placeholder="Optional"
								/>
							</div>
						</div>
						<div className="grid grid-cols-2 gap-4">
							<div className="space-y-2">
								<Label htmlFor="client_email">Contact email</Label>
								<Input
									id="client_email"
									type="email"
									value={clientEmail}
									onChange={(e) => setClientEmail(e.target.value)}
									placeholder="Optional"
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="client_phone">Contact phone</Label>
								<Input
									id="client_phone"
									value={clientPhone}
									onChange={(e) => setClientPhone(e.target.value)}
									placeholder="Optional"
								/>
							</div>
						</div>
						<div className="space-y-2">
							<Label htmlFor="client_address">Contact address</Label>
							<Input
								id="client_address"
								value={clientAddress}
								onChange={(e) => setClientAddress(e.target.value)}
								placeholder="Optional"
							/>
						</div>
						<div className="grid grid-cols-2 gap-4">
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
								<Label htmlFor="location">Location</Label>
								<Input
									id="location"
									value={location}
									onChange={(e) => setLocation(e.target.value)}
									placeholder="Suburb, State"
								/>
							</div>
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
										<SelectItem value="lump_sum">Fixed Price</SelectItem>
										<SelectItem value="hourly">Hourly Rate</SelectItem>
									</SelectContent>
								</Select>
							</div>
							<div className="space-y-2">
								<Label htmlFor="start_date">Start date</Label>
								<Input
									id="start_date"
									type="date"
									value={startDate}
									onChange={(e) => setStartDate(e.target.value)}
								/>
							</div>
						</div>
						<div className="space-y-2">
							<Label htmlFor="pricing_value">
								{pricingType === "hourly"
									? "Hourly rate ($)"
									: "Contract value ($)"}
							</Label>
							<Input
								id="pricing_value"
								type="number"
								min={0}
								step={0.01}
								value={pricingType === "hourly" ? hourlyRate : contractValue}
								onChange={(e) =>
									pricingType === "hourly"
										? setHourlyRate(e.target.value)
										: setContractValue(e.target.value)
								}
								placeholder="0.00"
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="notes">Notes</Label>
							<Textarea
								id="notes"
								value={notes}
								onChange={(e) => setNotes(e.target.value)}
								placeholder="Optional notes about this job"
								rows={3}
							/>
						</div>
					</div>
					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => onOpenChange(false)}
						>
							Cancel
						</Button>
						<Button
							type="submit"
							disabled={
								createJob.isPending ||
								!title.trim() ||
								!clientName.trim()
							}
						>
							{createJob.isPending ? "Creating…" : "Create job"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
