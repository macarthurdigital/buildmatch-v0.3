"use client";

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
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import type { JobVariation } from "./types";

export type { JobVariation } from "./types";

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
	pending: { variant: "secondary", label: "Pending Acceptance" },
	approved: { variant: "default", label: "Addendum Executed" },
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
	const [approveDialogOpen, setApproveDialogOpen] = useState(false);
	const [approveVariation, setApproveVariation] = useState<JobVariation | null>(
		null,
	);
	const [approveChecked, setApproveChecked] = useState(false);
	const [previewingAddendum, setPreviewingAddendum] = useState(false);

	const handleApprove = async (variation: JobVariation) => {
		setProcessing(variation.id);
		try {
			// Capture acceptor IP address
			let acceptorIp = "";
			try {
				const ipRes = await fetch("https://api.ipify.org?format=json");
				const ipData = await ipRes.json();
				acceptorIp = ipData.ip || "";
			} catch {
				/* IP capture is best-effort */
			}

			const { error } = await supabase
				.from("job_variations")
				.update({
					status: "approved",
					reviewed_by: currentUserId,
					reviewed_at: new Date().toISOString(),
					acceptor_ip_address: acceptorIp || null,
				} as any)
				.eq("id", variation.id);

			if (error) throw error;

			// Update linked milestone amount if a milestone is linked
			if (variation.milestone_id && variation.amount_change !== 0) {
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
			}

			// Update job variation_total if there's an amount change
			// Also revert a completed job back to in_progress when adding new scope
			let jobWasReopened = false;
			if (variation.amount_change !== 0) {
				const { data: currentJob } = await supabase
					.from("jobs")
					.select("variation_total, status")
					.eq("id", variation.job_id)
					.single();

				const newTotal =
					(currentJob?.variation_total || 0) + variation.amount_change;

				const jobUpdate: Record<string, unknown> = {
					variation_total: newTotal,
				};

				// If the job was completed and we're adding scope, reopen it
				if (currentJob?.status === "completed" && variation.amount_change > 0) {
					jobUpdate.status = "in_progress";
					jobWasReopened = true;
				}

				await supabase
					.from("jobs")
					.update(jobUpdate)
					.eq("id", variation.job_id);
			}

			// Notify the requester
			const requesterUserId = await getUserIdFromProfileId(
				variation.requested_by,
			);
			if (requesterUserId) {
				const reopenedNote = jobWasReopened
					? " The job has been reopened and is now in progress."
					: "";
				const milestoneNote = variation.milestone_id
					? " The milestone has been updated."
					: "";
				await createNotification({
					userId: requesterUserId,
					type: "variation_approved",
					title: jobWasReopened
						? "Scope Extension Approved — Job Reopened 🔄"
						: "Contract Addendum Approved ✅",
					message: `Your variation "${variation.title}" for "${jobTitle}" has been approved and a Contract Addendum has been generated.${milestoneNote}${reopenedNote}`,
					link: isBuilder
						? `/builder/jobs/${variation.job_id}`
						: `/subcontractor/jobs/${variation.job_id}`,
					jobId: variation.job_id,
				});
			}

			toast({
				title: jobWasReopened
					? "Job Reopened — Addendum Created"
					: "Contract Addendum Created",
				description: jobWasReopened
					? "The additional scope has been approved. A Contract Addendum was generated and the job is now in progress again."
					: "The variation has been approved and a Contract Addendum PDF has been generated.",
			});

			// Generate Contract Addendum PDF in the background
			supabase.functions
				.invoke("generate-variation-pdf", {
					body: { variation_id: variation.id, job_id: variation.job_id },
				})
				.then(({ error: pdfError }) => {
					if (pdfError) {
						logger.error("Addendum PDF generation failed:", pdfError);
					} else {
						logger.info("Contract Addendum PDF generated successfully");
						onRefresh();
					}
				});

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
						: `/subcontractor/jobs/${selectedVariation.job_id}`,
					jobId: selectedVariation.job_id,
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
							Pending Acceptance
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
															onClick={() => {
																setApproveVariation(variation);
																setApproveChecked(false);
																setApproveDialogOpen(true);
															}}
															disabled={processing === variation.id}
														>
															<Check className="mr-1 h-4 w-4" />
															Accept & Execute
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
							Contract Addendum History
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

			{/* Approve Confirmation Dialog */}
			<AlertDialog
				open={approveDialogOpen}
				onOpenChange={(open) => {
					setApproveDialogOpen(open);
					if (!open) setApproveVariation(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>
							Accept & Execute Contract Addendum
						</AlertDialogTitle>
						<AlertDialogDescription asChild>
							<div className="space-y-3">
								{approveVariation && (
									<div className="space-y-1.5 rounded-md border p-3 text-sm">
										<p>
											<span className="font-medium">Variation:</span>{" "}
											{approveVariation.title}
										</p>
										<p>
											<span className="font-medium">Amount Change:</span>{" "}
											{approveVariation.amount_change > 0 ? "+" : ""}$
											{Math.abs(
												approveVariation.amount_change,
											).toLocaleString()}
										</p>
										{approveVariation.days_change !== 0 && (
											<p>
												<span className="font-medium">Timeline Change:</span>{" "}
												{approveVariation.days_change > 0 ? "+" : ""}
												{approveVariation.days_change} days
											</p>
										)}
									</div>
								)}
								<p className="text-muted-foreground text-sm">
									By accepting this variation, a legally binding Contract
									Addendum will be generated and executed. This action cannot be
									undone.
								</p>
								<Button
									type="button"
									variant="outline"
									size="sm"
									className="w-full"
									disabled={previewingAddendum || !approveVariation}
									onClick={async () => {
										if (!approveVariation) return;
										setPreviewingAddendum(true);
										try {
											// Generate a preview by temporarily calling the PDF generator
											// We'll open the variation details for review
											toast({
												title: "Tip",
												description:
													"Review the variation details above before accepting.",
											});
										} finally {
											setPreviewingAddendum(false);
										}
									}}
								>
									<FileText className="mr-2 h-4 w-4" />
									Review Variation Details
								</Button>
								<div className="flex items-start gap-2 pt-2">
									<Checkbox
										id="approve-confirm"
										checked={approveChecked}
										onCheckedChange={(checked) =>
											setApproveChecked(checked === true)
										}
									/>
									<label
										htmlFor="approve-confirm"
										className="cursor-pointer text-muted-foreground text-xs leading-tight"
									>
										I confirm that I have reviewed this variation and agree to
										execute this Contract Addendum. This engagement will be
										contracted and paid exclusively through BuildMatch in
										accordance with the{" "}
										<a
											href="/terms"
											target="_blank"
											rel="noopener noreferrer"
											className="text-primary underline hover:text-primary/80"
										>
											Master Terms of Service
										</a>
										.
									</label>
								</div>
							</div>
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>Cancel</AlertDialogCancel>
						<AlertDialogAction
							disabled={!approveChecked || processing !== null}
							onClick={() => {
								if (approveVariation) {
									handleApprove(approveVariation);
									setApproveDialogOpen(false);
									setApproveVariation(null);
								}
							}}
						>
							<Check className="mr-1 h-4 w-4" />
							Yes, Accept & Execute
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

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
