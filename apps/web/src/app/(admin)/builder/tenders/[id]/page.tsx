"use client";
import { format } from "date-fns";
import {
	AlertTriangle,
	ArrowLeft,
	Calendar,
	Check,
	Clock,
	DollarSign,
	ExternalLink,
	Eye,
	FileCheck,
	FileText,
	ListOrdered,
	Loader2,
	MapPin,
	Shield,
	UserPlus,
	Users,
	X,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import ContractPdfViewerDialog from "@/components/contracts/ContractPdfViewerDialog";
import ShareableLinkGenerator from "@/components/invites/ShareableLinkGenerator";
import InviteTenderContactsDialog from "@/components/jobs/InviteTenderContactsDialog";
import SubcontractorProfileDialog from "@/components/profile/SubcontractorProfileDialog";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@/components/ui/accordion";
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
	Table,
	TableBody,
	TableCell,
	TableFooter,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useContractPreview } from "@/hooks/useContractPreview";
import { supabase } from "@/integrations/supabase/client";
import { calculateGST } from "@/lib/gst";
import { logger } from "@/lib/logger";
import {
	createNotification,
	getUserIdFromProfileId,
} from "@/lib/notifications";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";

const PRICING_LABELS: Record<string, string> = {
	lump_sum: "Lump Sum",
	cost_plus: "Cost Plus",
	schedule_of_rates: "Schedule of Rates",
	rough_budget: "Rough Budget Estimate",
	design_construct: "Design & Construct",
};

interface TenderResponse {
	id: string;
	subcontractor_id: string;
	rough_estimate: number | null;
	notes: string | null;
	total_amount: number | null;
	status: string;
	created_at: string;
	inclusions_accepted: boolean | null;
	additional_exclusions: string | null;
	assumptions: string | null;
	flagged_inconsistencies: string | null;
	subcontractor?: { full_name: string; company_name: string | null };
	line_items?: {
		id: string;
		item_name: string;
		quantity: number | null;
		uom: string | null;
		unit_cost: number;
		total: number;
		is_additional?: boolean;
	}[];
	is_gst_registered?: boolean;
}

interface ScopeItem {
	id: string;
	item_name: string;
	quantity: number | null;
	uom: string | null;
	description: string | null;
	order_index: number;
}

export default function TenderDetailPage() {
	const params = useParams();
	const id = typeof params?.id === "string" ? params.id : undefined;
	const { profile } = useAuth();
	const [tender, setTender] = useState<Record<string, unknown> | null>(null);
	const [responses, setResponses] = useState<TenderResponse[]>([]);
	const [scopeItems, setScopeItems] = useState<ScopeItem[]>([]);
	const [invitedSubs, setInvitedSubs] = useState<unknown[]>([]);
	const [loading, setLoading] = useState(true);
	const [selectedResponseId, setSelectedResponseId] = useState<string | null>(
		null,
	);
	const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
	const [profileDialogSubId, setProfileDialogSubId] = useState<string | null>(
		null,
	);
	const [contractDialogOpen, setContractDialogOpen] = useState(false);
	const [contractPdfUrl, setContractPdfUrl] = useState<string | null>(null);
	const [contractLoading, setContractLoading] = useState(false);
	const { fetchContractDraft } = useContractPreview();

	const fetchTender = useCallback(async () => {
		if (!id || !profile) return;
		try {
			const [tenderRes, responsesRes, invitesRes, scopeRes] = await Promise.all(
				[
					supabase
						.from("tenders")
						.select("*, project:builder_projects!tenders_project_id_fkey(name)")
						.eq("id", id)
						.single(),
					supabase
						.from("tender_responses")
						.select(
							"*, subcontractor:profiles!tender_responses_subcontractor_id_fkey(full_name, company_name)",
						)
						.eq("tender_id", id)
						.order("created_at", { ascending: false }),
					supabase
						.from("tender_invites")
						.select(
							"*, subcontractor:profiles!tender_invites_subcontractor_id_fkey(full_name, company_name)",
						)
						.eq("tender_id", id),
					supabase
						.from("tender_scope_items")
						.select("*")
						.eq("tender_id", id)
						.order("order_index"),
				],
			);
			if (tenderRes.error) throw tenderRes.error;
			setTender({
				...tenderRes.data,
				trade_types: tenderRes.data.trade_types as TradeType[],
			});
			setScopeItems((scopeRes.data || []) as ScopeItem[]);
			setInvitedSubs(invitesRes.data || []);
			const responsesData = responsesRes.data || [];
			const responsesWithItems: TenderResponse[] = [];
			for (const resp of responsesData as TenderResponse[]) {
				const [lineItemsRes, gstRes] = await Promise.all([
					supabase
						.from("tender_response_line_items")
						.select("*")
						.eq("response_id", resp.id)
						.order("order_index"),
					supabase
						.from("subcontractor_profiles")
						.select("is_gst_registered")
						.eq("profile_id", resp.subcontractor_id)
						.maybeSingle(),
				]);
				responsesWithItems.push({
					...resp,
					line_items: lineItemsRes.data || [],
					is_gst_registered: gstRes.data?.is_gst_registered ?? false,
				});
			}
			setResponses(responsesWithItems);
			if (responsesWithItems.length > 0) {
				setSelectedResponseId((prev) =>
					prev ? prev : responsesWithItems[0].id,
				);
			}
		} catch (error) {
			logger.error("Error fetching tender:", error);
			toast({
				title: "Error",
				description: "Failed to load tender",
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	}, [id, profile]);

	useEffect(() => {
		fetchTender();
	}, [fetchTender]);

	const handleAcceptDecline = async (
		responseId: string,
		action: "accepted" | "declined",
	) => {
		const updates: {
			status: string;
			accepted_at?: string;
			declined_at?: string;
		} = { status: action };
		if (action === "accepted") updates.accepted_at = new Date().toISOString();
		if (action === "declined") updates.declined_at = new Date().toISOString();
		const { error } = await supabase
			.from("tender_responses")
			.update(updates)
			.eq("id", responseId);
		if (error) {
			toast({
				title: "Error",
				description: `Failed to ${action === "accepted" ? "accept" : "decline"} response`,
				variant: "destructive",
			});
			return;
		}
		const response = responses.find((r) => r.id === responseId);
		if (response && tender) {
			const subUserId = await getUserIdFromProfileId(response.subcontractor_id);
			if (subUserId) {
				await createNotification({
					userId: subUserId,
					type: action === "accepted" ? "bid_accepted" : "bid_rejected",
					title:
						action === "accepted"
							? "Tender Quote Accepted! 🎉"
							: "Tender Quote Not Selected",
					message:
						action === "accepted"
							? `Your quote for "${tender.title}" has been accepted by the builder.`
							: `Your quote for "${tender.title}" was not selected by the builder.`,
					link: `/subcontractor/tenders/${id}`,
				});
			}
		}
		toast({ title: "Success", description: `Response ${action}` });
		fetchTender();
	};

	const handleCloseTender = async () => {
		if (!id) return;
		const { error } = await supabase
			.from("tenders")
			.update({ status: "closed" })
			.eq("id", id);
		if (error) {
			toast({
				title: "Error",
				description: "Failed to close tender",
				variant: "destructive",
			});
			return;
		}
		toast({ title: "Success", description: "Tender closed" });
		fetchTender();
	};

	const handlePreviewContract = async () => {
		if (!selectedResponse || !tender || !profile) return;
		const projectId = tender.project_id as string | null;
		if (!projectId) {
			toast({
				title: "Cannot preview",
				description: "This tender has no linked project.",
				variant: "destructive",
			});
			return;
		}
		setContractDialogOpen(true);
		setContractLoading(true);
		setContractPdfUrl(null);
		try {
			const { data: jobs } = await supabase
				.from("jobs")
				.select("id")
				.eq("project_id", projectId)
				.eq("builder_id", profile.id);
			const jobIds = (jobs ?? []).map((j) => j.id);
			if (jobIds.length === 0) {
				toast({
					title: "No job found",
					description:
						"Create a job from this project and get a bid to preview the contract.",
					variant: "destructive",
				});
				setContractDialogOpen(false);
				return;
			}
			const { data: bidRow } = await supabase
				.from("bids")
				.select("id, job_id")
				.eq("subcontractor_id", selectedResponse.subcontractor_id)
				.in("job_id", jobIds)
				.limit(1)
				.maybeSingle();
			if (!bidRow) {
				toast({
					title: "No bid found",
					description:
						"This subcontractor has no bid on a job in this project. Create a job and get their bid to preview the contract.",
					variant: "destructive",
				});
				setContractDialogOpen(false);
				return;
			}
			const res = await fetchContractDraft({
				jobId: bidRow.job_id,
				bid_id: bidRow.id,
			});
			setContractPdfUrl(`data:application/pdf;base64,${res.pdf_base64}`);
		} catch (err) {
			const msg =
				err instanceof Error ? err.message : "Failed to load contract preview";
			toast({ title: "Error", description: msg, variant: "destructive" });
			setContractDialogOpen(false);
		} finally {
			setContractLoading(false);
		}
	};

	const selectedResponse = responses.find((r) => r.id === selectedResponseId);

	if (loading) {
		return (
			<div className="flex items-center justify-center py-12">
				<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
			</div>
		);
	}

	if (!tender) {
		return (
			<div className="py-12 text-center">
				<p className="text-muted-foreground">Tender not found</p>
				<Link href="/builder/tenders">
					<Button variant="link">Back to Tenders</Button>
				</Link>
			</div>
		);
	}

	const statusBadge = (status: string) => {
		if (status === "accepted")
			return <Badge className="bg-green-600 text-white">Accepted</Badge>;
		if (status === "declined")
			return <Badge variant="destructive">Declined</Badge>;
		return <Badge variant="secondary">Pending</Badge>;
	};

	const tenderTitle = String(tender.title ?? "");
	const tenderStatus = String(tender.status ?? "");
	const tradeTypes = (tender.trade_types as TradeType[]) || [];

	return (
		<div className="mx-auto max-w-5xl space-y-6">
			<div className="flex items-center gap-4">
				<Link href="/builder/tenders">
					<Button variant="ghost" size="icon">
						<ArrowLeft className="h-5 w-5" />
					</Button>
				</Link>
				<div className="flex-1">
					<h1 className="font-bold text-2xl text-foreground">{tenderTitle}</h1>
					<div className="mt-1 flex flex-wrap items-center gap-3">
						<Badge variant={tenderStatus === "open" ? "default" : "secondary"}>
							{tenderStatus}
						</Badge>
						{tender.is_multi_trade ? (
							<span className="text-muted-foreground text-sm">Multi-trade</span>
						) : (
							<span className="text-muted-foreground text-sm">
								{tradeTypes.map((t) => TRADE_TYPE_LABELS[t] || t).join(", ")}
							</span>
						)}
						{tender.deadline && (
							<span className="inline-flex items-center gap-1 text-muted-foreground text-sm">
								<Calendar className="h-3 w-3" />
								Due {format(new Date(tender.deadline as string), "MMM d, yyyy")}
								{tender.deadline_time
									? ` at ${(tender.deadline_time as string).substring(0, 5)}`
									: ""}
							</span>
						)}
					</div>
				</div>
				{tenderStatus === "open" && (
					<Button variant="outline" onClick={handleCloseTender}>
						Close Tender
					</Button>
				)}
			</div>

			{tender.description && (
				<Card>
					<CardContent className="pt-6">
						<p className="whitespace-pre-wrap text-foreground">
							{tender.description as string}
						</p>
					</CardContent>
				</Card>
			)}

			{(tender.inclusions || tender.exclusions) && (
				<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
					{tender.inclusions && (
						<Card className="border-primary/20 bg-primary/5">
							<CardHeader className="pb-2">
								<CardTitle className="flex items-center gap-2 font-semibold text-primary text-sm">
									<Check className="h-4 w-4" /> Inclusions
								</CardTitle>
							</CardHeader>
							<CardContent>
								<p className="whitespace-pre-wrap text-sm">
									{tender.inclusions as string}
								</p>
							</CardContent>
						</Card>
					)}
					{tender.exclusions && (
						<Card className="border-destructive/30 bg-destructive/5">
							<CardHeader className="pb-2">
								<CardTitle className="flex items-center gap-2 font-semibold text-destructive text-sm">
									<X className="h-4 w-4" /> Exclusions
								</CardTitle>
							</CardHeader>
							<CardContent>
								<p className="whitespace-pre-wrap text-sm">
									{tender.exclusions as string}
								</p>
							</CardContent>
						</Card>
					)}
				</div>
			)}

			<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
				{tender.suburb && (
					<Card>
						<CardContent className="pt-6">
							<div className="mb-1 flex items-center gap-2 font-medium text-sm">
								<MapPin className="h-4 w-4" /> Location
							</div>
							<p className="text-muted-foreground text-sm">
								{tender.suburb as string}
								{tender.postcode ? ` ${tender.postcode}` : ""}
								{tender.state ? `, ${tender.state}` : ""}
							</p>
						</CardContent>
					</Card>
				)}
				{(tender.estimated_start_date || tender.estimated_duration) && (
					<Card>
						<CardContent className="pt-6">
							<div className="mb-1 flex items-center gap-2 font-medium text-sm">
								<Clock className="h-4 w-4" /> Timing
							</div>
							{tender.estimated_start_date && (
								<p className="text-muted-foreground text-sm">
									Start:{" "}
									{format(
										new Date(tender.estimated_start_date as string),
										"MMM d, yyyy",
									)}
								</p>
							)}
							{tender.estimated_duration && (
								<p className="text-muted-foreground text-sm">
									Duration: {tender.estimated_duration as string}
								</p>
							)}
						</CardContent>
					</Card>
				)}
				<Card>
					<CardContent className="pt-6">
						<div className="mb-1 flex items-center gap-2 font-medium text-sm">
							<DollarSign className="h-4 w-4" /> Pricing
						</div>
						<p className="text-muted-foreground text-sm">
							{PRICING_LABELS[tender.pricing_type as string] ||
								(tender.pricing_type as string)}
						</p>
						{tender.payment_terms && (
							<p className="text-muted-foreground text-sm">
								Payment: {tender.payment_terms} days
							</p>
						)}
					</CardContent>
				</Card>
				{(tender.site_visit_required || tender.nda_required) && (
					<Card>
						<CardContent className="pt-6">
							<div className="mb-1 flex items-center gap-2 font-medium text-sm">
								<Shield className="h-4 w-4" /> Requirements
							</div>
							{tender.site_visit_required && (
								<Badge variant="outline" className="mr-1 mb-1">
									Site Visit Required
								</Badge>
							)}
							{tender.nda_required && (
								<Badge variant="outline" className="mr-1 mb-1">
									NDA Required
								</Badge>
							)}
						</CardContent>
					</Card>
				)}
			</div>

			{scopeItems.length > 0 && (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-lg">
							<ListOrdered className="h-5 w-5" /> Scope of Work
						</CardTitle>
					</CardHeader>
					<CardContent>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead className="w-8">#</TableHead>
									<TableHead>Item</TableHead>
									<TableHead className="w-24">Qty</TableHead>
									<TableHead className="w-20">UOM</TableHead>
									<TableHead>Description</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{scopeItems.map((si, idx) => (
									<TableRow key={si.id}>
										<TableCell className="text-muted-foreground">
											{idx + 1}.
										</TableCell>
										<TableCell className="font-medium">
											{si.item_name}
										</TableCell>
										<TableCell>{si.quantity ?? "—"}</TableCell>
										<TableCell>{si.uom || "—"}</TableCell>
										<TableCell className="text-muted-foreground">
											{si.description || "—"}
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
					</CardContent>
				</Card>
			)}

			{tender.documents_visibility === "after_interest" && (
				<div className="flex items-center gap-2 rounded-lg bg-muted/50 p-3 text-muted-foreground text-sm">
					<Eye className="h-4 w-4" /> Documents are only visible to
					subcontractors after they express interest.
				</div>
			)}

			{((tender.plans as string[])?.length || 0) > 0 ||
			((tender.schedules as string[])?.length || 0) > 0 ? (
				<Card>
					<CardHeader>
						<CardTitle className="text-lg">Attached Documents</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3">
						{((tender.plans as string[]) || []).map(
							(url: string, i: number) => (
								<a
									key={`p-${i}`}
									href={url}
									target="_blank"
									rel="noopener noreferrer"
									className="flex items-center gap-2 text-primary text-sm hover:underline"
								>
									<FileText className="h-4 w-4" /> Plan {i + 1}{" "}
									<ExternalLink className="h-3 w-3" />
								</a>
							),
						)}
						{((tender.schedules as string[]) || []).map(
							(url: string, i: number) => (
								<a
									key={`s-${i}`}
									href={url}
									target="_blank"
									rel="noopener noreferrer"
									className="flex items-center gap-2 text-primary text-sm hover:underline"
								>
									<FileText className="h-4 w-4" /> Schedule {i + 1}{" "}
									<ExternalLink className="h-3 w-3" />
								</a>
							),
						)}
					</CardContent>
				</Card>
			) : null}

			{tenderStatus === "open" && (
				<Card>
					<CardHeader>
						<div className="flex items-center justify-between">
							<CardTitle className="flex items-center gap-2">
								<Users className="h-5 w-5" /> Invited Subcontractors (
								{invitedSubs.length})
							</CardTitle>
							<Button
								variant="outline"
								size="sm"
								onClick={() => setInviteDialogOpen(true)}
							>
								<UserPlus className="mr-2 h-4 w-4" /> Invite More
							</Button>
						</div>
					</CardHeader>
					{invitedSubs.length > 0 && (
						<CardContent>
							<div className="space-y-2">
								{invitedSubs.map((inv: unknown) => {
									const invRecord = inv as {
										id: string;
										subcontractor?: {
											full_name?: string;
											company_name?: string;
										};
									};
									return (
										<div
											key={invRecord.id}
											className="flex items-center gap-2 rounded-lg border p-2 text-sm"
										>
											<span className="font-medium">
												{invRecord.subcontractor?.full_name || "Unknown"}
											</span>
											{invRecord.subcontractor?.company_name && (
												<span className="text-muted-foreground">
													· {invRecord.subcontractor.company_name}
												</span>
											)}
										</div>
									);
								})}
							</div>
						</CardContent>
					)}
				</Card>
			)}

			{tenderStatus !== "open" && invitedSubs.length > 0 && (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<Users className="h-5 w-5" /> Invited ({invitedSubs.length})
						</CardTitle>
					</CardHeader>
					<CardContent>
						<div className="space-y-2">
							{invitedSubs.map((inv: unknown) => {
								const invRecord = inv as {
									id: string;
									subcontractor?: { full_name?: string; company_name?: string };
								};
								return (
									<div
										key={invRecord.id}
										className="flex items-center gap-2 rounded-lg border p-2 text-sm"
									>
										<span className="font-medium">
											{invRecord.subcontractor?.full_name || "Unknown"}
										</span>
										{invRecord.subcontractor?.company_name && (
											<span className="text-muted-foreground">
												· {invRecord.subcontractor.company_name}
											</span>
										)}
									</div>
								);
							})}
						</div>
					</CardContent>
				</Card>
			)}

			{tenderStatus === "open" && (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-lg">
							<ExternalLink className="h-5 w-5" /> Invite Off-Platform
							Subcontractors
						</CardTitle>
						<CardDescription>
							Share this link with subbies not yet on BuildMatch. They&apos;ll
							be prompted to sign up, and once approved they&apos;ll
							automatically get access to this tender.
						</CardDescription>
					</CardHeader>
					<CardContent>
						<ShareableLinkGenerator
							inviteType="tender"
							tenderId={tender.id as string}
						/>
					</CardContent>
				</Card>
			)}

			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<Users className="h-5 w-5" /> Responses ({responses.length})
					</CardTitle>
					<CardDescription>
						Click a response to view their line-item breakdown
					</CardDescription>
				</CardHeader>
				<CardContent>
					{responses.length === 0 ? (
						<p className="py-6 text-center text-muted-foreground">
							No responses yet. Share the invite link to get pricing.
						</p>
					) : (
						<div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
							<div className="space-y-1 lg:col-span-1 lg:border-r lg:pr-4">
								<Accordion
									type="single"
									collapsible
									defaultValue={responses[0]?.id}
								>
									{responses.map((r) => (
										<AccordionItem
											key={r.id}
											value={r.id}
											className="border-none"
										>
											<AccordionTrigger
												className="rounded-lg px-3 py-2 text-sm hover:bg-muted/50 data-[state=open]:bg-muted/50"
												onClick={() => setSelectedResponseId(r.id)}
											>
												<div className="flex w-full items-center justify-between pr-2">
													<div className="text-left">
														<button
															type="button"
															className="text-left font-medium hover:text-primary hover:underline"
															onClick={(e) => {
																e.stopPropagation();
																setProfileDialogSubId(r.subcontractor_id);
															}}
														>
															{r.subcontractor?.full_name || "Unknown"}
														</button>
														{r.subcontractor?.company_name && (
															<p className="text-muted-foreground text-xs">
																{r.subcontractor.company_name}
															</p>
														)}
													</div>
													<div className="flex items-center gap-2">
														{statusBadge(r.status)}
													</div>
												</div>
											</AccordionTrigger>
											<AccordionContent className="px-3 pb-2">
												<div className="space-y-1 text-sm">
													<p className="text-muted-foreground">
														Received:{" "}
														{format(new Date(r.created_at), "MMM d, yyyy")}
													</p>
													{(r.total_amount || r.rough_estimate) && (
														<p className="font-bold text-foreground">
															$
															{(
																r.total_amount ||
																r.rough_estimate ||
																0
															).toLocaleString("en-AU", {
																minimumFractionDigits: 2,
															})}
														</p>
													)}
												</div>
											</AccordionContent>
										</AccordionItem>
									))}
								</Accordion>
							</div>

							<div className="lg:col-span-2">
								{selectedResponse ? (
									<div className="space-y-4">
										<div className="flex items-center justify-between">
											<div>
												<button
													type="button"
													className="text-left font-bold text-lg hover:text-primary hover:underline"
													onClick={() =>
														setProfileDialogSubId(
															selectedResponse.subcontractor_id,
														)
													}
												>
													{selectedResponse.subcontractor?.full_name}
												</button>
												{selectedResponse.subcontractor?.company_name && (
													<p className="text-muted-foreground text-sm">
														{selectedResponse.subcontractor.company_name}
													</p>
												)}
											</div>
											<div className="flex items-center gap-2">
												{statusBadge(selectedResponse.status)}
												{selectedResponse.status === "pending" && (
													<>
														<Button
															size="sm"
															variant="outline"
															onClick={handlePreviewContract}
															title="Preview draft contract"
														>
															<FileCheck className="mr-1 h-4 w-4" /> Preview
															contract
														</Button>
														<Button
															size="sm"
															onClick={() =>
																handleAcceptDecline(
																	selectedResponse.id,
																	"accepted",
																)
															}
														>
															<Check className="mr-1 h-4 w-4" /> Accept
														</Button>
														<Button
															size="sm"
															variant="outline"
															onClick={() =>
																handleAcceptDecline(
																	selectedResponse.id,
																	"declined",
																)
															}
														>
															<X className="mr-1 h-4 w-4" /> Decline
														</Button>
													</>
												)}
											</div>
										</div>

										{selectedResponse.line_items &&
										selectedResponse.line_items.length > 0 ? (
											<div className="overflow-hidden rounded-lg border">
												<Table>
													<TableHeader>
														<TableRow>
															<TableHead className="w-8">#</TableHead>
															<TableHead>Item</TableHead>
															<TableHead className="w-24">Quantity</TableHead>
															<TableHead className="w-20">UOM</TableHead>
															<TableHead className="w-28 text-right">
																Cost (ex.)
															</TableHead>
															<TableHead className="w-28 text-right">
																Total (ex.)
															</TableHead>
														</TableRow>
													</TableHeader>
													<TableBody>
														{selectedResponse.line_items.map((li, idx) => (
															<TableRow
																key={li.id}
																className={
																	li.is_additional ? "bg-muted/30" : ""
																}
															>
																<TableCell className="text-muted-foreground">
																	{idx + 1}.
																</TableCell>
																<TableCell>
																	<span className="font-medium">
																		{li.item_name}
																	</span>
																	{li.is_additional && (
																		<Badge
																			variant="outline"
																			className="ml-2 text-xs"
																		>
																			Additional
																		</Badge>
																	)}
																</TableCell>
																<TableCell>
																	{li.quantity != null
																		? Number(li.quantity).toLocaleString()
																		: "—"}
																</TableCell>
																<TableCell>{li.uom || "—"}</TableCell>
																<TableCell className="text-right">
																	$
																	{Number(li.unit_cost).toLocaleString(
																		"en-AU",
																		{ minimumFractionDigits: 2 },
																	)}
																</TableCell>
																<TableCell className="text-right font-medium">
																	$
																	{Number(li.total).toLocaleString("en-AU", {
																		minimumFractionDigits: 2,
																	})}
																</TableCell>
															</TableRow>
														))}
													</TableBody>
													<TableFooter>
														{(() => {
															const baseAmount =
																selectedResponse.total_amount ||
																selectedResponse.rough_estimate ||
																0;
															const gst = calculateGST(
																baseAmount,
																false,
																selectedResponse.is_gst_registered ?? false,
															);
															return (
																<>
																	{gst.gstApplies && (
																		<>
																			<TableRow>
																				<TableCell
																					colSpan={5}
																					className="text-right text-muted-foreground"
																				>
																					Subtotal (ex. GST)
																				</TableCell>
																				<TableCell className="text-right text-muted-foreground">
																					$
																					{gst.exGst.toLocaleString("en-AU", {
																						minimumFractionDigits: 2,
																					})}
																				</TableCell>
																			</TableRow>
																			<TableRow>
																				<TableCell
																					colSpan={5}
																					className="text-right text-muted-foreground"
																				>
																					GST (10%)
																				</TableCell>
																				<TableCell className="text-right text-muted-foreground">
																					$
																					{gst.gstAmount.toLocaleString(
																						"en-AU",
																						{ minimumFractionDigits: 2 },
																					)}
																				</TableCell>
																			</TableRow>
																		</>
																	)}
																	<TableRow>
																		<TableCell
																			colSpan={5}
																			className="text-right font-bold"
																		>
																			{gst.gstApplies
																				? "Total (inc. GST)"
																				: "Total"}
																		</TableCell>
																		<TableCell className="text-right font-bold text-lg">
																			$
																			{gst.incGst.toLocaleString("en-AU", {
																				minimumFractionDigits: 2,
																			})}
																		</TableCell>
																	</TableRow>
																</>
															);
														})()}
													</TableFooter>
												</Table>
											</div>
										) : selectedResponse.rough_estimate ? (
											<div className="rounded-lg border p-4">
												<p className="text-muted-foreground text-sm">
													Rough Estimate
												</p>
												<p className="font-bold text-2xl">
													$
													{selectedResponse.rough_estimate.toLocaleString(
														"en-AU",
														{ minimumFractionDigits: 2 },
													)}
												</p>
											</div>
										) : null}

										{selectedResponse.inclusions_accepted !== null &&
											selectedResponse.inclusions_accepted !== undefined && (
												<div
													className={`flex items-center gap-2 rounded-lg border p-3 text-sm ${selectedResponse.inclusions_accepted ? "border-primary/20 bg-primary/5 text-primary" : "border-destructive/30 bg-destructive/5 text-destructive"}`}
												>
													{selectedResponse.inclusions_accepted ? (
														<Check className="h-4 w-4" />
													) : (
														<X className="h-4 w-4" />
													)}
													{selectedResponse.inclusions_accepted
														? "Confirmed inclusions"
														: "Did not confirm inclusions"}
												</div>
											)}
										{selectedResponse.additional_exclusions && (
											<div className="rounded-lg border p-4">
												<p className="mb-1 font-medium text-sm">
													Additional Exclusions
												</p>
												<p className="whitespace-pre-wrap text-muted-foreground text-sm">
													{selectedResponse.additional_exclusions}
												</p>
											</div>
										)}
										{selectedResponse.assumptions && (
											<div className="rounded-lg border p-4">
												<p className="mb-1 font-medium text-sm">Assumptions</p>
												<p className="whitespace-pre-wrap text-muted-foreground text-sm">
													{selectedResponse.assumptions}
												</p>
											</div>
										)}
										{selectedResponse.flagged_inconsistencies && (
											<div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4">
												<p className="mb-1 flex items-center gap-2 font-medium text-amber-700 text-sm dark:text-amber-400">
													<AlertTriangle className="h-4 w-4" /> Flagged
													Inconsistencies / Queries
												</p>
												<p className="whitespace-pre-wrap text-muted-foreground text-sm">
													{selectedResponse.flagged_inconsistencies}
												</p>
											</div>
										)}
										{selectedResponse.notes && (
											<div className="rounded-lg border p-4">
												<p className="mb-1 font-medium text-sm">
													General Notes
												</p>
												<p className="whitespace-pre-wrap text-muted-foreground text-sm">
													{selectedResponse.notes}
												</p>
											</div>
										)}
									</div>
								) : (
									<p className="py-8 text-center text-muted-foreground">
										Select a response to view details
									</p>
								)}
							</div>
						</div>
					)}
				</CardContent>
			</Card>

			{tender && profile && (
				<InviteTenderContactsDialog
					open={inviteDialogOpen}
					onOpenChange={setInviteDialogOpen}
					tenderId={tender.id as string}
					tenderTitle={tenderTitle}
					builderId={profile.id}
					onSuccess={fetchTender}
				/>
			)}

			<SubcontractorProfileDialog
				profileId={profileDialogSubId}
				open={!!profileDialogSubId}
				onOpenChange={(open) => {
					if (!open) setProfileDialogSubId(null);
				}}
				accessLevel="full"
			/>

			<ContractPdfViewerDialog
				open={contractDialogOpen}
				onOpenChange={setContractDialogOpen}
				pdfUrl={contractPdfUrl}
				title="Draft Contract Preview"
				loading={contractLoading}
			/>
		</div>
	);
}
