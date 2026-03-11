"use client";

import { format, formatDistanceToNow, isPast } from "date-fns";
import {
	AlertCircle,
	CheckCircle,
	Clock,
	Gavel,
	MessageSquare,
	Scale,
	XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import type { DisputeDetails } from "./types";

export type { DisputeDetails } from "./types";

interface DisputeStatusCardProps {
	dispute: DisputeDetails;
	currentUserId: string;
	onRespond?: () => void;
	compact?: boolean;
}

type DisputePhase =
	| "awaiting_response"
	| "in_mediation"
	| "in_arbitration"
	| "resolved"
	| "expired";

function getDisputePhase(dispute: DisputeDetails): DisputePhase {
	if (dispute.resolved_at || dispute.status === "resolved") return "resolved";
	if (dispute.arbitration_started_at) return "in_arbitration";
	if (dispute.mediation_started_at) return "in_mediation";
	if (
		dispute.response_deadline &&
		isPast(new Date(dispute.response_deadline)) &&
		!dispute.responded_at
	) {
		return "expired";
	}
	return "awaiting_response";
}

const phaseConfig = {
	awaiting_response: {
		label: "Awaiting Response",
		icon: Clock,
		color: "bg-amber-500/10 text-amber-700 border-amber-500",
		badgeVariant: "secondary" as const,
	},
	expired: {
		label: "Response Expired",
		icon: AlertCircle,
		color: "bg-orange-500/10 text-orange-700 border-orange-500",
		badgeVariant: "destructive" as const,
	},
	in_mediation: {
		label: "In Mediation",
		icon: Scale,
		color: "bg-blue-500/10 text-blue-700 border-blue-500",
		badgeVariant: "default" as const,
	},
	in_arbitration: {
		label: "In Arbitration",
		icon: Gavel,
		color: "bg-purple-500/10 text-purple-700 border-purple-500",
		badgeVariant: "default" as const,
	},
	resolved: {
		label: "Resolved",
		icon: CheckCircle,
		color: "bg-green-500/10 text-green-700 border-green-500",
		badgeVariant: "outline" as const,
	},
};

export default function DisputeStatusCard({
	dispute,
	currentUserId,
	onRespond,
	compact = false,
}: DisputeStatusCardProps) {
	const phase = getDisputePhase(dispute);
	const config = phaseConfig[phase];
	const PhaseIcon = config.icon;

	const isReportedParty = dispute.reported_party_id === currentUserId;
	const canRespond =
		isReportedParty &&
		phase === "awaiting_response" &&
		!dispute.responded_at &&
		dispute.response_deadline &&
		!isPast(new Date(dispute.response_deadline));

	const deadlineDays = dispute.dispute_type === "hourly" ? 3 : 5;
	const timeLeft =
		dispute.response_deadline && !isPast(new Date(dispute.response_deadline))
			? formatDistanceToNow(new Date(dispute.response_deadline), {
					addSuffix: false,
				})
			: null;

	if (compact) {
		return (
			<div
				className={`flex items-center justify-between rounded-lg border p-3 ${config.color}`}
			>
				<div className="flex items-center gap-2">
					<PhaseIcon className="h-4 w-4" />
					<span className="font-medium text-sm">{config.label}</span>
					{phase === "awaiting_response" && timeLeft && (
						<span className="text-xs opacity-75">({timeLeft} left)</span>
					)}
				</div>
				{canRespond && onRespond && (
					<Button size="sm" variant="outline" onClick={onRespond}>
						Respond
					</Button>
				)}
			</div>
		);
	}

	return (
		<Card className={`border-2 ${config.color}`}>
			<CardHeader className="pb-2">
				<div className="flex items-start justify-between">
					<div>
						<CardTitle className="flex items-center gap-2 text-lg">
							<AlertCircle className="h-5 w-5 text-red-500" />
							Dispute Filed
						</CardTitle>
						<CardDescription className="mt-1">{dispute.title}</CardDescription>
					</div>
					<Badge variant={config.badgeVariant}>
						<PhaseIcon className="mr-1 h-3 w-3" />
						{config.label}
					</Badge>
				</div>
			</CardHeader>
			<CardContent className="space-y-4">
				{/* Timeline / Progress */}
				<div className="flex items-center justify-between text-muted-foreground text-xs">
					<div className="flex items-center gap-1">
						<span>
							Filed{" "}
							{formatDistanceToNow(new Date(dispute.created_at), {
								addSuffix: true,
							})}
						</span>
					</div>
					{dispute.response_deadline && phase === "awaiting_response" && (
						<div className="flex items-center gap-1">
							<Clock className="h-3 w-3" />
							<span>
								{isPast(new Date(dispute.response_deadline))
									? "Response deadline passed"
									: `${timeLeft} to respond`}
							</span>
						</div>
					)}
				</div>

				{/* Description */}
				<div className="rounded-lg bg-muted/50 p-3 text-sm">
					<p className="whitespace-pre-wrap">{dispute.description}</p>
				</div>

				{/* Proposed Amount Section */}
				{dispute.proposed_amount !== null &&
					dispute.proposed_amount !== undefined && (
						<div className="rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950">
							<div className="mb-2 flex items-center justify-between">
								<span className="font-medium text-amber-800 text-sm dark:text-amber-200">
									Proposed Adjusted Amount
								</span>
								<span className="font-bold text-amber-900 text-lg dark:text-amber-100">
									${dispute.proposed_amount.toLocaleString()}
								</span>
							</div>
							{dispute.proposed_amount_reason && (
								<p className="mb-2 text-amber-700 text-xs dark:text-amber-300">
									{dispute.proposed_amount_reason}
								</p>
							)}
							<div className="mt-2 flex gap-4 text-xs">
								<div className="flex items-center gap-1">
									<span className="text-muted-foreground">Builder:</span>
									{dispute.builder_accepted_proposal === true ? (
										<span className="font-medium text-green-600">Accepted</span>
									) : dispute.builder_accepted_proposal === false ? (
										<span className="font-medium text-red-600">Declined</span>
									) : (
										<span className="font-medium text-amber-600">Pending</span>
									)}
								</div>
								<div className="flex items-center gap-1">
									<span className="text-muted-foreground">Subcontractor:</span>
									{dispute.subcontractor_accepted_proposal === true ? (
										<span className="font-medium text-green-600">Accepted</span>
									) : dispute.subcontractor_accepted_proposal === false ? (
										<span className="font-medium text-red-600">Declined</span>
									) : (
										<span className="font-medium text-amber-600">Pending</span>
									)}
								</div>
							</div>
						</div>
					)}

				{/* Response section */}
				{dispute.responded_at && dispute.response_type && (
					<div className="rounded-lg border bg-background p-3">
						<div className="mb-2 flex items-center gap-2">
							{dispute.response_type === "accepted" ? (
								<CheckCircle className="h-4 w-4 text-green-600" />
							) : (
								<XCircle className="h-4 w-4 text-red-600" />
							)}
							<span className="font-medium text-sm">
								{dispute.response_type === "accepted"
									? "Dispute Accepted"
									: "Dispute Declined"}
							</span>
							<span className="ml-auto text-muted-foreground text-xs">
								{formatDistanceToNow(new Date(dispute.responded_at), {
									addSuffix: true,
								})}
							</span>
						</div>
						{dispute.response_notes && (
							<p className="text-muted-foreground text-sm">
								{dispute.response_notes}
							</p>
						)}
					</div>
				)}

				{/* Mediation section */}
				{dispute.mediation_started_at && (
					<div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-900 dark:bg-blue-950">
						<div className="mb-2 flex items-center gap-2">
							<Scale className="h-4 w-4 text-blue-600" />
							<span className="font-medium text-blue-800 text-sm dark:text-blue-200">
								Mediation{" "}
								{dispute.mediation_completed_at ? "Complete" : "In Progress"}
							</span>
						</div>
						{dispute.mediation_recommendation && (
							<p className="text-blue-700 text-sm dark:text-blue-300">
								<strong>Recommendation:</strong>{" "}
								{dispute.mediation_recommendation}
							</p>
						)}
						{!dispute.mediation_completed_at && (
							<p className="mt-1 text-blue-600 text-xs dark:text-blue-400">
								A dispute specialist is reviewing this case. Expected response
								within 2 business days.
							</p>
						)}
					</div>
				)}

				{/* Arbitration section */}
				{dispute.arbitration_started_at && (
					<div className="rounded-lg border border-purple-200 bg-purple-50 p-3 dark:border-purple-900 dark:bg-purple-950">
						<div className="mb-2 flex items-center gap-2">
							<Gavel className="h-4 w-4 text-purple-600" />
							<span className="font-medium text-purple-800 text-sm dark:text-purple-200">
								Arbitration{" "}
								{dispute.arbitration_completed_at ? "Complete" : "In Progress"}
							</span>
						</div>
						{dispute.arbitration_decision && (
							<p className="text-purple-700 text-sm dark:text-purple-300">
								<strong>Decision:</strong> {dispute.arbitration_decision}
							</p>
						)}
						{!dispute.arbitration_fee_paid &&
							!dispute.arbitration_completed_at && (
								<p className="mt-1 text-purple-600 text-xs dark:text-purple-400">
									Arbitration requires a fee to proceed. Contact support for
									details.
								</p>
							)}
					</div>
				)}

				{/* Resolution */}
				{dispute.resolved_at && dispute.resolution && (
					<div className="rounded-lg border border-green-200 bg-green-50 p-3 dark:border-green-900 dark:bg-green-950">
						<div className="mb-2 flex items-center gap-2">
							<CheckCircle className="h-4 w-4 text-green-600" />
							<span className="font-medium text-green-800 text-sm dark:text-green-200">
								Resolution
							</span>
							<span className="ml-auto text-green-600 text-xs dark:text-green-400">
								{format(new Date(dispute.resolved_at), "dd MMM yyyy")}
							</span>
						</div>
						<p className="text-green-700 text-sm dark:text-green-300">
							{dispute.resolution}
						</p>
					</div>
				)}

				{/* Action buttons */}
				{canRespond && onRespond && (
					<div className="flex justify-end pt-2">
						<Button onClick={onRespond}>
							<MessageSquare className="mr-2 h-4 w-4" />
							Respond to Dispute
						</Button>
					</div>
				)}

				{/* Info for reported party */}
				{isReportedParty &&
					phase === "awaiting_response" &&
					!dispute.responded_at && (
						<div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-950">
							<p className="mb-1 font-medium text-amber-800 dark:text-amber-200">
								You have {deadlineDays} calendar days to respond
							</p>
							<p className="text-amber-700 text-xs dark:text-amber-300">
								If you accept the dispute, funds will be released/adjusted
								accordingly. If you decline or don't respond, this may move to
								mediation.
							</p>
						</div>
					)}
			</CardContent>
		</Card>
	);
}
