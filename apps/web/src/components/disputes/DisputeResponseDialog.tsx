"use client";

import {
	CheckCircle,
	DollarSign,
	ExternalLink,
	FileText,
	Image,
	Scale,
	XCircle,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import EvidenceUploader from "./EvidenceUploader";
import type { DisputeDetails } from "./types";

// Helper to log admin-visible activity
async function logAdminActivity(params: {
	eventType: string;
	title: string;
	description?: string;
	jobId?: string;
	issueId?: string;
	profileId?: string;
	metadata?: Record<string, any>;
}) {
	try {
		await supabase.from("admin_activity_logs").insert({
			event_type: params.eventType,
			title: params.title,
			description: params.description || null,
			job_id: params.jobId || null,
			issue_id: params.issueId || null,
			profile_id: params.profileId || null,
			metadata: params.metadata || {},
		});
	} catch (error) {
		console.error("Failed to log admin activity:", error);
	}
}

interface DisputeResponseDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	dispute: DisputeDetails;
	onSuccess?: () => void;
}

export default function DisputeResponseDialog({
	open,
	onOpenChange,
	dispute,
	onSuccess,
}: DisputeResponseDialogProps) {
	const { profile } = useAuth();
	const [responseType, setResponseType] = useState<
		"accepted" | "declined" | "counter" | ""
	>("");
	const [notes, setNotes] = useState("");
	const [evidenceUrls, setEvidenceUrls] = useState<string[]>([]);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [counterAmount, setCounterAmount] = useState<string>("");
	const [counterReason, setCounterReason] = useState("");

	const hasProposedAmount =
		dispute.proposed_amount !== null && dispute.proposed_amount !== undefined;

	const handleSubmit = async () => {
		if (!responseType) {
			toast.error("Please select a response");
			return;
		}

		if (responseType === "declined" && !notes.trim()) {
			toast.error("Please explain your position when declining");
			return;
		}

		if (responseType === "counter" && !counterAmount) {
			toast.error("Please enter your counter-proposal amount");
			return;
		}

		setIsSubmitting(true);
		try {
			const updateData: Record<string, any> = {
				responded_at: new Date().toISOString(),
				response_notes: notes.trim() || null,
				response_evidence_urls: evidenceUrls.length > 0 ? evidenceUrls : null,
			};

			if (responseType === "accepted") {
				// Accept the dispute or proposed amount
				updateData.response_type = "accepted";

				if (hasProposedAmount) {
					// Accept the proposed amount
					updateData.subcontractor_accepted_proposal = true;
					updateData.subcontractor_accepted_at = new Date().toISOString();
					updateData.status = "resolved";
					updateData.resolved_at = new Date().toISOString();
					updateData.resolution = `Agreed on adjusted amount: $${dispute.proposed_amount?.toLocaleString()}`;

					// Update milestone with new amount if applicable
					if (dispute.milestone_id && dispute.proposed_amount) {
						await supabase
							.from("job_milestones")
							.update({
								amount: dispute.proposed_amount,
								status: "pending", // Reset to pending for re-completion
							})
							.eq("id", dispute.milestone_id);
					}
				} else {
					// Log no-show acceptance for admin visibility
					if (dispute.issue_type === "no_show") {
						await logAdminActivity({
							eventType: "no_show_accepted",
							title: "No-Show Accepted by Subcontractor",
							description: `Subcontractor "${profile?.full_name || profile?.company_name || "Unknown"}" accepted the no-show report for "${dispute.title}".`,
							jobId: dispute.job_id,
							issueId: dispute.id,
							profileId: profile?.id,
							metadata: {
								disputeTitle: dispute.title,
								subcontractorName: profile?.full_name || profile?.company_name,
								responseNotes: notes.trim() || null,
							},
						});
					}

					updateData.status = "resolved";
					updateData.resolved_at = new Date().toISOString();
					updateData.resolution = "Accepted by reported party";

					if (dispute.milestone_id) {
						await supabase
							.from("job_milestones")
							.update({
								status: "paid",
								paid_at: new Date().toISOString(),
								approved_at: new Date().toISOString(),
							})
							.eq("id", dispute.milestone_id);
					}
				}
			} else if (responseType === "counter") {
				// Counter-propose with a different amount
				updateData.response_type = "declined";
				updateData.subcontractor_accepted_proposal = false;
				updateData.subcontractor_accepted_at = new Date().toISOString();
				updateData.proposed_amount = Number.parseFloat(counterAmount);
				updateData.proposed_amount_reason = counterReason || notes || null;
				updateData.proposed_at = new Date().toISOString();
				// Sub proposing, so they accept their own proposal
				updateData.subcontractor_accepted_proposal = true;
				// Reset builder acceptance for the new amount
				updateData.builder_accepted_proposal = null;
				updateData.builder_accepted_at = null;
				updateData.status = "awaiting_counter_response";
			} else {
				// Declined - move to mediation
				updateData.response_type = "declined";
				updateData.status = "in_mediation";
				updateData.mediation_started_at = new Date().toISOString();

				if (hasProposedAmount) {
					updateData.subcontractor_accepted_proposal = false;
					updateData.subcontractor_accepted_at = new Date().toISOString();
				}
			}

			const { error } = await supabase
				.from("job_issues")
				.update(updateData)
				.eq("id", dispute.id);

			if (error) throw error;

			const successMessage =
				responseType === "accepted"
					? hasProposedAmount
						? "Proposed amount accepted"
						: "Dispute accepted and resolved"
					: responseType === "counter"
						? "Counter-proposal submitted"
						: "Response submitted - moving to mediation";

			toast.success(successMessage, {
				description:
					responseType === "accepted"
						? "The dispute has been resolved and any applicable adjustments will be made."
						: responseType === "counter"
							? "The builder will be notified of your counter-proposal."
							: "A dispute specialist will review this case within 2 business days.",
			});

			onOpenChange(false);
			setResponseType("");
			setNotes("");
			setEvidenceUrls([]);
			setCounterAmount("");
			setCounterReason("");
			onSuccess?.();
		} catch (error) {
			console.error("Error responding to dispute:", error);
			toast.error("Failed to submit response. Please try again.");
		} finally {
			setIsSubmitting(false);
		}
	};

	const getFileIcon = (url: string) => {
		const ext = url.split(".").pop()?.toLowerCase();
		if (["jpg", "jpeg", "png", "gif", "webp"].includes(ext || "")) {
			return <Image className="h-3 w-3" />;
		}
		return <FileText className="h-3 w-3" />;
	};

	// Get reporter's evidence if any
	const reporterEvidence = (dispute as any).evidence_urls || [];

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[550px]">
				<DialogHeader>
					<DialogTitle>Respond to Dispute</DialogTitle>
					<DialogDescription>
						Review the dispute details and provide your response with supporting
						evidence.
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-4 py-4">
					{/* Dispute Summary */}
					<div className="rounded-lg bg-muted/50 p-3">
						<p className="font-medium text-sm">{dispute.title}</p>
						<p className="mt-1 whitespace-pre-wrap text-muted-foreground text-xs">
							{dispute.description}
						</p>
					</div>

					{/* Reporter's Evidence */}
					{reporterEvidence.length > 0 && (
						<div className="space-y-2">
							<Label className="text-muted-foreground text-xs">
								Reporter's Evidence
							</Label>
							<div className="space-y-1">
								{reporterEvidence.map((url: string, idx: number) => (
									<a
										key={idx}
										href={url}
										target="_blank"
										rel="noopener noreferrer"
										className="flex items-center gap-2 rounded border border-red-200 bg-red-50 p-2 text-sm transition-colors hover:bg-red-100 dark:border-red-800 dark:bg-red-950 dark:hover:bg-red-900"
									>
										{getFileIcon(url)}
										<span className="flex-1 truncate text-red-700 dark:text-red-300">
											Document {idx + 1}
										</span>
										<ExternalLink className="h-3 w-3 text-red-600" />
									</a>
								))}
							</div>
						</div>
					)}

					{/* Proposed Amount Display */}
					{hasProposedAmount && (
						<div className="rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950">
							<div className="mb-2 flex items-center gap-2">
								<DollarSign className="h-4 w-4 text-amber-600" />
								<span className="font-medium text-amber-800 dark:text-amber-200">
									Proposed Adjusted Amount
								</span>
							</div>
							<p className="mb-1 font-bold text-2xl text-amber-900 dark:text-amber-100">
								${dispute.proposed_amount?.toLocaleString()}
							</p>
							{dispute.proposed_amount_reason && (
								<p className="text-amber-700 text-sm dark:text-amber-300">
									{dispute.proposed_amount_reason}
								</p>
							)}
						</div>
					)}

					{/* Response Options */}
					<div className="space-y-3">
						<Label>Your Response *</Label>
						<RadioGroup
							value={responseType}
							onValueChange={(v) =>
								setResponseType(v as "accepted" | "declined" | "counter")
							}
						>
							<div className="flex cursor-pointer items-start space-x-3 rounded-lg border p-3 hover:bg-muted/50">
								<RadioGroupItem
									value="accepted"
									id="accepted"
									className="mt-1"
								/>
								<div className="flex-1">
									<label
										htmlFor="accepted"
										className="flex cursor-pointer items-center gap-2 font-medium"
									>
										<CheckCircle className="h-4 w-4 text-green-600" />
										{hasProposedAmount
											? "Accept Proposed Amount"
											: "Accept Dispute"}
									</label>
									<p className="mt-1 text-muted-foreground text-xs">
										{hasProposedAmount
											? `Agree to the adjusted amount of $${dispute.proposed_amount?.toLocaleString()}. The milestone will be updated.`
											: "Agree with the dispute. Any applicable refunds or adjustments will be processed."}
									</p>
								</div>
							</div>

							{hasProposedAmount && (
								<div className="flex cursor-pointer items-start space-x-3 rounded-lg border p-3 hover:bg-muted/50">
									<RadioGroupItem
										value="counter"
										id="counter"
										className="mt-1"
									/>
									<div className="flex-1">
										<label
											htmlFor="counter"
											className="flex cursor-pointer items-center gap-2 font-medium"
										>
											<DollarSign className="h-4 w-4 text-amber-600" />
											Counter-Propose Different Amount
										</label>
										<p className="mt-1 text-muted-foreground text-xs">
											Propose a different amount. The builder will need to
											accept or it will proceed to mediation.
										</p>
									</div>
								</div>
							)}

							<div className="flex cursor-pointer items-start space-x-3 rounded-lg border p-3 hover:bg-muted/50">
								<RadioGroupItem
									value="declined"
									id="declined"
									className="mt-1"
								/>
								<div className="flex-1">
									<label
										htmlFor="declined"
										className="flex cursor-pointer items-center gap-2 font-medium"
									>
										<XCircle className="h-4 w-4 text-red-600" />
										Decline{" "}
										{hasProposedAmount ? "& Go to Mediation" : "Dispute"}
									</label>
									<p className="mt-1 text-muted-foreground text-xs">
										Disagree with the{" "}
										{hasProposedAmount ? "proposed amount" : "dispute"}. This
										will move the case to mediation for review.
									</p>
								</div>
							</div>
						</RadioGroup>
					</div>

					{/* Counter-Proposal Fields */}
					{responseType === "counter" && (
						<div className="space-y-3 rounded-lg border bg-secondary/20 p-4">
							<div className="space-y-2">
								<Label htmlFor="counterAmount">Your Proposed Amount *</Label>
								<div className="relative">
									<span className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">
										$
									</span>
									<Input
										id="counterAmount"
										type="number"
										min={0}
										step={0.01}
										value={counterAmount}
										onChange={(e) => setCounterAmount(e.target.value)}
										placeholder="0.00"
										className="pl-7"
										disabled={isSubmitting}
									/>
								</div>
							</div>
							<div className="space-y-2">
								<Label htmlFor="counterReason">Reason for your amount</Label>
								<Textarea
									id="counterReason"
									value={counterReason}
									onChange={(e) => setCounterReason(e.target.value)}
									placeholder="Explain why you're proposing this amount..."
									rows={2}
									disabled={isSubmitting}
								/>
							</div>
						</div>
					)}

					{/* Notes */}
					<div className="space-y-2">
						<Label htmlFor="notes">
							{responseType === "declined"
								? "Explain your position *"
								: "Additional notes (optional)"}
						</Label>
						<Textarea
							id="notes"
							value={notes}
							onChange={(e) => setNotes(e.target.value)}
							placeholder={
								responseType === "declined"
									? "Explain why you disagree with the dispute. Include any relevant details or evidence..."
									: "Add any additional context or comments..."
							}
							rows={3}
						/>
					</div>

					{/* Evidence Upload for Response */}
					{profile?.id && (
						<EvidenceUploader
							userId={profile.id}
							uploadedUrls={evidenceUrls}
							onUrlsChange={setEvidenceUrls}
							disabled={isSubmitting}
							maxFiles={5}
						/>
					)}

					{/* Info boxes based on selection */}
					{responseType === "accepted" && (
						<div className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-3 dark:border-green-800 dark:bg-green-950">
							<CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />
							<div className="text-sm">
								<p className="font-medium text-green-800 dark:text-green-200">
									Resolution
								</p>
								<p className="mt-0.5 text-green-700 text-xs dark:text-green-300">
									The dispute will be marked as resolved. Any pending payments
									will be adjusted based on the dispute outcome.
								</p>
							</div>
						</div>
					)}

					{responseType === "declined" && (
						<div className="flex items-start gap-3 rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-950">
							<Scale className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
							<div className="text-sm">
								<p className="font-medium text-blue-800 dark:text-blue-200">
									Mediation Process
								</p>
								<p className="mt-0.5 text-blue-700 text-xs dark:text-blue-300">
									A dispute specialist will review both sides and all evidence
									within 2 business days and provide a non-binding
									recommendation.
								</p>
							</div>
						</div>
					)}
				</div>

				<DialogFooter>
					<Button
						variant="outline"
						onClick={() => onOpenChange(false)}
						disabled={isSubmitting}
					>
						Cancel
					</Button>
					<Button
						onClick={handleSubmit}
						disabled={
							isSubmitting ||
							!responseType ||
							(responseType === "declined" && !notes.trim()) ||
							(responseType === "counter" && !counterAmount)
						}
					>
						{isSubmitting ? "Submitting..." : "Submit Response"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
