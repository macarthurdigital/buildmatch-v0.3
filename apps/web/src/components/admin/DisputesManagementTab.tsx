"use client";

import { format, formatDistanceToNow, isPast } from "date-fns";
import {
	AlertCircle,
	CheckCircle,
	Clock,
	ExternalLink,
	Eye,
	FileText,
	Gavel,
	Image,
	MessageSquare,
	Scale,
	User,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { DisputeDetails } from "@/components/disputes/types";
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
import { supabase } from "@/integrations/supabase/client";

// Use DisputeDetails directly since it now includes evidence fields
type DisputeWithEvidence = DisputeDetails;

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

const phaseConfig: Record<
	DisputePhase,
	{
		label: string;
		variant: "secondary" | "default" | "destructive" | "outline";
	}
> = {
	awaiting_response: { label: "Awaiting Response", variant: "secondary" },
	expired: { label: "Response Expired", variant: "destructive" },
	in_mediation: { label: "In Mediation", variant: "default" },
	in_arbitration: { label: "In Arbitration", variant: "default" },
	resolved: { label: "Resolved", variant: "outline" },
};

export default function DisputesManagementTab() {
	const [disputes, setDisputes] = useState<DisputeWithEvidence[]>([]);
	const [loading, setLoading] = useState(true);
	const [selectedDispute, setSelectedDispute] =
		useState<DisputeWithEvidence | null>(null);
	const [detailDialogOpen, setDetailDialogOpen] = useState(false);
	const [actionDialogOpen, setActionDialogOpen] = useState(false);
	const [actionType, setActionType] = useState<
		"mediation" | "arbitration" | "resolve" | null
	>(null);
	const [actionNotes, setActionNotes] = useState("");
	const [processing, setProcessing] = useState(false);

	const fetchDisputes = async () => {
		try {
			const { data, error } = await supabase
				.from("job_issues")
				.select(`
          *,
          reporter:profiles!job_issues_reporter_id_fkey(full_name, company_name),
          reported_party:profiles!job_issues_reported_party_id_fkey(full_name, company_name)
        `)
				.order("created_at", { ascending: false });

			if (error) throw error;
			setDisputes((data || []) as unknown as DisputeWithEvidence[]);
		} catch (error) {
			console.error("Error fetching disputes:", error);
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		fetchDisputes();
	}, []);

	const handleAction = async () => {
		if (!selectedDispute || !actionType) return;

		setProcessing(true);
		try {
			const updateData: Record<string, any> = {};

			if (actionType === "mediation") {
				updateData.mediation_started_at = new Date().toISOString();
				updateData.status = "in_mediation";
			} else if (actionType === "arbitration") {
				updateData.arbitration_started_at = new Date().toISOString();
				updateData.status = "in_arbitration";
			} else if (actionType === "resolve") {
				updateData.resolved_at = new Date().toISOString();
				updateData.resolution = actionNotes;
				updateData.status = "resolved";

				// If there's a mediation in progress, complete it
				if (
					selectedDispute.mediation_started_at &&
					!selectedDispute.mediation_completed_at
				) {
					updateData.mediation_completed_at = new Date().toISOString();
					updateData.mediation_recommendation = actionNotes;
				}

				// If there's arbitration in progress, complete it
				if (
					selectedDispute.arbitration_started_at &&
					!selectedDispute.arbitration_completed_at
				) {
					updateData.arbitration_completed_at = new Date().toISOString();
					updateData.arbitration_decision = actionNotes;
				}
			}

			const { error } = await supabase
				.from("job_issues")
				.update(updateData)
				.eq("id", selectedDispute.id);

			if (error) throw error;

			toast.success(
				`Dispute ${actionType === "resolve" ? "resolved" : "moved to " + actionType}`,
			);
			setActionDialogOpen(false);
			setDetailDialogOpen(false);
			setSelectedDispute(null);
			setActionType(null);
			setActionNotes("");
			fetchDisputes();
		} catch (error) {
			console.error("Error updating dispute:", error);
			toast.error("Failed to update dispute");
		} finally {
			setProcessing(false);
		}
	};

	const openDetailDialog = (dispute: DisputeWithEvidence) => {
		setSelectedDispute(dispute);
		setDetailDialogOpen(true);
	};

	const openActionDialog = (type: "mediation" | "arbitration" | "resolve") => {
		setActionType(type);
		setActionDialogOpen(true);
	};

	const getFileIcon = (url: string) => {
		const ext = url.split(".").pop()?.toLowerCase();
		if (["jpg", "jpeg", "png", "gif", "webp"].includes(ext || "")) {
			return <Image className="h-3 w-3" />;
		}
		return <FileText className="h-3 w-3" />;
	};

	const activeDisputes = disputes.filter((d) => d.status !== "resolved");
	const resolvedDisputes = disputes.filter((d) => d.status === "resolved");

	if (loading) {
		return <div className="p-4">Loading disputes...</div>;
	}

	return (
		<div className="space-y-6">
			{/* Summary Cards */}
			<div className="grid grid-cols-4 gap-4">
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
								disputes.filter(
									(d) => getDisputePhase(d) === "awaiting_response",
								).length
							}
						</p>
						<p className="text-muted-foreground text-sm">Awaiting Response</p>
					</CardContent>
				</Card>
				<Card>
					<CardContent className="p-4 text-center">
						<p className="font-bold text-2xl text-blue-600">
							{
								disputes.filter((d) => getDisputePhase(d) === "in_mediation")
									.length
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

			{/* Active Disputes Table */}
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<AlertCircle className="h-5 w-5 text-orange-500" />
						Active Disputes
					</CardTitle>
					<CardDescription>
						Click "View Details" to see full evidence from both parties and take
						action
					</CardDescription>
				</CardHeader>
				<CardContent>
					{activeDisputes.length === 0 ? (
						<p className="py-8 text-center text-muted-foreground">
							No active disputes
						</p>
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Title</TableHead>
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
									const hasReporterEvidence =
										(dispute.evidence_urls?.length || 0) > 0;
									const hasResponseEvidence =
										(dispute.response_evidence_urls?.length || 0) > 0;

									return (
										<TableRow key={dispute.id}>
											<TableCell className="max-w-[200px] truncate font-medium">
												{dispute.title}
											</TableCell>
											<TableCell>
												{dispute.reporter?.full_name || "Unknown"}
											</TableCell>
											<TableCell>
												{dispute.reported_party?.full_name || "Unknown"}
											</TableCell>
											<TableCell>
												<Badge variant={config.variant}>{config.label}</Badge>
											</TableCell>
											<TableCell>
												<div className="flex gap-1">
													{hasReporterEvidence && (
														<Badge variant="outline" className="text-xs">
															<FileText className="mr-1 h-3 w-3" />
															{dispute.evidence_urls?.length}
														</Badge>
													)}
													{hasResponseEvidence && (
														<Badge
															variant="outline"
															className="bg-blue-50 text-xs dark:bg-blue-950"
														>
															<MessageSquare className="mr-1 h-3 w-3" />
															{dispute.response_evidence_urls?.length}
														</Badge>
													)}
													{!hasReporterEvidence && !hasResponseEvidence && (
														<span className="text-muted-foreground text-xs">
															None
														</span>
													)}
												</div>
											</TableCell>
											<TableCell>
												<Button
													size="sm"
													variant="outline"
													onClick={() => openDetailDialog(dispute)}
												>
													<Eye className="mr-1 h-3 w-3" />
													View Details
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

			{/* Resolved Disputes */}
			{resolvedDisputes.length > 0 && (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<CheckCircle className="h-5 w-5 text-green-500" />
							Resolved Disputes
						</CardTitle>
					</CardHeader>
					<CardContent>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Title</TableHead>
									<TableHead>Reporter</TableHead>
									<TableHead>Resolved</TableHead>
									<TableHead>Resolution</TableHead>
									<TableHead>Actions</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{resolvedDisputes.slice(0, 10).map((dispute) => (
									<TableRow key={dispute.id}>
										<TableCell className="max-w-[200px] truncate font-medium">
											{dispute.title}
										</TableCell>
										<TableCell>
											{dispute.reporter?.full_name || "Unknown"}
										</TableCell>
										<TableCell>
											{dispute.resolved_at
												? formatDistanceToNow(new Date(dispute.resolved_at), {
														addSuffix: true,
													})
												: "-"}
										</TableCell>
										<TableCell className="max-w-[300px] truncate">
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
					</CardContent>
				</Card>
			)}

			{/* Detail Dialog with Evidence */}
			<Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
				<DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
					<DialogHeader>
						<DialogTitle>Dispute Details</DialogTitle>
						<DialogDescription>
							Review all evidence from both parties before making a decision
						</DialogDescription>
					</DialogHeader>

					{selectedDispute && (
						<div className="space-y-6 py-4">
							{/* Status & Timeline */}
							<div className="flex items-center justify-between">
								<Badge
									variant={
										phaseConfig[getDisputePhase(selectedDispute)].variant
									}
									className="text-sm"
								>
									{phaseConfig[getDisputePhase(selectedDispute)].label}
								</Badge>
								<span className="text-muted-foreground text-xs">
									Filed{" "}
									{formatDistanceToNow(new Date(selectedDispute.created_at), {
										addSuffix: true,
									})}
								</span>
							</div>

							{/* Title */}
							<div>
								<h3 className="font-semibold text-lg">
									{selectedDispute.title}
								</h3>
								<p className="mt-1 text-muted-foreground text-sm">
									Type:{" "}
									{selectedDispute.dispute_type === "hourly"
										? "Hourly Contract"
										: "Fixed Price"}{" "}
									• Deadline:{" "}
									{selectedDispute.response_deadline
										? format(
												new Date(selectedDispute.response_deadline),
												"dd MMM yyyy",
											)
										: "N/A"}
								</p>
							</div>

							<Tabs defaultValue="reporter" className="w-full">
								<TabsList className="grid w-full grid-cols-2">
									<TabsTrigger
										value="reporter"
										className="flex items-center gap-2"
									>
										<User className="h-4 w-4" />
										Reporter ({selectedDispute.reporter?.full_name})
									</TabsTrigger>
									<TabsTrigger
										value="response"
										className="flex items-center gap-2"
									>
										<MessageSquare className="h-4 w-4" />
										Response (
										{selectedDispute.reported_party?.full_name || "Pending"})
									</TabsTrigger>
								</TabsList>

								{/* Reporter's Side */}
								<TabsContent value="reporter" className="mt-4 space-y-4">
									<div className="rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-950">
										<h4 className="mb-2 font-medium text-red-800 dark:text-red-200">
											Issue Description
										</h4>
										<p className="whitespace-pre-wrap text-red-700 text-sm dark:text-red-300">
											{selectedDispute.description}
										</p>
									</div>

									{/* Reporter's Evidence */}
									{selectedDispute.evidence_urls &&
									selectedDispute.evidence_urls.length > 0 ? (
										<div>
											<Label className="font-medium text-sm">
												Supporting Evidence (
												{selectedDispute.evidence_urls.length} files)
											</Label>
											<div className="mt-2 grid grid-cols-2 gap-2">
												{selectedDispute.evidence_urls.map((url, idx) => (
													<a
														key={idx}
														href={url}
														target="_blank"
														rel="noopener noreferrer"
														className="flex items-center gap-2 rounded-lg border bg-muted/50 p-3 transition-colors hover:bg-muted"
													>
														{getFileIcon(url)}
														<span className="flex-1 truncate text-sm">
															Document {idx + 1}
														</span>
														<ExternalLink className="h-4 w-4 text-muted-foreground" />
													</a>
												))}
											</div>
										</div>
									) : (
										<p className="text-muted-foreground text-sm italic">
											No evidence files uploaded by reporter
										</p>
									)}
								</TabsContent>

								{/* Response Side */}
								<TabsContent value="response" className="mt-4 space-y-4">
									{selectedDispute.responded_at ? (
										<>
											<div
												className={`rounded-lg border p-4 ${
													selectedDispute.response_type === "accepted"
														? "border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950"
														: "border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950"
												}`}
											>
												<div className="mb-2 flex items-center gap-2">
													{selectedDispute.response_type === "accepted" ? (
														<CheckCircle className="h-4 w-4 text-green-600" />
													) : (
														<Scale className="h-4 w-4 text-blue-600" />
													)}
													<span
														className={`font-medium ${
															selectedDispute.response_type === "accepted"
																? "text-green-800 dark:text-green-200"
																: "text-blue-800 dark:text-blue-200"
														}`}
													>
														{selectedDispute.response_type === "accepted"
															? "Dispute Accepted"
															: "Dispute Declined"}
													</span>
													<span className="ml-auto text-muted-foreground text-xs">
														{formatDistanceToNow(
															new Date(selectedDispute.responded_at),
															{ addSuffix: true },
														)}
													</span>
												</div>
												{selectedDispute.response_notes && (
													<p className="whitespace-pre-wrap text-sm">
														{selectedDispute.response_notes}
													</p>
												)}
											</div>

											{/* Response Evidence */}
											{selectedDispute.response_evidence_urls &&
											selectedDispute.response_evidence_urls.length > 0 ? (
												<div>
													<Label className="font-medium text-sm">
														Response Evidence (
														{selectedDispute.response_evidence_urls.length}{" "}
														files)
													</Label>
													<div className="mt-2 grid grid-cols-2 gap-2">
														{selectedDispute.response_evidence_urls.map(
															(url, idx) => (
																<a
																	key={idx}
																	href={url}
																	target="_blank"
																	rel="noopener noreferrer"
																	className="flex items-center gap-2 rounded-lg border bg-muted/50 p-3 transition-colors hover:bg-muted"
																>
																	{getFileIcon(url)}
																	<span className="flex-1 truncate text-sm">
																		Document {idx + 1}
																	</span>
																	<ExternalLink className="h-4 w-4 text-muted-foreground" />
																</a>
															),
														)}
													</div>
												</div>
											) : (
												<p className="text-muted-foreground text-sm italic">
													No evidence files uploaded in response
												</p>
											)}
										</>
									) : (
										<div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-center dark:border-amber-800 dark:bg-amber-950">
											<Clock className="mx-auto mb-2 h-8 w-8 text-amber-600" />
											<p className="font-medium text-amber-800 dark:text-amber-200">
												Awaiting Response
											</p>
											<p className="mt-1 text-amber-700 text-sm dark:text-amber-300">
												{selectedDispute.response_deadline
													? isPast(new Date(selectedDispute.response_deadline))
														? "Response deadline has passed"
														: `Deadline: ${format(new Date(selectedDispute.response_deadline), "dd MMM yyyy")}`
													: "No deadline set"}
											</p>
										</div>
									)}
								</TabsContent>
							</Tabs>

							{/* Mediation/Arbitration Status */}
							{selectedDispute.mediation_recommendation && (
								<div className="rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-950">
									<h4 className="mb-2 flex items-center gap-2 font-medium text-blue-800 dark:text-blue-200">
										<Scale className="h-4 w-4" />
										Mediation Recommendation
									</h4>
									<p className="text-blue-700 text-sm dark:text-blue-300">
										{selectedDispute.mediation_recommendation}
									</p>
								</div>
							)}

							{selectedDispute.arbitration_decision && (
								<div className="rounded-lg border border-purple-200 bg-purple-50 p-4 dark:border-purple-800 dark:bg-purple-950">
									<h4 className="mb-2 flex items-center gap-2 font-medium text-purple-800 dark:text-purple-200">
										<Gavel className="h-4 w-4" />
										Arbitration Decision
									</h4>
									<p className="text-purple-700 text-sm dark:text-purple-300">
										{selectedDispute.arbitration_decision}
									</p>
								</div>
							)}

							{selectedDispute.resolution && (
								<div className="rounded-lg border border-green-200 bg-green-50 p-4 dark:border-green-800 dark:bg-green-950">
									<h4 className="mb-2 flex items-center gap-2 font-medium text-green-800 dark:text-green-200">
										<CheckCircle className="h-4 w-4" />
										Final Resolution
									</h4>
									<p className="text-green-700 text-sm dark:text-green-300">
										{selectedDispute.resolution}
									</p>
								</div>
							)}

							{/* Action Buttons */}
							{getDisputePhase(selectedDispute) !== "resolved" && (
								<div className="flex justify-end gap-2 border-t pt-4">
									{(getDisputePhase(selectedDispute) === "awaiting_response" ||
										getDisputePhase(selectedDispute) === "expired") && (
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

			{/* Action Dialog */}
			<Dialog open={actionDialogOpen} onOpenChange={setActionDialogOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>
							{actionType === "mediation" && "Start Mediation"}
							{actionType === "arbitration" && "Escalate to Arbitration"}
							{actionType === "resolve" && "Resolve Dispute"}
						</DialogTitle>
						<DialogDescription>
							{actionType === "mediation" &&
								"Begin the mediation process. Review evidence and provide a recommendation."}
							{actionType === "arbitration" &&
								"Escalate this dispute to binding arbitration. This requires a fee from the parties."}
							{actionType === "resolve" &&
								"Provide the final resolution based on your review of all evidence."}
						</DialogDescription>
					</DialogHeader>

					<div className="space-y-4 py-4">
						<div className="space-y-2">
							<Label htmlFor="notes">
								{actionType === "resolve"
									? "Final Resolution *"
									: actionType === "mediation"
										? "Mediation Notes / Recommendation *"
										: "Arbitration Notes"}
							</Label>
							<Textarea
								id="notes"
								value={actionNotes}
								onChange={(e) => setActionNotes(e.target.value)}
								placeholder={
									actionType === "mediation"
										? "Based on the evidence provided, my recommendation is..."
										: actionType === "arbitration"
											? "Notes for arbitration proceedings..."
											: "The final decision is... The following actions will be taken..."
								}
								rows={5}
							/>
						</div>
					</div>

					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setActionDialogOpen(false)}
							disabled={processing}
						>
							Cancel
						</Button>
						<Button
							onClick={handleAction}
							disabled={processing || !actionNotes.trim()}
						>
							{processing ? "Processing..." : "Confirm"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
