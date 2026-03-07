import {
	addHours,
	differenceInHours,
	format,
	formatDistanceToNow,
	isPast,
} from "date-fns";
import {
	AlertCircle,
	Camera,
	CheckCircle,
	Clock,
	DollarSign,
	Hammer,
	Info,
	Loader2,
	Timer,
	X,
	XCircle,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { getSignedUrls } from "@/hooks/useSignedUrl";
import { usePaymentIntent, type PaymentIntentData } from "@/hooks/usePaymentIntent";
import { canRefundPaymentIntent } from "@/lib/stripe/payment-intents";
import { PaymentStatusBadge } from "./PaymentStatusBadge";
import { CommissionBreakdown } from "./CommissionBreakdown";

export interface JobMilestone {
	id: string;
	job_id: string;
	title: string;
	description: string | null;
	amount: number;
	order_index: number;
	status: "pending" | "work_complete" | "approved" | "disputed" | "paid" | "refunded";
	requested_at: string | null;
	approved_at: string | null;
	paid_at: string | null;
	created_at: string;
	progress_photos?: string[];
	payment_intent?: PaymentIntentData | null;
}

interface MilestoneListProps {
	milestones: JobMilestone[];
	userType: "builder" | "subcontractor";
	onMarkComplete?: (milestone: JobMilestone) => void;
	onApprove?: (milestone: JobMilestone) => void;
	onApproveAndPay?: (milestone: JobMilestone) => void;
	onDispute?: (milestone: JobMilestone) => void;
	onPay?: (milestone: JobMilestone) => void;
	onRefund?: (milestone: JobMilestone, stripePaymentIntentId: string) => void;
	loading?: boolean;
	processingMilestoneId?: string | null;
	milestonePaymentError?: { id: string; message: string } | null;
	onDismissPaymentError?: () => void;
}

const statusConfig = {
	pending: {
		label: "Awaiting Work",
		icon: Clock,
		variant: "secondary" as const,
		color: "text-muted-foreground",
	},
	work_complete: {
		label: "Work Complete",
		icon: Hammer,
		variant: "default" as const,
		color: "text-orange-600",
	},
	approved: {
		label: "Approved",
		icon: CheckCircle,
		variant: "default" as const,
		color: "text-blue-600",
	},
	disputed: {
		label: "Disputed",
		icon: XCircle,
		variant: "destructive" as const,
		color: "text-red-600",
	},
	paid: {
		label: "Paid",
		icon: DollarSign,
		variant: "outline" as const,
		color: "text-green-600",
	},
	refunded: {
		label: "Refunded",
		icon: DollarSign,
		variant: "secondary" as const,
		color: "text-amber-600",
	},
};

/** Refund button for builder when milestone is paid and PI can be refunded (succeeded or partially_refunded) */
function MilestoneRefundButton({
	milestone,
	onRefund,
	disabled,
}: {
	milestone: JobMilestone;
	onRefund: (milestone: JobMilestone, stripePaymentIntentId: string) => void;
	disabled?: boolean;
}) {
	const { paymentIntent } = usePaymentIntent(milestone.id);
	if (
		!paymentIntent ||
		!canRefundPaymentIntent(paymentIntent.status) ||
		!paymentIntent.stripe_payment_intent_id
	)
		return null;
	return (
		<Button
			size="sm"
			variant="outline"
			className="mt-2"
			onClick={() => onRefund(milestone, paymentIntent.stripe_payment_intent_id)}
			disabled={disabled}
		>
			Refund
		</Button>
	);
}

// Component to display payment status for a milestone
function MilestonePaymentStatus({
	milestoneId,
	userType,
}: {
	milestoneId: string;
	userType: "builder" | "subcontractor";
}) {
	const { paymentIntent } = usePaymentIntent(milestoneId, {
		polling: true,
		pollInterval: 5000,
		stopOnTerminal: true,
	});

	if (!paymentIntent) return null;

	return (
		<div className="mt-2 space-y-1">
			<PaymentStatusBadge status={paymentIntent.status} />
			{paymentIntent.payment_method && (
				<p className="text-muted-foreground text-xs">
					Payment method:{" "}
					{paymentIntent.payment_method.type === "au_becs_debit"
						? "Bank account"
						: (paymentIntent.payment_method.brand || "Card")}
					{" "}
					•••• {paymentIntent.payment_method.last4}
				</p>
			)}
			{userType === "subcontractor" && paymentIntent.net_amount && (
				<p className="text-green-600 text-xs font-medium">
					Net amount: ${(paymentIntent.net_amount / 100).toLocaleString()}
				</p>
			)}
		</div>
	);
}

// Component to display commission breakdown for builders
// Commission and referral discount from payment intent metadata
function MilestoneCommissionDisplay({ milestoneId }: { milestoneId: string }) {
	const { paymentIntent } = usePaymentIntent(milestoneId);

	if (!paymentIntent || !paymentIntent.application_fee_amount) return null;

	// Commission rate and reason come from payment intent metadata (set during creation)
	const commissionRate =
		(paymentIntent.metadata?.commission_rate as number) ||
		paymentIntent.application_fee_amount / paymentIntent.amount;

	return (
		<div className="mt-2">
			<CommissionBreakdown
				totalAmount={paymentIntent.amount}
				commissionRate={commissionRate}
				commissionReason={
					paymentIntent.metadata?.commission_reason as
						| "large_job"
						| "repeat_3_plus"
						| "standard"
				}
				discountApplied={
					paymentIntent.metadata?.discount_applied as boolean
				}
				applicationFee={paymentIntent.application_fee_amount}
			/>
		</div>
	);
}

export default function MilestoneList({
	milestones,
	userType,
	onMarkComplete,
	onApprove,
	onApproveAndPay,
	onDispute,
	onPay,
	onRefund,
	loading = false,
	processingMilestoneId,
	milestonePaymentError,
	onDismissPaymentError,
}: MilestoneListProps) {
	const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
	const [signedPhotos, setSignedPhotos] = useState<Record<string, string[]>>(
		{},
	);
	const [pendingApproveAndPayMilestone, setPendingApproveAndPayMilestone] =
		useState<JobMilestone | null>(null);

	const totalAmount = milestones.reduce((sum, m) => sum + m.amount, 0);
	const paidAmount = milestones
		.filter((m) => m.status === "paid")
		.reduce((sum, m) => sum + m.amount, 0);
	const pendingApprovalAmount = milestones
		.filter((m) => m.status === "work_complete" || m.status === "approved")
		.reduce((sum, m) => sum + m.amount, 0);

	// Load signed URLs for progress photos
	const loadSignedPhotos = async (milestoneId: string, photos: string[]) => {
		if (signedPhotos[milestoneId]) return; // Already loaded
		try {
			const signed = await getSignedUrls(photos);
			setSignedPhotos((prev) => ({ ...prev, [milestoneId]: signed }));
		} catch (error) {
			console.error("Error loading signed photo URLs:", error);
		}
	};

	// Load photos for milestones that have them (avoid setState during render)
	useEffect(() => {
		const targets = milestones.filter(
			(m) => (m.progress_photos?.length ?? 0) > 0 && !signedPhotos[m.id],
		);
		if (targets.length === 0) return;

		// Fire-and-forget; each call guards against duplicates.
		targets.forEach((m) => {
			loadSignedPhotos(m.id, m.progress_photos || []);
		});
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [milestones, signedPhotos]);

	const prevLoadingRef = useRef(loading);
	// Close approve-and-pay dialog only when the combined action finishes (loading was true, now false)
	useEffect(() => {
		const wasLoading = prevLoadingRef.current;
		prevLoadingRef.current = loading;
		if (wasLoading && !loading && pendingApproveAndPayMilestone) {
			setPendingApproveAndPayMilestone(null);
		}
	}, [loading, pendingApproveAndPayMilestone]);

	const getTimeRemaining = (requestedAt: string) => {
		const deadline = addHours(new Date(requestedAt), 72);
		if (isPast(deadline)) return null;
		return formatDistanceToNow(deadline, { addSuffix: false });
	};

	const getHoursRemaining = (requestedAt: string) => {
		const deadline = addHours(new Date(requestedAt), 72);
		return Math.max(0, differenceInHours(deadline, new Date()));
	};

	const hasUrgentMilestones = milestones.some((m) => {
		if (m.status !== "work_complete" || !m.requested_at) return false;
		const hoursLeft = getHoursRemaining(m.requested_at);
		return hoursLeft <= 24;
	});

	return (
		<div className="min-w-0 overflow-x-hidden space-y-4">
			{/* 7-day payment protection explanation */}
			<Alert className="bg-muted/50">
				<Info className="h-4 w-4" />
				<AlertDescription className="text-sm">
					<strong>7-Day Payment Protection:</strong> Builders have 7 days to
					review and approve/dispute completed work. If no action is taken,
					payment is automatically released to the subcontractor.
				</AlertDescription>
			</Alert>

			{/* Urgent warning for builder */}
			{userType === "builder" && hasUrgentMilestones && (
				<Alert variant="destructive">
					<AlertCircle className="h-4 w-4" />
					<AlertDescription>
						<strong>Action Required:</strong> You have milestones requiring
						review within 24 hours or payment will be auto-released.
					</AlertDescription>
				</Alert>
			)}

			<div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-center min-w-0">
				<div className="rounded-lg bg-secondary/50 p-3 min-w-0 overflow-hidden">
					<p className="text-muted-foreground text-xs truncate">Total</p>
					<p className="font-bold text-lg truncate">${totalAmount.toLocaleString()}</p>
				</div>
				<div className="rounded-lg bg-green-500/10 p-3 min-w-0 overflow-hidden">
					<p className="text-muted-foreground text-xs truncate">Paid</p>
					<p className="font-bold text-green-600 text-lg truncate">
						${paidAmount.toLocaleString()}
					</p>
				</div>
				<div className="rounded-lg bg-primary/10 p-3 min-w-0 overflow-hidden col-span-2 sm:col-span-1">
					<p className="text-muted-foreground text-xs truncate">Remaining</p>
					<p className="font-bold text-lg text-primary truncate">
						${(totalAmount - paidAmount).toLocaleString()}
					</p>
				</div>
			</div>

			<div className="space-y-3">
				{milestones
					.sort((a, b) => a.order_index - b.order_index)
					.map((milestone, index) => {
						const isProcessing =
							processingMilestoneId === milestone.id &&
							milestone.status !== "paid";
						const hasError = milestonePaymentError?.id === milestone.id;

						if (isProcessing) {
							return (
								<Card key={milestone.id} className="min-w-0 overflow-hidden">
									<CardContent className="flex items-center gap-3 p-4">
										<div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10">
											<Loader2 className="h-4 w-4 animate-spin text-primary" />
										</div>
										<div className="flex-1 min-w-0">
											<p className="font-medium">{milestone.title}</p>
											<p className="text-sm text-muted-foreground animate-pulse">
												Processing payment — please wait…
											</p>
										</div>
										<span className="font-semibold text-green-600 shrink-0">
											${milestone.amount.toLocaleString()}
										</span>
									</CardContent>
								</Card>
							);
						}

						if (hasError) {
							return (
								<Card key={milestone.id} className="min-w-0 overflow-hidden border-destructive/50 bg-destructive/5">
									<CardContent className="flex items-start gap-3 p-4">
										<div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-destructive/10">
											<XCircle className="h-4 w-4 text-destructive" />
										</div>
										<div className="flex-1 min-w-0">
											<p className="font-medium">{milestone.title}</p>
											<p className="text-sm text-destructive">
												Payment failed: {milestonePaymentError.message}
											</p>
										</div>
										<div className="flex flex-col items-end gap-2 shrink-0">
											<span className="font-semibold">
												${milestone.amount.toLocaleString()}
											</span>
											{onDismissPaymentError && (
												<Button
													size="sm"
													variant="outline"
													onClick={onDismissPaymentError}
												>
													Dismiss
												</Button>
											)}
										</div>
									</CardContent>
								</Card>
							);
						}

						const config = statusConfig[milestone.status];
						const StatusIcon = config.icon;

						// Subcontractor can mark work complete on pending milestones (must complete in order)
						const canMarkComplete =
							userType === "subcontractor" &&
							milestone.status === "pending" &&
							milestones
								.filter((m) => m.order_index < milestone.order_index)
								.every((m) => m.status === "paid" || m.status === "refunded");

						// Builder can approve/dispute work_complete milestones
						const canReview =
							userType === "builder" && milestone.status === "work_complete";

						// Builder can pay approved milestones
						const canPay =
							userType === "builder" && milestone.status === "approved";

						// Calculate review deadline for builder (UI shows 7 days)
						const timeRemaining =
							milestone.status === "work_complete" && milestone.requested_at
								? getTimeRemaining(milestone.requested_at)
								: null;
						const hoursLeft =
							milestone.status === "work_complete" && milestone.requested_at
								? getHoursRemaining(milestone.requested_at)
								: null;
						const isUrgent = hoursLeft !== null && hoursLeft <= 24;

						return (
							<Card
								key={milestone.id}
								className={`min-w-0 overflow-hidden ${milestone.status === "paid" ? "opacity-70" : ""} ${isUrgent ? "border-orange-500 bg-orange-500/5" : ""}`}
							>
								<CardContent className="p-4">
									<div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
										<div className="flex min-w-0 flex-1 items-start gap-3">
											<div
												className={`flex h-8 w-8 items-center justify-center rounded-full ${
													milestone.status === "paid"
														? "bg-green-500/20"
														: milestone.status === "work_complete"
															? "bg-orange-500/20"
															: milestone.status === "approved"
																? "bg-blue-500/20"
																: milestone.status === "disputed"
																	? "bg-red-500/20"
																	: "bg-secondary"
												}`}
											>
												<span className={`font-medium text-sm ${config.color}`}>
													{index + 1}
												</span>
											</div>
											<div className="min-w-0 flex-1">
												<div className="flex flex-wrap items-center gap-2">
													<p className="font-medium wrap-break-word">{milestone.title}</p>
													<Badge variant={config.variant} className="text-xs">
														<StatusIcon className="mr-1 h-3 w-3" />
														{config.label}
													</Badge>
												</div>
												{milestone.description && (
													<p className="mt-1 text-muted-foreground text-sm wrap-break-word">
														{milestone.description}
													</p>
												)}

												{/* Status-specific messages */}
												{milestone.status === "work_complete" &&
													milestone.requested_at && (
														<div className="mt-2 space-y-1">
															<p className="text-orange-600 text-xs">
																Marked complete{" "}
																{formatDistanceToNow(
																	new Date(milestone.requested_at),
																	{ addSuffix: true },
																)}
															</p>
															{timeRemaining && (
																<p
																	className={`flex flex-wrap items-center gap-1 text-xs ${isUrgent ? "font-medium text-red-600" : "text-muted-foreground"}`}
																>
																	<Timer className="h-3 w-3" />
																	{isUrgent
																		? `⚠️ Only ${timeRemaining} left!`
																		: `${timeRemaining} left to review`}
																	{userType === "subcontractor" &&
																		" (auto-pays if no response)"}
																</p>
															)}
															{!timeRemaining && (
																<p className="font-medium text-green-600 text-xs">
																	✓ 7-day window passed - payment processing
																</p>
															)}
														</div>
													)}
												{milestone.status === "approved" &&
													milestone.approved_at && (
														<div className="mt-2 space-y-1">
															<p className="text-blue-600 text-xs">
																Approved{" "}
																{formatDistanceToNow(
																	new Date(milestone.approved_at),
																	{ addSuffix: true },
																)}
															</p>
															{/* Payment Status */}
															<MilestonePaymentStatus
																milestoneId={milestone.id}
																userType={userType}
															/>
															{/* Commission Breakdown for Builders */}
															{userType === "builder" && (
																<MilestoneCommissionDisplay milestoneId={milestone.id} />
															)}
														</div>
													)}
												{milestone.status === "disputed" && (
													<p className="mt-1 text-red-600 text-xs">
														Builder has raised a dispute - please contact to
														resolve
													</p>
												)}
												{milestone.paid_at && (
													<div className="mt-2 space-y-1">
														<p className="text-green-600 text-xs">
															Paid on{" "}
															{format(new Date(milestone.paid_at), "dd MMM yyyy")}
														</p>
														{/* Show payment status even after paid */}
														<MilestonePaymentStatus
															milestoneId={milestone.id}
															userType={userType}
														/>
													</div>
												)}

												{/* Progress Photos */}
												{milestone.progress_photos &&
													milestone.progress_photos.length > 0 && (
														<div className="mt-3 min-w-0 overflow-hidden">
															<div className="mb-2 flex items-center gap-1 text-muted-foreground text-xs">
																<Camera className="h-3 w-3" />
																<span>
																	Progress Photos (
																	{milestone.progress_photos.length})
																</span>
															</div>
															<div className="flex flex-wrap gap-2">
																{(
																	signedPhotos[milestone.id] ||
																	milestone.progress_photos
																)
																	.slice(0, 4)
																	.map((photo, idx) => (
																		<button
																			key={idx}
																			type="button"
																			onClick={() =>
																				setSelectedPhoto(
																					signedPhotos[milestone.id]?.[idx] ||
																						photo,
																				)
																			}
																			className="relative h-16 w-16 overflow-hidden rounded-lg border transition-all hover:ring-2 hover:ring-primary"
																		>
																			<img
																				src={
																					signedPhotos[milestone.id]?.[idx] ||
																					photo
																				}
																				alt={`Progress photo ${idx + 1}`}
																				className="h-full w-full object-cover"
																			/>
																			{idx === 3 &&
																				(milestone.progress_photos?.length ?? 0) >
																					4 && (
																					<div className="absolute inset-0 flex items-center justify-center bg-black/60">
																						<span className="font-medium text-sm text-white">
																							+
																							{(milestone.progress_photos?.length ?? 0) - 4}
																						</span>
																					</div>
																				)}
																		</button>
																	))}
															</div>
														</div>
													)}
											</div>
										</div>
										<div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end sm:text-right">
											<p className={`font-bold text-lg ${config.color}`}>
												${milestone.amount.toLocaleString()}
											</p>

											{/* Subcontractor: Mark work complete */}
											{canMarkComplete && onMarkComplete && (
												<Button
													size="sm"
													className="mt-2"
													onClick={() => onMarkComplete(milestone)}
													disabled={loading}
												>
													<Hammer className="mr-1 h-3 w-3" />
													Mark Complete
												</Button>
											)}

											{/* Builder: Approve and pay (one button) or Approve + Dispute */}
											{canReview && (
												<div className="mt-2 flex flex-col gap-2">
													{onApproveAndPay ? (
														<>
															<Button
																size="sm"
																onClick={() =>
																	setPendingApproveAndPayMilestone(milestone)
																}
																disabled={loading}
															>
																<CheckCircle className="mr-1 h-3 w-3" />
																Approve and pay
															</Button>
															{onDispute && (
																<Button
																	size="sm"
																	variant="outline"
																	onClick={() => onDispute(milestone)}
																	disabled={loading}
																>
																	<XCircle className="mr-1 h-3 w-3" />
																	Dispute
																</Button>
															)}
														</>
													) : (
														<>
															{onApprove && (
																<Button
																	size="sm"
																	onClick={() => onApprove(milestone)}
																	disabled={loading}
																>
																	<CheckCircle className="mr-1 h-3 w-3" />
																	Approve
																</Button>
															)}
															{onDispute && (
																<Button
																	size="sm"
																	variant="outline"
																	onClick={() => onDispute(milestone)}
																	disabled={loading}
																>
																	<XCircle className="mr-1 h-3 w-3" />
																	Dispute
																</Button>
															)}
														</>
													)}
												</div>
											)}

											{/* Builder: Pay approved milestone */}
											{canPay && onPay && (
												<Button
													size="sm"
													className="mt-2"
													onClick={() => onPay(milestone)}
													disabled={loading}
												>
													<DollarSign className="mr-1 h-3 w-3" />
													Pay Now
												</Button>
											)}

											{/* Builder: Refund paid milestone */}
											{userType === "builder" &&
												milestone.status === "paid" &&
												onRefund && (
													<MilestoneRefundButton
														milestone={milestone}
														onRefund={onRefund}
														disabled={loading}
													/>
												)}
										</div>
									</div>
								</CardContent>
							</Card>
						);
					})}
			</div>

			{pendingApprovalAmount > 0 && userType === "builder" && (
				<div className="flex items-center gap-2 rounded-lg bg-orange-500/10 p-3 text-sm">
					<AlertCircle className="h-4 w-4 text-orange-600" />
					<span>
						${pendingApprovalAmount.toLocaleString()} awaiting your
						review/payment
					</span>
				</div>
			)}

			{pendingApprovalAmount > 0 && userType === "subcontractor" && (
				<div className="flex items-center gap-2 rounded-lg bg-blue-500/10 p-3 text-sm">
					<AlertCircle className="h-4 w-4 text-blue-600" />
					<span>
						${pendingApprovalAmount.toLocaleString()} awaiting builder
						approval/payment
					</span>
				</div>
			)}

			{/* Approve and pay confirmation */}
			<AlertDialog
				open={pendingApproveAndPayMilestone !== null}
				onOpenChange={(open) => {
					if (!open) setPendingApproveAndPayMilestone(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Approve and pay</AlertDialogTitle>
						<AlertDialogDescription>
							Confirmation confirms the job is complete and approves release of
							payment. Do you want to continue?
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel
							onClick={() => setPendingApproveAndPayMilestone(null)}
						>
							Cancel
						</AlertDialogCancel>
						<AlertDialogAction
							onClick={() => {
								if (pendingApproveAndPayMilestone && onApproveAndPay) {
									onApproveAndPay(pendingApproveAndPayMilestone);
									// Dialog stays open; pending cleared when loading becomes false (useEffect below)
								}
							}}
							disabled={loading}
						>
							{loading ? "Processing…" : "Approve and pay"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			{/* Photo Viewing Dialog */}
			<Dialog
				open={!!selectedPhoto}
				onOpenChange={() => setSelectedPhoto(null)}
			>
				<DialogContent className="max-w-3xl p-0">
					<DialogHeader className="p-4 pb-0">
						<DialogTitle className="flex items-center justify-between">
							Progress Photo
						</DialogTitle>
					</DialogHeader>
					{selectedPhoto && (
						<div className="p-4 pt-2">
							<img
								src={selectedPhoto}
								alt="Progress photo"
								className="max-h-[70vh] w-full rounded-lg object-contain"
							/>
						</div>
					)}
				</DialogContent>
			</Dialog>
		</div>
	);
}
