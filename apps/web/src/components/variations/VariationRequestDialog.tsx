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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import {
	createNotification,
	getUserIdFromProfileId,
} from "@/lib/notifications";

export type VariationType =
	| "scope_increase"
	| "scope_decrease"
	| "timeline_extension"
	| "timeline_reduction"
	| "material_change"
	| "other";

export interface MilestoneOption {
	id: string;
	title: string;
	amount: number;
	order_index: number;
}

interface VariationRequestDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	jobId: string;
	jobTitle: string;
	requesterId: string;
	otherPartyId: string;
	currentTotal?: number;
	milestones?: MilestoneOption[];
	onSuccess?: () => void;
}

const VARIATION_TYPE_LABELS: Record<VariationType, string> = {
	scope_increase: "Scope Increase",
	scope_decrease: "Scope Decrease",
	timeline_extension: "Timeline Extension",
	timeline_reduction: "Timeline Reduction",
	material_change: "Material/Specification Change",
	other: "Other",
};

export default function VariationRequestDialog({
	open,
	onOpenChange,
	jobId,
	jobTitle,
	requesterId,
	otherPartyId,
	currentTotal = 0,
	milestones = [],
	onSuccess,
}: VariationRequestDialogProps) {
	const [loading, setLoading] = useState(false);
	const [variationType, setVariationType] =
		useState<VariationType>("scope_increase");
	const [title, setTitle] = useState("");
	const [description, setDescription] = useState("");
	const [amountChange, setAmountChange] = useState("");
	const [daysChange, setDaysChange] = useState("");

	// Milestone: add to existing or create new (only when amount increase)
	type MilestoneApplyMode = "existing" | "new";
	const [milestoneApplyMode, setMilestoneApplyMode] =
		useState<MilestoneApplyMode>("existing");
	const [newMilestoneTitle, setNewMilestoneTitle] = useState("");

	// Auto-select first unpaid milestone if available
	const firstUnpaidMilestone =
		milestones.find((m) => m.order_index >= 0) || null;
	const [selectedMilestoneId, setSelectedMilestoneId] = useState<string>(
		firstUnpaidMilestone?.id || "",
	);

	// Sync auto-selection when milestones change (e.g. dialog opens)
	useEffect(() => {
		if (open && milestones.length > 0 && !selectedMilestoneId) {
			// Select first unpaid milestone
			const unpaid = milestones.find((m) => true); // all passed milestones are valid choices
			if (unpaid) setSelectedMilestoneId(unpaid.id);
		}
	}, [open, milestones, selectedMilestoneId]);

	const resetForm = () => {
		setVariationType("scope_increase");
		setTitle("");
		setDescription("");
		setAmountChange("");
		setDaysChange("");
		setSelectedMilestoneId("");
		setMilestoneApplyMode("existing");
		setNewMilestoneTitle("");
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		if (!title.trim()) {
			toast({
				title: "Error",
				description: "Please provide a title for this variation",
				variant: "destructive",
			});
			return;
		}

		if (!description.trim()) {
			toast({
				title: "Error",
				description: "Please describe the variation",
				variant: "destructive",
			});
			return;
		}

		setLoading(true);
		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();
			if (!session?.access_token) {
				throw new Error("You must be signed in to submit a variation.");
			}

			// Calculate amount change (negative for decreases)
			let finalAmountChange = Number.parseFloat(amountChange) || 0;
			if (variationType === "scope_decrease") {
				finalAmountChange = -Math.abs(finalAmountChange);
			}

			// Calculate days change (negative for reductions)
			let finalDaysChange = Number.parseInt(daysChange) || 0;
			if (variationType === "timeline_reduction") {
				finalDaysChange = -Math.abs(finalDaysChange);
			}

			const isScopeDecrease = variationType === "scope_decrease";
			const hasAmountField = [
				"scope_increase",
				"scope_decrease",
				"material_change",
				"other",
			].includes(variationType);
			const applyToNewMilestone =
				milestoneApplyMode === "new" ||
				(milestones.length === 0 && hasAmountField && !isScopeDecrease);

			if (applyToNewMilestone && finalAmountChange <= 0) {
				toast({
					title: "Error",
					description:
						"Creating a new milestone requires a positive amount. Use an existing milestone for decreases or enter an amount.",
					variant: "destructive",
				});
				setLoading(false);
				return;
			}

			const response = await fetch("/api/job-variations", {
				method: "POST",
				headers: {
					Authorization: `Bearer ${session.access_token}`,
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					jobId,
					variationType,
					title: title.trim(),
					description: description.trim(),
					amountChange: finalAmountChange,
					daysChange: finalDaysChange,
					milestoneId: applyToNewMilestone ? null : selectedMilestoneId || null,
					createNewMilestone: applyToNewMilestone,
					newMilestoneTitle: applyToNewMilestone
						? (newMilestoneTitle.trim() || null)
						: null,
				}),
			});

			const payload = await response.json().catch(() => null);
			if (!response.ok) {
				throw new Error(payload?.error || "Failed to submit variation");
			}

			// Notify the other party
			const otherPartyUserId = await getUserIdFromProfileId(otherPartyId);
			if (otherPartyUserId) {
				await createNotification({
					userId: otherPartyUserId,
					type: "variation_request",
					title: "Variation Awaiting Final Approval",
					message: `A variation for "${jobTitle}" has been submitted and signed off by the proposer: ${title}. Your final approval is required before the addendum is created.`,
					link: `/builder/jobs/${jobId}`, // Will need adjustment based on role
					jobId,
					callerProfileId: requesterId,
				});
			}

			toast({
				title: "Variation Requested",
				description:
					"Your variation has been submitted and your sign-off has been recorded. The other party must give final approval before the addendum is created.",
			});

			resetForm();
			onOpenChange(false);
			onSuccess?.();
		} catch (error: any) {
			logger.error("Error creating variation:", error);
			toast({
				title: "Error",
				description: error.message || "Failed to submit variation",
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	const showAmountField = [
		"scope_increase",
		"scope_decrease",
		"material_change",
		"other",
	].includes(variationType);
	const showDaysField = [
		"timeline_extension",
		"timeline_reduction",
		"other",
	].includes(variationType);
	const showMilestoneSection =
		showAmountField &&
		(milestones.length > 0 || variationType !== "scope_decrease");
	const isScopeDecrease = variationType === "scope_decrease";
	const showMilestoneChoice =
		showMilestoneSection && milestones.length > 0 && !isScopeDecrease;
	const showExistingDropdown =
		showMilestoneSection &&
		milestones.length > 0 &&
		(isScopeDecrease || milestoneApplyMode === "existing");
	const showNewMilestoneTitleField =
		showMilestoneSection &&
		(milestoneApplyMode === "new" || milestones.length === 0);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-[500px]">
				<DialogHeader>
					<DialogTitle>Request Variation</DialogTitle>
					<DialogDescription>
						Submitting this variation records your approval/sign-off. The other
						party must give final approval before changes take effect and the
						addendum is created.
					</DialogDescription>
				</DialogHeader>

				<form onSubmit={handleSubmit} className="space-y-4">
					<div className="space-y-2">
						<Label htmlFor="variationType">Variation Type</Label>
						<Select
							value={variationType}
							onValueChange={(v) => setVariationType(v as VariationType)}
						>
							<SelectTrigger>
								<SelectValue placeholder="Select type" />
							</SelectTrigger>
							<SelectContent>
								{Object.entries(VARIATION_TYPE_LABELS).map(([value, label]) => (
									<SelectItem key={value} value={value}>
										{label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>

					<div className="space-y-2">
						<Label htmlFor="title">Title</Label>
						<Input
							id="title"
							value={title}
							onChange={(e) => setTitle(e.target.value)}
							placeholder="Brief title for this variation"
							required
						/>
					</div>

					<div className="space-y-2">
						<Label htmlFor="description">Description</Label>
						<Textarea
							id="description"
							value={description}
							onChange={(e) => setDescription(e.target.value)}
							placeholder="Describe what's changing and why..."
							rows={4}
							required
						/>
					</div>

					{showMilestoneSection && (
						<div className="space-y-3">
							<Label>Apply to Milestone</Label>
							{showMilestoneChoice ? (
								<RadioGroup
									value={milestoneApplyMode}
									onValueChange={(v) =>
										setMilestoneApplyMode(v as MilestoneApplyMode)
									}
									className="flex flex-col gap-2"
								>
									<div className="flex items-center space-x-2">
										<RadioGroupItem value="existing" id="milestone-existing" />
										<Label
											htmlFor="milestone-existing"
											className="font-normal cursor-pointer"
										>
											Add to existing milestone
										</Label>
									</div>
									<div className="flex items-center space-x-2">
										<RadioGroupItem value="new" id="milestone-new" />
										<Label
											htmlFor="milestone-new"
											className="font-normal cursor-pointer"
										>
											Create new milestone for this variation
										</Label>
									</div>
								</RadioGroup>
							) : milestones.length === 0 ? (
								<p className="text-muted-foreground text-sm">
									A new milestone will be created for this variation when
									approved.
								</p>
							) : null}

							{showExistingDropdown && (
								<div className="space-y-2">
									<Select
										value={selectedMilestoneId}
										onValueChange={setSelectedMilestoneId}
									>
										<SelectTrigger>
											<SelectValue placeholder="Select a milestone to update" />
										</SelectTrigger>
										<SelectContent>
											{milestones.map((milestone) => (
												<SelectItem key={milestone.id} value={milestone.id}>
													{milestone.order_index + 1}. {milestone.title} ($
													{milestone.amount.toLocaleString()})
												</SelectItem>
											))}
										</SelectContent>
									</Select>
									<p className="text-muted-foreground text-xs">
										The variation amount will be added to this milestone when
										approved.
									</p>
								</div>
							)}

							{showNewMilestoneTitleField && (
								<div className="space-y-2">
									<Label htmlFor="newMilestoneTitle">
										New milestone title (optional)
									</Label>
									<Input
										id="newMilestoneTitle"
										value={newMilestoneTitle}
										onChange={(e) => setNewMilestoneTitle(e.target.value)}
										placeholder="e.g. Extra scope – additional work"
									/>
									<p className="text-muted-foreground text-xs">
										Leave blank to use the variation title when the milestone is
										created.
									</p>
								</div>
							)}
						</div>
					)}

					{showAmountField && (
						<div className="space-y-2">
							<Label htmlFor="amountChange">
								{variationType === "scope_decrease"
									? "Amount to Reduce ($)"
									: "Additional Amount ($)"}
							</Label>
							<Input
								id="amountChange"
								type="number"
								min="0"
								step="0.01"
								value={amountChange}
								onChange={(e) => setAmountChange(e.target.value)}
								placeholder="0.00"
							/>
							{currentTotal > 0 && amountChange && (
								<p className="text-muted-foreground text-sm">
									New total: $
									{(
										currentTotal +
										(variationType === "scope_decrease"
											? -Math.abs(Number.parseFloat(amountChange) || 0)
											: Number.parseFloat(amountChange) || 0)
									).toLocaleString()}
								</p>
							)}
							{showExistingDropdown &&
								selectedMilestoneId &&
								amountChange && (
								<p className="text-muted-foreground text-sm">
									{(() => {
										const selectedMilestone = milestones.find(
											(m) => m.id === selectedMilestoneId,
										);
										if (!selectedMilestone) return null;
										const change =
											variationType === "scope_decrease"
												? -Math.abs(Number.parseFloat(amountChange) || 0)
												: Number.parseFloat(amountChange) || 0;
										return `Milestone will become: $${(selectedMilestone.amount + change).toLocaleString()}`;
									})()}
								</p>
							)}
						</div>
					)}

					{showDaysField && (
						<div className="space-y-2">
							<Label htmlFor="daysChange">
								{variationType === "timeline_reduction"
									? "Days to Reduce"
									: "Additional Days"}
							</Label>
							<Input
								id="daysChange"
								type="number"
								min="0"
								value={daysChange}
								onChange={(e) => setDaysChange(e.target.value)}
								placeholder="0"
							/>
						</div>
					)}

					<DialogFooter>
						<Button
							type="button"
							variant="outline"
							onClick={() => onOpenChange(false)}
							disabled={loading}
						>
							Cancel
						</Button>
						<Button type="submit" disabled={loading}>
							{loading ? "Submitting..." : "Submit Request"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
