"use client";

import { useEffect, useState } from "react";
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
import { useUpdateExternalJob } from "@/hooks/useExternalJobs";
import { type ExternalJob, TRADE_TYPE_LABELS } from "@/lib/types";

interface EditExternalJobDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	job: ExternalJob;
	onUpdated: (updated: Partial<ExternalJob>) => void;
}

export default function EditExternalJobDialog({
	open,
	onOpenChange,
	job,
	onUpdated,
}: EditExternalJobDialogProps) {
	const { toast } = useToast();
	const updateJob = useUpdateExternalJob(job.id, {
		onSuccess: (updated) => {
			toast({ title: "Job updated!" });
			onUpdated(updated);
			onOpenChange(false);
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

	useEffect(() => {
		if (open && job) {
			setTitle(job.title);
			setClientName(job.client_name ?? "");
			setClientCompany(job.client_company ?? "");
			setClientEmail(job.client_email ?? "");
			setClientPhone(job.client_phone ?? "");
			setClientAddress(job.client_address ?? "");
			setTradeType(job.trade_type ?? "");
			setLocation(job.location ?? "");
			setPricingType(job.pricing_type ?? "fixed");
			setHourlyRate(job.hourly_rate?.toString() ?? "");
			setContractValue(job.contract_value?.toString() ?? "");
			setNotes(job.notes ?? "");
		}
	}, [open, job]);

	const handleSubmit = () => {
		if (!title.trim() || !clientName.trim()) return;
		updateJob.mutate({
			title: title.trim(),
			client_name: clientName.trim(),
			client_company: clientCompany.trim() || null,
			client_email: clientEmail.trim() || null,
			client_phone: clientPhone.trim() || null,
			client_address: clientAddress.trim() || null,
			trade_type: tradeType || null,
			location: location.trim() || null,
			pricing_type: pricingType,
			hourly_rate: hourlyRate ? Number.parseFloat(hourlyRate) : null,
			contract_value: contractValue ? Number.parseFloat(contractValue) : null,
			notes: notes.trim() || null,
		});
	};

	const saving = updateJob.isPending;

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-w-lg">
				<DialogHeader>
					<DialogTitle>Edit External Job</DialogTitle>
					<DialogDescription>Update job or contact details</DialogDescription>
				</DialogHeader>

				<div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
					<div>
						<Label htmlFor="edit-title">Job Title *</Label>
						<Input
							id="edit-title"
							value={title}
							onChange={(e) => setTitle(e.target.value)}
						/>
					</div>

					<div className="grid grid-cols-2 gap-3">
						<div>
							<Label htmlFor="edit-client">Contact Name *</Label>
							<Input
								id="edit-client"
								value={clientName}
								onChange={(e) => setClientName(e.target.value)}
							/>
						</div>
						<div>
							<Label htmlFor="edit-company">Company</Label>
							<Input
								id="edit-company"
								value={clientCompany}
								onChange={(e) => setClientCompany(e.target.value)}
							/>
						</div>
					</div>

					<div className="grid grid-cols-2 gap-3">
						<div>
							<Label htmlFor="edit-email">Contact Email</Label>
							<Input
								id="edit-email"
								type="email"
								value={clientEmail}
								onChange={(e) => setClientEmail(e.target.value)}
							/>
						</div>
						<div>
							<Label htmlFor="edit-phone">Contact Phone</Label>
							<Input
								id="edit-phone"
								value={clientPhone}
								onChange={(e) => setClientPhone(e.target.value)}
							/>
						</div>
					</div>

					<div>
						<Label htmlFor="edit-address">Contact Address</Label>
						<Input
							id="edit-address"
							value={clientAddress}
							onChange={(e) => setClientAddress(e.target.value)}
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
							<Label htmlFor="edit-location">Location</Label>
							<Input
								id="edit-location"
								value={location}
								onChange={(e) => setLocation(e.target.value)}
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
							<Label htmlFor="edit-value">
								{pricingType === "hourly"
									? "Hourly Rate ($)"
									: "Contract Value ($)"}
							</Label>
							<Input
								id="edit-value"
								type="number"
								value={pricingType === "hourly" ? hourlyRate : contractValue}
								onChange={(e) =>
									pricingType === "hourly"
										? setHourlyRate(e.target.value)
										: setContractValue(e.target.value)
								}
							/>
						</div>
					</div>

					<div>
						<Label htmlFor="edit-notes">Notes</Label>
						<Textarea
							id="edit-notes"
							value={notes}
							onChange={(e) => setNotes(e.target.value)}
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
						{saving ? "Saving..." : "Save Changes"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
