import { format } from "date-fns";
import {
	ArrowDown,
	ArrowUp,
	Calendar,
	Check,
	Clock,
	DollarSign,
	FileText,
	History,
	X,
} from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import {
	createNotification,
	getUserIdFromProfileId,
} from "@/lib/notifications";
import VariationHistoryDialog from "./VariationHistoryDialog";

export interface JobVariation {
	id: string;
	job_id: string;
	requested_by: string;
	variation_type: string;
	title: string;
	description: string;
	amount_change: number;
	days_change: number;
	status: "pending" | "approved" | "rejected" | "withdrawn";
	reviewed_by: string | null;
	reviewed_at: string | null;
	review_notes: string | null;
	created_at: string;
	updated_at: string;
	milestone_id: string | null;
	create_new_milestone?: boolean;
	new_milestone_title?: string | null;
	requester?: {
		full_name: string;
		company_name: string | null;
	};
	milestone?: {
		id: string;
		title: string;
		amount: number;
	} | null;
}

interface VariationListProps {
	variations: JobVariation[];
	currentUserId: string;
	jobTitle: string;
	isBuilder: boolean;
	onRefresh: () => void;
}

const VARIATION_TYPE_LABELS: Record<string, string> = {
	scope_increase: "Scope Increase",
	scope_decrease: "Scope Decrease",
	timeline_extension: "Timeline Extension",
	timeline_reduction: "Timeline Reduction",
	material_change: "Material Change",
	other: "Other",
};

const STATUS_BADGES: Record<
	string,
	{
		variant: "default" | "secondary" | "destructive" | "outline";
		label: string;
	}
> = {
	pending: { variant: "secondary", label: "Pending Approval" },
	approved: { variant: "default", label: "Approved" },
	rejected: { variant: "destructive", label: "Rejected" },
	withdrawn: { variant: "outline", label: "Withdrawn" },
};

export default function VariationList({
	variations,
	currentUserId,
	jobTitle,
	isBuilder,
	onRefresh,
}: VariationListProps) {
	const [processing, setProcessing] = useState<string | null>(null);
	const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
	const [selectedVariation, setSelectedVariation] =
		useState<JobVariation | null>(null);
	const [rejectNotes, setRejectNotes] = useState("");
	const [historyDialogOpen, setHistoryDialogOpen] = useState(false);
	const [historyVariationId, setHistoryVariationId] = useState<string | null>(
		null,
	);

	const handleApprove = async (variation: JobVariation) => {
		setProcessing(variation.id);
		try {
			const { error } = await supabase
				.from("job_variations")
				.update({
					status: "approved",
					reviewed_by: currentUserId,
					reviewed_at: new Date().toISOString(),
				})
				.eq("id", variation.id);

			if (error) throw error;

			const createNewMilestone =
				variation.create_new_milestone === true &&
				variation.amount_change !== 0;

			if (createNewMilestone && variation.amount_change > 0) {
				// Create new milestone with variation amount; then link variation to it
				const { data: maxOrder } = await supabase
					.from("job_milestones")
					.select("order_index")
					.eq("job_id", variation.job_id)
					.order("order_index", { ascending: false })
					.limit(1)
					.maybeSingle();

				const nextOrderIndex = (maxOrder?.order_index ?? -1) + 1;
				const newMilestoneTitle =
					variation.new_milestone_title?.trim() ||
					`Variation: ${variation.title}`;
				const newAmount = Math.abs(variation.amount_change);

				const { data: newMilestone, error: insertErr } = await supabase
					.from("job_milestones")
					.insert({
						job_id: variation.job_id,
						title: newMilestoneTitle,
						description: variation.description || null,
						amount: newAmount,
						order_index: nextOrderIndex,
						status: "pending",
					})
					.select("id")
					.single();

				if (insertErr || !newMilestone) throw insertErr || new Error("Failed to create milestone");

				await supabase
					.from("job_variations")
					.update({ milestone_id: newMilestone.id })
					.eq("id", variation.id);

				const { data: currentJob } = await supabase
					.from("jobs")
					.select("variation_total")
					.eq("id", variation.job_id)
					.single();
				const newTotal =
					(currentJob?.variation_total || 0) + variation.amount_change;
				await supabase
					.from("jobs")
					.update({ variation_total: newTotal })
					.eq("id", variation.job_id);
			} else if (variation.milestone_id && variation.amount_change !== 0) {
				// Merge into existing milestone
				const { data: currentMilestone } = await supabase
					.from("job_milestones")
					.select("amount")
					.eq("id", variation.milestone_id)
					.single();

				if (currentMilestone) {
					const newAmount = currentMilestone.amount + variation.amount_change;
					await supabase
						.from("job_milestones")
						.update({ amount: newAmount })
						.eq("id", variation.milestone_id);
				}

				const { data: currentJob } = await supabase
					.from("jobs")
					.select("variation_total")
					.eq("id", variation.job_id)
					.single();
				const newTotal =
					(currentJob?.variation_total || 0) + variation.amount_change;
				await supabase
					.from("jobs")
					.update({ variation_total: newTotal })
					.eq("id", variation.job_id);
			} else if (variation.amount_change !== 0) {
				// No milestone link; update job total only
				const { data: currentJob } = await supabase
					.from("jobs")
					.select("variation_total")
					.eq("id", variation.job_id)
					.single();
				const newTotal =
					(currentJob?.variation_total || 0) + variation.amount_change;
				await supabase
					.from("jobs")
					.update({ variation_total: newTotal })
					.eq("id", variation.job_id);
			}

			const hadMilestoneUpdate =
				createNewMilestone || (variation.milestone_id != null);

			// Notify the requester
			const requesterUserId = await getUserIdFromProfileId(
				variation.requested_by,
			);
			if (requesterUserId) {
				await createNotification({
					userId: requesterUserId,
					type: "variation_approved",
					title: "Variation Approved ✅",
					message: `Your variation "${variation.title}" for "${jobTitle}" has been approved.${hadMilestoneUpdate ? " The milestone has been updated." : ""}`,
					link: isBuilder
						? `/builder/jobs/${variation.job_id}`
						: `/subcontractor/projects/${variation.job_id}`,
					jobId: variation.job_id,
					callerProfileId: currentUserId,
				});
			}

			toast({
				title: "Variation Approved",
				description: hadMilestoneUpdate
					? "The variation has been approved and the milestone has been updated."
					: "The variation has been approved and will be reflected in the job.",
			});

			// Generate addendum PDF and log in Contracts tab (non-blocking)
			try {
				const { error: addendumError } = await supabase.functions.invoke(
					"generate-variation-pdf",
					{
						body: {
							variation_id: variation.id,
							job_id: variation.job_id,
						},
					},
				);
				if (addendumError) throw addendumError;
			} catch (_) {
				toast({
					title: "Addendum document",
					description:
						"Addendum could not be generated. You can try again from the job's Contracts tab.",
					variant: "destructive",
				});
			}

			onRefresh();
		} catch (error: any) {
			logger.error("Error approving variation:", error);
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setProcessing(null);
		}
	};

	const handleReject = async () => {
		if (!selectedVariation) return;

		setProcessing(selectedVariation.id);
		try {
			const { error } = await supabase
				.from("job_variations")
				.update({
					status: "rejected",
					reviewed_by: currentUserId,
					reviewed_at: new Date().toISOString(),
					review_notes: rejectNotes || null,
				})
				.eq("id", selectedVariation.id);

			if (error) throw error;

			// Notify the requester
			const requesterUserId = await getUserIdFromProfileId(
				selectedVariation.requested_by,
			);
			if (requesterUserId) {
				await createNotification({
					userId: requesterUserId,
					type: "variation_rejected",
					title: "Variation Rejected",
					message: `Your variation "${selectedVariation.title}" for "${jobTitle}" was not approved.${rejectNotes ? ` Reason: ${rejectNotes}` : ""}`,
					link: isBuilder
						? `/builder/jobs/${selectedVariation.job_id}`
						: `/subcontractor/projects/${selectedVariation.job_id}`,
					jobId: selectedVariation.job_id,
					callerProfileId: currentUserId,
				});
			}

			toast({ title: "Variation Rejected" });
			setRejectDialogOpen(false);
			setSelectedVariation(null);
			setRejectNotes("");
			onRefresh();
		} catch (error: any) {
			logger.error("Error rejecting variation:", error);
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setProcessing(null);
		}
	};

	const handleWithdraw = async (variation: JobVariation) => {
		setProcessing(variation.id);
		try {
			const { error } = await supabase
				.from("job_variations")
				.update({ status: "withdrawn" })
				.eq("id", variation.id);

			if (error) throw error;

			toast({ title: "Variation Withdrawn" });
			onRefresh();
		} catch (error: any) {
			logger.error("Error withdrawing variation:", error);
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setProcessing(null);
		}
	};

	const openRejectDialog = (variation: JobVariation) => {
		setSelectedVariation(variation);
		setRejectDialogOpen(true);
	};

	const openHistoryDialog = (variationId: string) => {
		setHistoryVariationId(variationId);
		setHistoryDialogOpen(true);
	};

	if (variations.length === 0) {
		return (
			<Card>
				<CardContent className="pt-6">
					<p className="py-4 text-center text-muted-foreground">
						No variations have been requested for this job.
					</p>
				</CardContent>
			</Card>
		);
	}

	const pendingVariations = variations.filter((v) => v.status === "pending");
	const processedVariations = variations.filter((v) => v.status !== "pending");

	return (
		<>
			<div className="space-y-4">
				{pendingVariations.length > 0 && (
					<div className="space-y-3">
						<h4 className="font-medium text-muted-foreground text-sm">
							Pending Approval
						</h4>
						{pendingVariations.map((variation) => {
							const canApprove = variation.requested_by !== currentUserId;
							const canWithdraw = variation.requested_by === currentUserId;
							const statusConfig = STATUS_BADGES[variation.status];

							return (
								<Card
									key={variation.id}
									className="border-l-4 border-l-yellow-500"
								>
									<CardContent className="pt-4">
										<div className="flex items-start justify-between gap-4">
											<div className="flex-1 space-y-2">
												<div className="flex flex-wrap items-center gap-2">
													<h5 className="font-semibold">{variation.title}</h5>
													<Badge variant="outline">
														{VARIATION_TYPE_LABELS[variation.variation_type]}
													</Badge>
													{variation.create_new_milestone && (
														<Badge variant="secondary">
															New milestone
														</Badge>
													)}
													<Badge variant={statusConfig.variant}>
														{statusConfig.label}
													</Badge>
												</div>

												<p className="text-muted-foreground text-sm">
													{variation.description}
												</p>

												<div className="flex items-center gap-4 text-sm">
													{variation.amount_change !== 0 && (
														<span
															className={`flex items-center gap-1 ${variation.amount_change > 0 ? "text-green-600" : "text-red-600"}`}
														>
															{variation.amount_change > 0 ? (
																<ArrowUp className="h-4 w-4" />
															) : (
																<ArrowDown className="h-4 w-4" />
															)}
															<DollarSign className="h-3 w-3" />
															{Math.abs(
																variation.amount_change,
															).toLocaleString()}
														</span>
													)}
													{variation.days_change !== 0 && (
														<span
															className={`flex items-center gap-1 ${variation.days_change > 0 ? "text-orange-600" : "text-blue-600"}`}
														>
															<Calendar className="h-4 w-4" />
															{variation.days_change > 0 ? "+" : ""}
															{variation.days_change} days
														</span>
													)}
													<span className="flex items-center gap-1 text-muted-foreground">
														<Clock className="h-4 w-4" />
														{format(
															new Date(variation.created_at),
															"MMM d, yyyy",
														)}
													</span>
												</div>

												{variation.milestone && (
													<p className="text-blue-600 text-xs dark:text-blue-400">
														Applies to: {variation.milestone.title} (currently $
														{variation.milestone.amount.toLocaleString()})
													</p>
												)}
												{variation.create_new_milestone &&
													variation.amount_change > 0 &&
													!variation.milestone && (
													<p className="text-muted-foreground text-xs">
														Will create a new milestone when approved
														{variation.new_milestone_title?.trim()
															? `: "${variation.new_milestone_title.trim()}"`
															: ""}
													</p>
												)}

												{variation.requester && (
													<p className="text-muted-foreground text-xs">
														Requested by:{" "}
														{variation.requester.company_name ||
															variation.requester.full_name}
													</p>
												)}
											</div>

											<div className="flex items-center gap-2">
												<Button
													variant="ghost"
													size="sm"
													onClick={() => openHistoryDialog(variation.id)}
												>
													<History className="h-4 w-4" />
												</Button>

												{canApprove && (
													<>
														<Button
															size="sm"
															onClick={() => handleApprove(variation)}
															disabled={processing === variation.id}
														>
															<Check className="mr-1 h-4 w-4" />
															Approve
														</Button>
														<Button
															size="sm"
															variant="outline"
															onClick={() => openRejectDialog(variation)}
															disabled={processing === variation.id}
														>
															<X className="mr-1 h-4 w-4" />
															Reject
														</Button>
													</>
												)}

												{canWithdraw && (
													<Button
														size="sm"
														variant="outline"
														onClick={() => handleWithdraw(variation)}
														disabled={processing === variation.id}
													>
														Withdraw
													</Button>
												)}
											</div>
										</div>
									</CardContent>
								</Card>
							);
						})}
					</div>
				)}

				{processedVariations.length > 0 && (
					<div className="space-y-3">
						<h4 className="font-medium text-muted-foreground text-sm">
							Variation History
						</h4>
						{processedVariations.map((variation) => {
							const statusConfig = STATUS_BADGES[variation.status];

							return (
								<Card
									key={variation.id}
									className={`border-l-4 ${
										variation.status === "approved"
											? "border-l-green-500"
											: variation.status === "rejected"
												? "border-l-red-500"
												: "border-l-gray-400"
									}`}
								>
									<CardContent className="pt-4">
										<div className="flex items-start justify-between gap-4">
											<div className="flex-1 space-y-2">
												<div className="flex flex-wrap items-center gap-2">
													<h5 className="font-semibold">{variation.title}</h5>
													<Badge variant="outline">
														{VARIATION_TYPE_LABELS[variation.variation_type]}
													</Badge>
													<Badge variant={statusConfig.variant}>
														{statusConfig.label}
													</Badge>
												</div>

												<p className="text-muted-foreground text-sm">
													{variation.description}
												</p>

												<div className="flex items-center gap-4 text-sm">
													{variation.amount_change !== 0 && (
														<span
															className={`flex items-center gap-1 ${variation.amount_change > 0 ? "text-green-600" : "text-red-600"}`}
														>
															{variation.amount_change > 0 ? (
																<ArrowUp className="h-4 w-4" />
															) : (
																<ArrowDown className="h-4 w-4" />
															)}
															<DollarSign className="h-3 w-3" />
															{Math.abs(
																variation.amount_change,
															).toLocaleString()}
														</span>
													)}
													{variation.days_change !== 0 && (
														<span
															className={`flex items-center gap-1 ${variation.days_change > 0 ? "text-orange-600" : "text-blue-600"}`}
														>
															<Calendar className="h-4 w-4" />
															{variation.days_change > 0 ? "+" : ""}
															{variation.days_change} days
														</span>
													)}
												</div>

												{variation.milestone && (
													<p className="text-blue-600 text-xs dark:text-blue-400">
														Applied to: {variation.milestone.title}
													</p>
												)}

												{variation.review_notes && (
													<p className="rounded bg-muted p-2 text-sm">
														<span className="font-medium">Notes: </span>
														{variation.review_notes}
													</p>
												)}

												<p className="text-muted-foreground text-xs">
													{variation.reviewed_at &&
														`${variation.status === "approved" ? "Approved" : "Rejected"} on ${format(new Date(variation.reviewed_at), "MMM d, yyyy")}`}
												</p>
											</div>

											<Button
												variant="ghost"
												size="sm"
												onClick={() => openHistoryDialog(variation.id)}
											>
												<History className="h-4 w-4" />
											</Button>
										</div>
									</CardContent>
								</Card>
							);
						})}
					</div>
				)}
			</div>

			{/* Reject Dialog */}
			<Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Reject Variation</DialogTitle>
						<DialogDescription>
							Please provide a reason for rejecting this variation request.
						</DialogDescription>
					</DialogHeader>
					<Textarea
						value={rejectNotes}
						onChange={(e) => setRejectNotes(e.target.value)}
						placeholder="Reason for rejection (optional)..."
						rows={3}
					/>
					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setRejectDialogOpen(false)}
						>
							Cancel
						</Button>
						<Button
							variant="destructive"
							onClick={handleReject}
							disabled={processing !== null}
						>
							Reject Variation
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* History Dialog */}
			{historyVariationId && (
				<VariationHistoryDialog
					open={historyDialogOpen}
					onOpenChange={setHistoryDialogOpen}
					variationId={historyVariationId}
				/>
			)}
		</>
	);
}
