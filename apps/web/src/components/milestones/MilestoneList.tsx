"use client";

import {
	differenceInDays,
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
	FileText,
	Hammer,
	MessageSquare,
	Scale,
	XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { DisputeDetails } from "@/components/disputes/types";
import PaymentPolicyBlurb from "@/components/payments/PaymentPolicyBlurb";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { getSignedUrls } from "@/hooks/useSignedUrl";

const IMAGE_EXTENSIONS = [
	".jpg",
	".jpeg",
	".png",
	".gif",
	".webp",
	".bmp",
	".svg",
];

function isImageUrl(url: string): boolean {
	const lowerUrl = url.toLowerCase().split("?")[0]; // strip query params
	return IMAGE_EXTENSIONS.some((ext) => lowerUrl.endsWith(ext));
}

function getFileName(url: string): string {
	const path = url.split("?")[0];
	const parts = path.split("/");
	const last = parts[parts.length - 1];
	// Remove the timestamp prefix if present (e.g., "1770357835514-7kkotl.pdf")
	return decodeURIComponent(last);
}

export interface JobMilestone {
	id: string;
	job_id: string;
	title: string;
	description: string | null;
	amount: number;
	order_index: number;
	status: "pending" | "work_complete" | "approved" | "disputed" | "paid";
	requested_at: string | null;
	approved_at: string | null;
	paid_at: string | null;
	created_at: string;
	progress_photos?: string[];
	submission_notes?: string | null;
}

interface MilestoneListProps {
	milestones: JobMilestone[];
	userType: "builder" | "subcontractor";
	onMarkComplete?: (milestone: JobMilestone) => void;
	onApproveAndPay?: (milestone: JobMilestone) => void;
	onDispute?: (milestone: JobMilestone) => void;
	onRespondToDispute?: (dispute: DisputeDetails) => void;
	disputes?: DisputeDetails[];
	currentUserId?: string;
	loading?: boolean;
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
};

export default function MilestoneList({
	milestones,
	userType,
	onMarkComplete,
	onApproveAndPay,
	onDispute,
	onRespondToDispute,
	disputes = [],
	currentUserId,
	loading = false,
}: MilestoneListProps) {
	const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);
	const [signedPhotos, setSignedPhotos] = useState<Record<string, string[]>>(
		{},
	);

	const totalAmount = milestones.reduce((sum, m) => sum + m.amount, 0);
	const paidAmount = milestones
		.filter((m) => m.status === "paid")
		.reduce((sum, m) => sum + m.amount, 0);
	const pendingApprovalAmount = milestones
		.filter((m) => m.status === "work_complete")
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

	// Check for milestones approaching 7-day deadline (for rating impact)
	const hasRatingUrgentMilestones = milestones.some((m) => {
		if (m.status !== "work_complete" || !m.requested_at) return false;
		const daysPending = differenceInDays(new Date(), new Date(m.requested_at));
		return daysPending >= 5 && daysPending < 7; // 5-7 days = warning
	});

	const hasOverdueMilestones = milestones.some((m) => {
		if (m.status !== "work_complete" || !m.requested_at) return false;
		const daysPending = differenceInDays(new Date(), new Date(m.requested_at));
		return daysPending >= 7;
	});

	return (
		<div className="space-y-4">
			{/* Payment & Rating Policy explanation */}
			<PaymentPolicyBlurb paymentType="fixed" userType={userType} />

			{/* Urgent warning for builder - rating impact */}
			{userType === "builder" &&
				hasRatingUrgentMilestones &&
				!hasOverdueMilestones && (
					<Alert className="border-amber-500 bg-amber-500/10">
						<AlertCircle className="h-4 w-4 text-amber-600" />
						<AlertDescription className="text-amber-800 dark:text-amber-200">
							<strong>Action Recommended:</strong> You have milestones
							approaching the 7-day deadline. Approve now to maintain your 5★
							rating.
						</AlertDescription>
					</Alert>
				)}

			{/* Overdue warning for builder */}
			{userType === "builder" && hasOverdueMilestones && (
				<Alert variant="destructive">
					<AlertCircle className="h-4 w-4" />
					<AlertDescription>
						<strong>Overdue:</strong> You have milestones past the 7-day
						deadline. Your "Pays on Time" rating will be affected. Approve now
						to prevent further impact.
					</AlertDescription>
				</Alert>
			)}

			<div className="grid grid-cols-3 gap-3 text-center">
				<div className="rounded-lg bg-secondary/50 p-3">
					<p className="text-muted-foreground text-xs">Total</p>
					<p className="font-bold text-lg">${totalAmount.toLocaleString()}</p>
				</div>
				<div className="rounded-lg bg-green-500/10 p-3">
					<p className="text-muted-foreground text-xs">Paid</p>
					<p className="font-bold text-green-600 text-lg">
						${paidAmount.toLocaleString()}
					</p>
				</div>
				<div className="rounded-lg bg-primary/10 p-3">
					<p className="text-muted-foreground text-xs">Remaining</p>
					<p className="font-bold text-lg text-primary">
						${(totalAmount - paidAmount).toLocaleString()}
					</p>
				</div>
			</div>

			<div className="space-y-3">
				{milestones
					.sort((a, b) => a.order_index - b.order_index)
					.map((milestone, index) => {
						const config = statusConfig[milestone.status];
						const StatusIcon = config.icon;

						// Subcontractor can mark work complete on pending milestones (must complete in order)
						// Previous milestones must be paid (or approved, which means payment confirmed)
						const canMarkComplete =
							userType === "subcontractor" &&
							milestone.status === "pending" &&
							milestones
								.filter((m) => m.order_index < milestone.order_index)
								.every((m) => m.status === "paid" || m.status === "approved");

						// Builder can approve & pay work_complete milestones in one action
						const canApproveAndPay =
							userType === "builder" && milestone.status === "work_complete";

						// Calculate days pending for rating impact
						const daysPending =
							milestone.status === "work_complete" && milestone.requested_at
								? differenceInDays(new Date(), new Date(milestone.requested_at))
								: 0;
						const isRatingUrgent = daysPending >= 5;

						return (
							<Card
								key={milestone.id}
								className={`${milestone.status === "paid" ? "opacity-70" : ""} ${daysPending >= 7 ? "border-red-500 bg-red-500/5" : isRatingUrgent ? "border-amber-500 bg-amber-500/5" : ""}`}
							>
								<CardContent className="p-4">
									<div className="flex items-start justify-between gap-4">
										<div className="flex items-start gap-3">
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
											<div className="flex-1">
												<div className="flex flex-wrap items-center gap-2">
													<p className="font-medium">{milestone.title}</p>
													<Badge variant={config.variant} className="text-xs">
														<StatusIcon className="mr-1 h-3 w-3" />
														{config.label}
													</Badge>
												</div>
												{milestone.description && (
													<p className="mt-1 text-muted-foreground text-sm">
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
															{/* 7-day rating countdown for builders */}
															{userType === "builder" &&
																(() => {
																	const daysPending = differenceInDays(
																		new Date(),
																		new Date(milestone.requested_at),
																	);
																	const daysLeft = Math.max(0, 7 - daysPending);
																	const isOverdue = daysPending >= 7;

																	return (
																		<div
																			className={`flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 font-medium text-sm ${
																				isOverdue
																					? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
																					: daysPending >= 5
																						? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
																						: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
																			}`}
																		>
																			<Clock className="h-4 w-4 flex-shrink-0" />
																			{isOverdue ? (
																				<span>
																					Overdue – pay now to keep 5★
																				</span>
																			) : (
																				<span>
																					Pay within {daysLeft}d to be rated 5★
																				</span>
																			)}
																		</div>
																	);
																})()}
														</div>
													)}
												{milestone.status === "approved" &&
													milestone.approved_at && (
														<p className="mt-1 text-blue-600 text-xs">
															Approved{" "}
															{formatDistanceToNow(
																new Date(milestone.approved_at),
																{ addSuffix: true },
															)}
														</p>
													)}
												{milestone.status === "disputed" &&
													(() => {
														const milestoneDispute = disputes.find(
															(d) => d.milestone_id === milestone.id,
														);
														const isReportedParty =
															milestoneDispute?.reported_party_id ===
															currentUserId;
														const hasResponseDeadline =
															milestoneDispute?.response_deadline;
														const isExpired =
															hasResponseDeadline &&
															isPast(
																new Date(milestoneDispute.response_deadline),
															);
														const canRespond =
															isReportedParty &&
															!milestoneDispute?.responded_at &&
															!isExpired;

														return (
															<div className="mt-2 space-y-2">
																<div className="rounded-lg border border-red-200 bg-red-50 p-2 dark:border-red-800 dark:bg-red-950">
																	<div className="flex items-center gap-2">
																		<AlertCircle className="h-4 w-4 text-red-600" />
																		<span className="font-medium text-red-800 text-sm dark:text-red-200">
																			Dispute Filed
																		</span>
																		{milestoneDispute?.mediation_started_at && (
																			<Badge
																				variant="secondary"
																				className="ml-auto text-xs"
																			>
																				<Scale className="mr-1 h-3 w-3" />
																				In Mediation
																			</Badge>
																		)}
																	</div>
																	{hasResponseDeadline &&
																		!milestoneDispute?.responded_at && (
																			<p className="mt-1 text-red-700 text-xs dark:text-red-300">
																				{isExpired
																					? "Response deadline has passed - moving to mediation"
																					: `Response required within ${formatDistanceToNow(new Date(milestoneDispute.response_deadline))}`}
																			</p>
																		)}
																	{milestoneDispute?.responded_at && (
																		<p className="mt-1 text-red-700 text-xs dark:text-red-300">
																			{milestoneDispute.response_type ===
																			"accepted"
																				? "Dispute was accepted - resolving..."
																				: "Dispute declined - in mediation review"}
																		</p>
																	)}
																</div>

																{/* Response button for subcontractor */}
																{canRespond &&
																	onRespondToDispute &&
																	milestoneDispute && (
																		<Button
																			size="sm"
																			variant="outline"
																			className="w-full"
																			onClick={() =>
																				onRespondToDispute(milestoneDispute)
																			}
																		>
																			<MessageSquare className="mr-1 h-3 w-3" />
																			Respond to Dispute
																		</Button>
																	)}
															</div>
														);
													})()}
												{milestone.paid_at && (
													<p className="mt-1 text-green-600 text-xs">
														Paid on{" "}
														{format(new Date(milestone.paid_at), "dd MMM yyyy")}
													</p>
												)}

												{/* Submission Notes */}
												{milestone.submission_notes && (
													<div className="mt-3 rounded-lg bg-muted/50 p-3">
														<div className="mb-1 flex items-center gap-1 text-muted-foreground text-xs">
															<MessageSquare className="h-3 w-3" />
															<span>Submission Notes</span>
														</div>
														<p className="text-sm">
															{milestone.submission_notes}
														</p>
													</div>
												)}

												{/* Progress Photos & Documents */}
												{milestone.progress_photos &&
													milestone.progress_photos.length > 0 && (
														<div className="mt-3">
															<div className="mb-2 flex items-center gap-1 text-muted-foreground text-xs">
																<Camera className="h-3 w-3" />
																<span>
																	Attachments (
																	{milestone.progress_photos.length})
																</span>
															</div>
															<div className="flex flex-wrap gap-2">
																{(
																	signedPhotos[milestone.id] ||
																	milestone.progress_photos
																).map((file, idx) => {
																	const resolvedUrl =
																		signedPhotos[milestone.id]?.[idx] || file;
																	const originalUrl =
																		milestone.progress_photos![idx];
																	const isImage = isImageUrl(originalUrl);

																	if (isImage) {
																		return (
																			<button
																				key={idx}
																				type="button"
																				onClick={() =>
																					setSelectedPhoto(resolvedUrl)
																				}
																				className="relative h-16 w-16 overflow-hidden rounded-lg border transition-all hover:ring-2 hover:ring-primary"
																			>
																				<img
																					src={resolvedUrl}
																					alt={`Progress photo ${idx + 1}`}
																					className="h-full w-full object-cover"
																				/>
																			</button>
																		);
																	}

																	// Non-image file (PDF, doc, etc.)
																	return (
																		<a
																			key={idx}
																			href={resolvedUrl}
																			target="_blank"
																			rel="noopener noreferrer"
																			className="flex items-center gap-2 rounded-lg border bg-muted/50 px-3 py-2 transition-all hover:ring-2 hover:ring-primary"
																		>
																			<FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
																			<span className="max-w-[120px] truncate text-foreground text-xs">
																				{getFileName(originalUrl)}
																			</span>
																		</a>
																	);
																})}
															</div>
														</div>
													)}
											</div>
										</div>
										<div className="shrink-0 text-right">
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

											{/* Builder: Approve & Pay or Dispute */}
											{canApproveAndPay && (
												<div className="mt-2 flex flex-col gap-2">
													{onApproveAndPay && (
														<Button
															size="sm"
															onClick={() => onApproveAndPay(milestone)}
															disabled={loading}
														>
															<CheckCircle className="mr-1 h-3 w-3" />
															Approve & Pay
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
												</div>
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
