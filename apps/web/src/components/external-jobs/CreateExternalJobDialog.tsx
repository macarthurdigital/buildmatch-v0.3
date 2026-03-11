"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useCreateExternalJob } from "@/hooks/useExternalJobs";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";

interface CreateExternalJobDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onCreated: () => void;
}

export default function CreateExternalJobDialog({
	open,
	onOpenChange,
	onCreated,
}: CreateExternalJobDialogProps) {
	const { toast } = useToast();
	const createJob = useCreateExternalJob({
		onSuccess: () => {
			toast({ title: "External job created!" });
			resetForm();
			onOpenChange(false);
			onCreated();
		},
		onError: (err) => {
			toast({
				title: "Error",
				description: err.message,
				variant: "destructive",
			});
		},
	});

	const [title, setTitle] = useState("");
	const [clientName, setClientName] = useState("");
	const [clientCompany, setClientCompany] = useState("");
	const [clientEmail, setClientEmail] = useState("");
	const [clientPhone, setClientPhone] = useState("");
	const [clientAddress, setClientAddress] = useState("");
	const [tradeType, setTradeType] = useState<string>("");
	const [location, setLocation] = useState("");
	const [pricingType, setPricingType] = useState<string>("fixed");
	const [hourlyRate, setHourlyRate] = useState("");
	const [contractValue, setContractValue] = useState("");
	const [notes, setNotes] = useState("");

	const resetForm = () => {
		setTitle("");
		setClientName("");
		setClientCompany("");
		setClientEmail("");
		setClientPhone("");
		setClientAddress("");
		setTradeType("");
		setLocation("");
		setPricingType("fixed");
		setHourlyRate("");
		setContractValue("");
		setNotes("");
	};

	const handleSubmit = () => {
		if (!title.trim() || !clientName.trim()) return;
		createJob.mutate({
			title: title.trim(),
			client_name: clientName.trim(),
			client_company: clientCompany.trim() || undefined,
			client_email: clientEmail.trim() || undefined,
			client_phone: clientPhone.trim() || undefined,
			client_address: clientAddress.trim() || undefined,
			trade_type: tradeType || undefined,
			location: location.trim() || undefined,
			pricing_type: pricingType,
			hourly_rate: hourlyRate ? Number.parseFloat(hourlyRate) : undefined,
			contract_value: contractValue
				? Number.parseFloat(contractValue)
				: undefined,
			notes: notes.trim() || undefined,
			status: "active",
		});
	};

	const saving = createJob.isPending;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-w-lg">
				<DialogHeader>
					<DialogTitle>Add External Job</DialogTitle>
					<DialogDescription>
						Track a job that&apos;s not on BuildMatch
					</DialogDescription>
				</DialogHeader>

				<div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
					<div>
						<Label htmlFor="ext-title">Job Title *</Label>
						<Input
							id="ext-title"
							value={title}
							onChange={(e) => setTitle(e.target.value)}
							placeholder="e.g. Kitchen renovation"
						/>
					</div>

					<div className="grid grid-cols-2 gap-3">
						<div>
							<Label htmlFor="ext-client">Contact Name *</Label>
							<Input
								id="ext-client"
								value={clientName}
								onChange={(e) => setClientName(e.target.value)}
								placeholder="e.g. Builder or direct client"
							/>
						</div>
						<div>
							<Label htmlFor="ext-company">Company</Label>
							<Input
								id="ext-company"
								value={clientCompany}
								onChange={(e) => setClientCompany(e.target.value)}
								placeholder="Optional"
							/>
						</div>
					</div>

					<div className="grid grid-cols-2 gap-3">
						<div>
							<Label htmlFor="ext-email">Contact Email</Label>
							<Input
								id="ext-email"
								type="email"
								value={clientEmail}
								onChange={(e) => setClientEmail(e.target.value)}
								placeholder="Optional"
							/>
						</div>
						<div>
							<Label htmlFor="ext-phone">Contact Phone</Label>
							<Input
								id="ext-phone"
								value={clientPhone}
								onChange={(e) => setClientPhone(e.target.value)}
								placeholder="Optional"
							/>
						</div>
					</div>

					<div>
						<Label htmlFor="ext-address">Contact Address</Label>
						<Input
							id="ext-address"
							value={clientAddress}
							onChange={(e) => setClientAddress(e.target.value)}
							placeholder="Optional"
						/>
					</div>

					<div className="grid grid-cols-2 gap-3">
						<div>
							<Label>Trade Type</Label>
							<Select value={tradeType} onValueChange={setTradeType}>
								<SelectTrigger>
									<SelectValue placeholder="Select trade" />
								</SelectTrigger>
								<SelectContent>
									{Object.entries(TRADE_TYPE_LABELS).map(([value, label]) => (
										<SelectItem key={value} value={value}>
											{label}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
						<div>
							<Label htmlFor="ext-location">Location</Label>
							<Input
								id="ext-location"
								value={location}
								onChange={(e) => setLocation(e.target.value)}
								placeholder="Suburb, State"
							/>
						</div>
					</div>

					<div className="grid grid-cols-2 gap-3">
						<div>
							<Label>Pricing Type</Label>
							<Select value={pricingType} onValueChange={setPricingType}>
								<SelectTrigger>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="fixed">Fixed Price</SelectItem>
									<SelectItem value="hourly">Hourly Rate</SelectItem>
								</SelectContent>
							</Select>
						</div>
						<div>
							<Label htmlFor="ext-value">
								{pricingType === "hourly"
									? "Hourly Rate ($)"
									: "Contract Value ($)"}
							</Label>
							<Input
								id="ext-value"
								type="number"
								value={pricingType === "hourly" ? hourlyRate : contractValue}
								onChange={(e) =>
									pricingType === "hourly"
										? setHourlyRate(e.target.value)
										: setContractValue(e.target.value)
								}
								placeholder="0.00"
							/>
						</div>
					</div>

					<div>
						<Label htmlFor="ext-notes">Notes</Label>
						<Textarea
							id="ext-notes"
							value={notes}
							onChange={(e) => setNotes(e.target.value)}
							placeholder="Optional notes about this job"
							rows={3}
						/>
					</div>
				</div>

				<DialogFooter>
					<Button variant="outline" onClick={() => onOpenChange(false)}>
						Cancel
					</Button>
					<Button
						onClick={handleSubmit}
						disabled={saving || !title.trim() || !clientName.trim()}
					>
						{saving ? "Creating..." : "Create Job"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
