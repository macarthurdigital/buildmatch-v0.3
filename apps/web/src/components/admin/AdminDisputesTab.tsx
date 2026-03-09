"use client";

import { format, formatDistanceToNow, isPast } from "date-fns";
import {
	AlertCircle,
	CheckCircle,
	Clock,
	Eye,
	ExternalLink,
	FileText,
	Gavel,
	Image,
	Scale,
} from "lucide-react";
import { useMemo, useState } from "react";
import type { DisputeDetails } from "@/components/disputes/DisputeStatusCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import {
	type AdminDisputeActionType,
	type AdminDisputeRecord,
	useAdminDisputes,
} from "@/hooks/useAdminDisputes";

type AdminDisputePhase =
	| "awaiting_response"
	| "awaiting_counter_response"
	| "expired"
	| "in_mediation"
	| "in_arbitration"
	| "resolved";

function getDisputePhase(dispute: DisputeDetails): AdminDisputePhase {
	if (dispute.resolved_at || dispute.status === "resolved") return "resolved";
	if (
		dispute.status === "awaiting_counter_response" &&
		!dispute.arbitration_started_at &&
		!dispute.mediation_started_at
	) {
		return "awaiting_counter_response";
	}
	if (dispute.arbitration_started_at || dispute.status === "in_arbitration") {
		return "in_arbitration";
	}
	if (dispute.mediation_started_at || dispute.status === "in_mediation") {
		return "in_mediation";
	}
	if (
		dispute.response_deadline &&
		isPast(new Date(dispute.response_deadline)) &&
		!dispute.responded_at
	) {
		return "expired";
	}
	return "awaiting_response";
}

const phaseConfig: Record<
	AdminDisputePhase,
	{ label: string; badgeVariant: "secondary" | "default" | "destructive" | "outline" }
> = {
	awaiting_response: { label: "Awaiting Response", badgeVariant: "secondary" },
	awaiting_counter_response: {
		label: "Awaiting Counter Response",
		badgeVariant: "secondary",
	},
	expired: { label: "Response Expired", badgeVariant: "destructive" },
	in_mediation: { label: "In Mediation", badgeVariant: "default" },
	in_arbitration: { label: "In Arbitration", badgeVariant: "default" },
	resolved: { label: "Resolved", badgeVariant: "outline" },
};

function getFileIcon(url: string) {
	const ext = url.split(".").pop()?.toLowerCase();
	if (["jpg", "jpeg", "png", "gif", "webp"].includes(ext ?? "")) {
		return <Image className="h-3 w-3" />;
	}
	return <FileText className="h-3 w-3" />;
}

function getPersonName(
	person?: { full_name: string | null; company_name: string | null } | null,
) {
	return person?.company_name ?? person?.full_name ?? "Unknown";
}

export default function AdminDisputesTab() {
	const [selectedDispute, setSelectedDispute] = useState<AdminDisputeRecord | null>(
		null,
	);
	const [detailDialogOpen, setDetailDialogOpen] = useState(false);
	const [actionDialogOpen, setActionDialogOpen] = useState(false);
	const [actionType, setActionType] = useState<AdminDisputeActionType | null>(null);
	const [actionNotes, setActionNotes] = useState("");

	const {
		disputes,
		loading,
		refetch,
		activityLogs,
		activityLogsLoading,
		runAction,
		actionPending,
	} = useAdminDisputes(selectedDispute?.id ?? null);

	const activeDisputes = useMemo(
		() => disputes.filter((dispute) => getDisputePhase(dispute) !== "resolved"),
		[disputes],
	);
	const resolvedDisputes = useMemo(
		() => disputes.filter((dispute) => getDisputePhase(dispute) === "resolved"),
		[disputes],
	);

	const openDetailDialog = (dispute: AdminDisputeRecord) => {
		setSelectedDispute(dispute);
		setDetailDialogOpen(true);
	};

	const openActionDialog = (type: AdminDisputeActionType) => {
		setActionType(type);
		setActionNotes("");
		setActionDialogOpen(true);
	};

	const closeActionDialog = (open: boolean) => {
		setActionDialogOpen(open);
		if (!open) {
			setActionType(null);
			setActionNotes("");
		}
	};

	const handleAction = async () => {
		if (!selectedDispute || !actionType || !actionNotes.trim()) return;

		try {
			await runAction({
				disputeId: selectedDispute.id,
				actionType,
				notes: actionNotes.trim(),
			});
			toast({
				title:
					actionType === "resolve"
						? "Dispute resolved"
						: actionType === "arbitration"
							? "Dispute escalated to arbitration"
							: "Mediation started",
			});
			closeActionDialog(false);
			setDetailDialogOpen(false);
			setSelectedDispute(null);
			await refetch();
		} catch (error) {
			toast({
				title: "Unable to update dispute",
				description:
					error instanceof Error ? error.message : "Please try again.",
				variant: "destructive",
			});
		}
	};

	if (loading) {
		return (
			<Card>
				<CardContent className="p-8 text-center text-muted-foreground">
					Loading disputes...
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="space-y-6">
			<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
				<Card>
					<CardContent className="p-4 text-center">
						<p className="font-bold text-2xl">{activeDisputes.length}</p>
						<p className="text-muted-foreground text-sm">Active Disputes</p>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="p-4 text-center">
						<p className="font-bold text-2xl text-amber-600">
							{
								disputes.filter((dispute) =>
									["awaiting_response", "awaiting_counter_response"].includes(
										getDisputePhase(dispute),
									),
								).length
							}
						</p>
						<p className="text-muted-foreground text-sm">Awaiting Action</p>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="p-4 text-center">
						<p className="font-bold text-2xl text-blue-600">
							{
								disputes.filter(
									(dispute) => getDisputePhase(dispute) === "in_mediation",
								).length
							}
						</p>
						<p className="text-muted-foreground text-sm">In Mediation</p>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="p-4 text-center">
						<p className="font-bold text-2xl text-green-600">
							{resolvedDisputes.length}
						</p>
						<p className="text-muted-foreground text-sm">Resolved</p>
					</CardContent>
				</Card>
			</div>

			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<AlertCircle className="h-5 w-5 text-orange-500" />
						Active Disputes
					</CardTitle>
					<CardDescription>
						Review evidence from both parties and take mediation, arbitration,
						or resolution actions.
					</CardDescription>
				</CardHeader>
				<CardContent>
					{activeDisputes.length === 0 ? (
						<p className="py-8 text-center text-muted-foreground">
							No active disputes.
						</p>
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Dispute</TableHead>
									<TableHead>Job</TableHead>
									<TableHead>Reporter</TableHead>
									<TableHead>Reported Party</TableHead>
									<TableHead>Status</TableHead>
									<TableHead>Evidence</TableHead>
									<TableHead>Actions</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{activeDisputes.map((dispute) => {
									const phase = getDisputePhase(dispute);
									const config = phaseConfig[phase];
									const evidenceCount =
										(dispute.evidence_urls?.length ?? 0) +
										(dispute.response_evidence_urls?.length ?? 0);

									return (
										<TableRow key={dispute.id}>
											<TableCell className="max-w-[260px]">
												<div className="font-medium">{dispute.title}</div>
												<div className="mt-1 text-muted-foreground text-xs">
													{dispute.milestone?.title
														? `Milestone: ${dispute.milestone.title}`
														: "Job-level dispute"}
												</div>
											</TableCell>
											<TableCell>{dispute.job?.title ?? "Unknown"}</TableCell>
											<TableCell>{getPersonName(dispute.reporter)}</TableCell>
											<TableCell>
												{getPersonName(dispute.reported_party)}
											</TableCell>
											<TableCell>
												<Badge variant={config.badgeVariant}>{config.label}</Badge>
											</TableCell>
											<TableCell>
												{evidenceCount > 0 ? `${evidenceCount} files` : "None"}
											</TableCell>
											<TableCell>
												<Button
													size="sm"
													variant="outline"
													onClick={() => openDetailDialog(dispute)}
												>
													<Eye className="mr-1 h-3 w-3" />
													View
												</Button>
											</TableCell>
										</TableRow>
									);
								})}
							</TableBody>
						</Table>
					)}
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<CheckCircle className="h-5 w-5 text-green-500" />
						Resolved Disputes
					</CardTitle>
				</CardHeader>
				<CardContent>
					{resolvedDisputes.length === 0 ? (
						<p className="py-8 text-center text-muted-foreground">
							No resolved disputes yet.
						</p>
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Dispute</TableHead>
									<TableHead>Resolved</TableHead>
									<TableHead>Resolved By</TableHead>
									<TableHead>Resolution</TableHead>
									<TableHead>Actions</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{resolvedDisputes.map((dispute) => (
									<TableRow key={dispute.id}>
										<TableCell className="max-w-[260px] font-medium">
											{dispute.title}
										</TableCell>
										<TableCell>
											{dispute.resolved_at
												? formatDistanceToNow(new Date(dispute.resolved_at), {
														addSuffix: true,
													})
												: "-"}
										</TableCell>
										<TableCell>{getPersonName(dispute.resolver)}</TableCell>
										<TableCell className="max-w-[320px] truncate">
											{dispute.resolution || "-"}
										</TableCell>
										<TableCell>
											<Button
												size="sm"
												variant="ghost"
												onClick={() => openDetailDialog(dispute)}
											>
												<Eye className="h-3 w-3" />
											</Button>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					)}
				</CardContent>
			</Card>

			<Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
				<DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
					<DialogHeader>
						<DialogTitle>Dispute Details</DialogTitle>
						<DialogDescription>
							Review both sides, evidence, and the admin activity trail before
							taking action.
						</DialogDescription>
					</DialogHeader>

					{selectedDispute && (
						<div className="space-y-6 py-4">
							<div className="flex flex-wrap items-center justify-between gap-3">
								<div>
									<h3 className="font-semibold text-lg">{selectedDispute.title}</h3>
									<p className="mt-1 text-muted-foreground text-sm">
										{selectedDispute.job?.title ?? "Unknown job"}
										{selectedDispute.milestone?.title
											? ` • ${selectedDispute.milestone.title}`
											: ""}
									</p>
								</div>
								<Badge
									variant={phaseConfig[getDisputePhase(selectedDispute)].badgeVariant}
								>
									{phaseConfig[getDisputePhase(selectedDispute)].label}
								</Badge>
							</div>

							<div className="grid gap-3 md:grid-cols-3">
								<Card>
									<CardContent className="p-4">
										<p className="text-muted-foreground text-xs uppercase">
											Reporter
										</p>
										<p className="mt-1 font-medium">
											{getPersonName(selectedDispute.reporter)}
										</p>
									</CardContent>
								</Card>
								<Card>
									<CardContent className="p-4">
										<p className="text-muted-foreground text-xs uppercase">
											Reported Party
										</p>
										<p className="mt-1 font-medium">
											{getPersonName(selectedDispute.reported_party)}
										</p>
									</CardContent>
								</Card>
								<Card>
									<CardContent className="p-4">
										<p className="text-muted-foreground text-xs uppercase">
											Deadline
										</p>
										<p className="mt-1 font-medium">
											{selectedDispute.response_deadline
												? format(
														new Date(selectedDispute.response_deadline),
														"dd MMM yyyy",
													)
												: "N/A"}
										</p>
									</CardContent>
								</Card>
							</div>

							{selectedDispute.proposed_amount !== null && (
								<Card>
									<CardContent className="p-4">
										<p className="text-muted-foreground text-xs uppercase">
											Proposed Adjusted Amount
										</p>
										<p className="mt-1 font-semibold text-lg">
											${selectedDispute.proposed_amount.toLocaleString()}
										</p>
										{selectedDispute.proposed_amount_reason && (
											<p className="mt-2 text-sm text-muted-foreground">
												{selectedDispute.proposed_amount_reason}
											</p>
										)}
									</CardContent>
								</Card>
							)}

							<Tabs defaultValue="reporter" className="w-full">
								<TabsList className="grid w-full grid-cols-3">
									<TabsTrigger value="reporter">Reporter</TabsTrigger>
									<TabsTrigger value="response">Response</TabsTrigger>
									<TabsTrigger value="activity">Activity</TabsTrigger>
								</TabsList>

								<TabsContent value="reporter" className="space-y-4 pt-4">
									<Card>
										<CardHeader className="pb-2">
											<CardTitle className="text-base">Issue Description</CardTitle>
										</CardHeader>
										<CardContent>
											<p className="whitespace-pre-wrap text-sm">
												{selectedDispute.description}
											</p>
										</CardContent>
									</Card>
									<Card>
										<CardHeader className="pb-2">
											<CardTitle className="text-base">
												Reporter Evidence
											</CardTitle>
										</CardHeader>
										<CardContent className="space-y-2">
											{selectedDispute.evidence_urls?.length ? (
												selectedDispute.evidence_urls.map((url, index) => (
													<a
														key={url}
														href={url}
														target="_blank"
														rel="noreferrer"
														className="flex items-center gap-2 rounded-lg border p-3 text-sm transition-colors hover:bg-muted/50"
													>
														{getFileIcon(url)}
														<span className="flex-1 truncate">
															Document {index + 1}
														</span>
														<ExternalLink className="h-3 w-3 text-muted-foreground" />
													</a>
												))
											) : (
												<p className="text-sm text-muted-foreground">
													No reporter evidence uploaded.
												</p>
											)}
										</CardContent>
									</Card>
								</TabsContent>

								<TabsContent value="response" className="space-y-4 pt-4">
									{selectedDispute.responded_at ? (
										<>
											<Card>
												<CardHeader className="pb-2">
													<CardTitle className="text-base">Response</CardTitle>
												</CardHeader>
												<CardContent className="space-y-2 text-sm">
													<div className="flex items-center gap-2">
														<Badge variant="outline">
															{selectedDispute.response_type === "accepted"
																? "Accepted"
																: "Declined"}
														</Badge>
														<span className="text-muted-foreground">
															{formatDistanceToNow(
																new Date(selectedDispute.responded_at),
																{ addSuffix: true },
															)}
														</span>
													</div>
													<p className="whitespace-pre-wrap">
														{selectedDispute.response_notes ||
															"No response notes provided."}
													</p>
												</CardContent>
											</Card>
											<Card>
												<CardHeader className="pb-2">
													<CardTitle className="text-base">
														Response Evidence
													</CardTitle>
												</CardHeader>
												<CardContent className="space-y-2">
													{selectedDispute.response_evidence_urls?.length ? (
														selectedDispute.response_evidence_urls.map(
															(url, index) => (
																<a
																	key={url}
																	href={url}
																	target="_blank"
																	rel="noreferrer"
																	className="flex items-center gap-2 rounded-lg border p-3 text-sm transition-colors hover:bg-muted/50"
																>
																	{getFileIcon(url)}
																	<span className="flex-1 truncate">
																		Document {index + 1}
																	</span>
																	<ExternalLink className="h-3 w-3 text-muted-foreground" />
																</a>
															),
														)
													) : (
														<p className="text-sm text-muted-foreground">
															No response evidence uploaded.
														</p>
													)}
												</CardContent>
											</Card>
										</>
									) : (
										<Card>
											<CardContent className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
												<Clock className="h-8 w-8 text-amber-600" />
												<p className="font-medium text-foreground">
													Awaiting Response
												</p>
												<p>
													{selectedDispute.response_deadline
														? isPast(new Date(selectedDispute.response_deadline))
															? "The response deadline has passed."
															: `Response due ${format(
																	new Date(selectedDispute.response_deadline),
																	"dd MMM yyyy",
																)}`
														: "No response deadline is set."}
												</p>
											</CardContent>
										</Card>
									)}
								</TabsContent>

								<TabsContent value="activity" className="space-y-4 pt-4">
									<Card>
										<CardHeader className="pb-2">
											<CardTitle className="text-base">
												Admin Activity Log
											</CardTitle>
										</CardHeader>
										<CardContent className="space-y-3">
											{activityLogsLoading ? (
												<p className="text-sm text-muted-foreground">
													Loading activity...
												</p>
											) : activityLogs.length ? (
												activityLogs.map((entry) => (
													<div
														key={entry.id}
														className="rounded-lg border p-3 text-sm"
													>
														<div className="flex flex-wrap items-center gap-2">
															<p className="font-medium">{entry.title}</p>
															<span className="text-muted-foreground text-xs">
																{formatDistanceToNow(new Date(entry.created_at), {
																	addSuffix: true,
																})}
															</span>
														</div>
														<p className="mt-1 text-muted-foreground">
															{entry.description || "No additional description."}
														</p>
														<p className="mt-2 text-xs text-muted-foreground">
															Actor: {getPersonName(entry.actor)}
														</p>
													</div>
												))
											) : (
												<p className="text-sm text-muted-foreground">
													No admin activity recorded for this dispute yet.
												</p>
											)}
										</CardContent>
									</Card>
								</TabsContent>
							</Tabs>

							{getDisputePhase(selectedDispute) !== "resolved" && (
								<div className="flex flex-wrap justify-end gap-2 border-t pt-4">
									{["awaiting_response", "awaiting_counter_response", "expired"].includes(
										getDisputePhase(selectedDispute),
									) && (
										<Button
											variant="outline"
											onClick={() => openActionDialog("mediation")}
										>
											<Scale className="mr-2 h-4 w-4" />
											Start Mediation
										</Button>
									)}
									{getDisputePhase(selectedDispute) === "in_mediation" && (
										<>
											<Button
												variant="outline"
												onClick={() => openActionDialog("arbitration")}
											>
												<Gavel className="mr-2 h-4 w-4" />
												Escalate to Arbitration
											</Button>
											<Button onClick={() => openActionDialog("resolve")}>
												<CheckCircle className="mr-2 h-4 w-4" />
												Resolve Dispute
											</Button>
										</>
									)}
									{getDisputePhase(selectedDispute) === "in_arbitration" && (
										<Button onClick={() => openActionDialog("resolve")}>
											<CheckCircle className="mr-2 h-4 w-4" />
											Finalize Decision
										</Button>
									)}
								</div>
							)}
						</div>
					)}
				</DialogContent>
			</Dialog>

			<Dialog open={actionDialogOpen} onOpenChange={closeActionDialog}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>
							{actionType === "mediation" && "Start Mediation"}
							{actionType === "arbitration" && "Escalate to Arbitration"}
							{actionType === "resolve" && "Resolve Dispute"}
						</DialogTitle>
						<DialogDescription>
							{actionType === "mediation" &&
								"Record the mediation start and your recommendation for the parties."}
							{actionType === "arbitration" &&
								"Escalate this dispute to arbitration and store the supporting admin notes."}
							{actionType === "resolve" &&
								"Record the final admin resolution for this dispute."}
						</DialogDescription>
					</DialogHeader>

					<div className="space-y-2 py-4">
						<Label htmlFor="admin-dispute-notes">
							{actionType === "resolve"
								? "Resolution Notes"
								: actionType === "arbitration"
									? "Arbitration Notes"
									: "Mediation Recommendation"}
						</Label>
						<Textarea
							id="admin-dispute-notes"
							value={actionNotes}
							onChange={(event) => setActionNotes(event.target.value)}
							rows={6}
							placeholder="Enter the admin notes to store for this action."
							disabled={actionPending}
						/>
					</div>

					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => closeActionDialog(false)}
							disabled={actionPending}
						>
							Cancel
						</Button>
						<Button
							onClick={handleAction}
							disabled={actionPending || !actionNotes.trim()}
						>
							{actionPending ? "Saving..." : "Confirm"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
