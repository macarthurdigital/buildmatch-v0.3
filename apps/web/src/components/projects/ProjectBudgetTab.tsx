"use client";

import {
	ChevronDown,
	ChevronRight,
	DollarSign,
	FolderPlus,
	History,
	Link as LinkIcon,
	Pencil,
	Plus,
	Trash2,
	TrendingDown,
	TrendingUp,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

interface BudgetCategory {
	id: string;
	project_id: string;
	name: string;
	sort_order: number;
}

interface BudgetItem {
	id: string;
	category_id: string;
	project_id: string;
	cost_code: string;
	description: string;
	budgeted_amount: number;
	notes: string | null;
	sort_order: number;
}

interface BudgetModification {
	id: string;
	item_id: string;
	previous_amount: number;
	new_amount: number;
	reason: string | null;
	created_at: string;
}

interface CostRecord {
	id: string;
	source: "invoice" | "milestone" | "timesheet";
	description: string;
	amount: number;
	budget_item_id: string | null;
	date: string;
}

interface JobBudgetMapping {
	id: string;
	title: string;
	trade_type: string;
	default_budget_item_id: string | null;
}

interface Props {
	projectId: string;
	jobs: { id: string; title: string }[];
	projectBudget?: number | null;
}

export default function ProjectBudgetTab({
	projectId,
	jobs,
	projectBudget,
}: Props) {
	const { profile } = useAuth();
	const [categories, setCategories] = useState<BudgetCategory[]>([]);
	const [items, setItems] = useState<BudgetItem[]>([]);
	const [modifications, setModifications] = useState<BudgetModification[]>([]);
	const [costRecords, setCostRecords] = useState<CostRecord[]>([]);
	const [jobMappings, setJobMappings] = useState<JobBudgetMapping[]>([]);
	const [rpcActuals, setRpcActuals] = useState<{
		invoice: number;
		milestone: number;
		timesheet: number;
	} | null>(null);
	const [loading, setLoading] = useState(true);
	const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
		new Set(),
	);

	// Dialogs
	const [categoryDialog, setCategoryDialog] = useState<{
		open: boolean;
		editing?: BudgetCategory;
	}>({ open: false });
	const [itemDialog, setItemDialog] = useState<{
		open: boolean;
		categoryId?: string;
		editing?: BudgetItem;
	}>({ open: false });
	const [modifyDialog, setModifyDialog] = useState<{
		open: boolean;
		item?: BudgetItem;
	}>({ open: false });
	const [historyDialog, setHistoryDialog] = useState<{
		open: boolean;
		itemId?: string;
		itemDesc?: string;
	}>({ open: false });
	const [linkDialog, setLinkDialog] = useState<{
		open: boolean;
		cost?: CostRecord;
	}>({ open: false });
	const [showJobMappings, setShowJobMappings] = useState(false);

	// Form state
	const [categoryName, setCategoryName] = useState("");
	const [itemForm, setItemForm] = useState({
		cost_code: "",
		description: "",
		budgeted_amount: "",
		notes: "",
	});
	const [modifyForm, setModifyForm] = useState({ new_amount: "", reason: "" });
	const [linkItemId, setLinkItemId] = useState<string>("");
	const [saving, setSaving] = useState(false);

	const BATCH_SIZE = 50;

	const fetchData = useCallback(async () => {
		try {
			const [catRes, itemRes, modRes] = await Promise.all([
				supabase
					.from("project_budget_categories")
					.select("*")
					.eq("project_id", projectId)
					.order("sort_order"),
				supabase
					.from("project_budget_items")
					.select("*")
					.eq("project_id", projectId)
					.order("sort_order"),
				supabase
					.from("project_budget_modifications")
					.select("*")
					.eq("project_id", projectId)
					.order("created_at", { ascending: false })
					.limit(5000),
			]);

			if (catRes.error) throw catRes.error;
			if (itemRes.error) throw itemRes.error;
			if (modRes.error) throw modRes.error;

			setCategories(catRes.data as BudgetCategory[]);
			setItems(itemRes.data as BudgetItem[]);
			setModifications(modRes.data as BudgetModification[]);

			if (catRes.data.length > 0 && expandedCategories.size === 0) {
				setExpandedCategories(new Set(catRes.data.map((c: any) => c.id)));
			}

			// Fetch all cost records from multiple sources
			const jobIds = jobs.map((j) => j.id);
			const records: CostRecord[] = [];

			// Invoices (project-scoped, no job batching needed)
			const { data: invoices, error: invErr } = await supabase
				.from("project_invoices")
				.select(
					"id, description, amount, budget_item_id, invoice_date, file_url",
				)
				.eq("project_id", projectId)
				.limit(5000);
			if (invErr) logger.error("Error fetching invoices for budget:", invErr);
			// Filter out auto-generated milestone invoices to avoid double-counting
			// These are created by the auto_create_project_invoice_on_milestone_paid trigger
			const manualInvoices = (invoices || []).filter(
				(inv: any) =>
					!(
						inv.description?.startsWith("Milestone: ") &&
						inv.file_url === "auto-generated"
					),
			);
			manualInvoices.forEach((inv: any) => {
				records.push({
					id: inv.id,
					source: "invoice",
					description: inv.description,
					amount: Number(inv.amount),
					budget_item_id: inv.budget_item_id,
					date: inv.invoice_date,
				});
			});

			if (jobIds.length > 0) {
				// Batch job IDs into chunks of BATCH_SIZE to avoid query limits
				const chunks: string[][] = [];
				for (let i = 0; i < jobIds.length; i += BATCH_SIZE) {
					chunks.push(jobIds.slice(i, i + BATCH_SIZE));
				}

				// Milestones — batched
				const allMilestones: any[] = [];
				for (const chunk of chunks) {
					const { data, error } = await supabase
						.from("job_milestones")
						.select(
							"id, title, amount, status, budget_item_id, created_at, job_id",
						)
						.in("job_id", chunk)
						.eq("status", "paid")
						.limit(5000);
					if (error) logger.error("Error fetching milestones batch:", error);
					if (data) allMilestones.push(...data);
				}
				allMilestones.forEach((m: any) => {
					const jobTitle = jobs.find((j) => j.id === m.job_id)?.title || "";
					records.push({
						id: m.id,
						source: "milestone",
						description: `${jobTitle} – ${m.title}`,
						amount: Number(m.amount),
						budget_item_id: m.budget_item_id,
						date: m.created_at,
					});
				});

				// Time logs — batched
				const allTimeLogs: any[] = [];
				for (const chunk of chunks) {
					const { data, error } = await supabase
						.from("time_logs")
						.select(
							"id, total_amount, status, budget_item_id, work_date, job_id",
						)
						.in("job_id", chunk)
						.eq("status", "approved")
						.limit(5000);
					if (error) logger.error("Error fetching time logs batch:", error);
					if (data) allTimeLogs.push(...data);
				}
				allTimeLogs.forEach((tl: any) => {
					const jobTitle = jobs.find((j) => j.id === tl.job_id)?.title || "";
					records.push({
						id: tl.id,
						source: "timesheet",
						description: `${jobTitle} – Timesheet`,
						amount: Number(tl.total_amount || 0),
						budget_item_id: tl.budget_item_id,
						date: tl.work_date,
					});
				});
			}

			setCostRecords(records);

			// Fetch accurate totals via RPC (bypasses row limits)
			const { data: rpcData, error: rpcErr } = await supabase.rpc(
				"get_project_budget_actuals",
				{ p_project_id: projectId },
			);
			if (!rpcErr && rpcData && rpcData.length > 0) {
				setRpcActuals({
					invoice: Number(rpcData[0].invoice_total) || 0,
					milestone: Number(rpcData[0].milestone_total) || 0,
					timesheet: Number(rpcData[0].timesheet_total) || 0,
				});
			}

			// Fetch job-budget mappings — batched
			if (jobIds.length > 0) {
				const chunks: string[][] = [];
				for (let i = 0; i < jobIds.length; i += BATCH_SIZE) {
					chunks.push(jobIds.slice(i, i + BATCH_SIZE));
				}
				const allJobs: any[] = [];
				for (const chunk of chunks) {
					const { data, error } = await supabase
						.from("jobs")
						.select("id, title, trade_type, default_budget_item_id")
						.in("id", chunk);
					if (error) logger.error("Error fetching job mappings batch:", error);
					if (data) allJobs.push(...data);
				}
				setJobMappings(allJobs as unknown as JobBudgetMapping[]);
			}
		} catch (err) {
			logger.error("Error fetching budget data:", err);
		} finally {
			setLoading(false);
		}
	}, [projectId, jobs]);

	useEffect(() => {
		fetchData();
	}, [fetchData]);

	// Computed — use RPC totals for accuracy, fall back to client-side
	const totalAllocated = items.reduce(
		(s, i) => s + Number(i.budgeted_amount),
		0,
	);
	const totalActuals = rpcActuals
		? rpcActuals.invoice + rpcActuals.milestone + rpcActuals.timesheet
		: costRecords.reduce((s, r) => s + r.amount, 0);
	const unlinkedCosts = costRecords.filter((r) => !r.budget_item_id);
	const linkedCosts = costRecords.filter((r) => r.budget_item_id);
	// Use project-level budget if set, otherwise fall back to line items total
	const totalBudget =
		projectBudget != null && projectBudget > 0 ? projectBudget : totalAllocated;
	const variance = totalBudget - totalActuals;
	const spentPct =
		totalBudget > 0 ? Math.min((totalActuals / totalBudget) * 100, 100) : 0;

	const getItemActual = (itemId: string) =>
		linkedCosts
			.filter((c) => c.budget_item_id === itemId)
			.reduce((s, c) => s + c.amount, 0);

	const getCategoryActual = (catId: string) => {
		const catItemIds = items
			.filter((i) => i.category_id === catId)
			.map((i) => i.id);
		return linkedCosts
			.filter((c) => catItemIds.includes(c.budget_item_id!))
			.reduce((s, c) => s + c.amount, 0);
	};

	const toggleCategory = (id: string) => {
		setExpandedCategories((prev) => {
			const next = new Set(prev);
			next.has(id) ? next.delete(id) : next.add(id);
			return next;
		});
	};

	// CRUD: Category
	const saveCategory = async () => {
		if (!categoryName.trim()) return;
		setSaving(true);
		try {
			if (categoryDialog.editing) {
				const { error } = await supabase
					.from("project_budget_categories")
					.update({ name: categoryName.trim() })
					.eq("id", categoryDialog.editing.id);
				if (error) throw error;
			} else {
				const { error } = await supabase
					.from("project_budget_categories")
					.insert({
						project_id: projectId,
						name: categoryName.trim(),
						sort_order: categories.length,
					});
				if (error) throw error;
			}
			setCategoryDialog({ open: false });
			setCategoryName("");
			toast.success(
				categoryDialog.editing ? "Category updated" : "Category added",
			);
			fetchData();
		} catch {
			toast.error("Failed to save category");
		} finally {
			setSaving(false);
		}
	};

	const deleteCategory = async (id: string) => {
		const hasItems = items.some((i) => i.category_id === id);
		if (hasItems) {
			toast.error("Remove all line items first");
			return;
		}
		try {
			const { error } = await supabase
				.from("project_budget_categories")
				.delete()
				.eq("id", id);
			if (error) throw error;
			toast.success("Category deleted");
			fetchData();
		} catch {
			toast.error("Failed to delete");
		}
	};

	// CRUD: Item
	const saveItem = async () => {
		if (!itemForm.description.trim()) return;
		setSaving(true);
		try {
			const payload = {
				cost_code: itemForm.cost_code.trim(),
				description: itemForm.description.trim(),
				budgeted_amount: Number.parseFloat(itemForm.budgeted_amount) || 0,
				notes: itemForm.notes || null,
			};
			if (itemDialog.editing) {
				const { error } = await supabase
					.from("project_budget_items")
					.update(payload)
					.eq("id", itemDialog.editing.id);
				if (error) throw error;
			} else {
				const catItems = items.filter(
					(i) => i.category_id === itemDialog.categoryId,
				);
				const { error } = await supabase
					.from("project_budget_items")
					.insert({
						...payload,
						project_id: projectId,
						category_id: itemDialog.categoryId!,
						sort_order: catItems.length,
					});
				if (error) throw error;
			}
			setItemDialog({ open: false });
			setItemForm({
				cost_code: "",
				description: "",
				budgeted_amount: "",
				notes: "",
			});
			toast.success(
				itemDialog.editing ? "Line item updated" : "Line item added",
			);
			fetchData();
		} catch {
			toast.error("Failed to save line item");
		} finally {
			setSaving(false);
		}
	};

	const deleteItem = async (id: string) => {
		try {
			const { error } = await supabase
				.from("project_budget_items")
				.delete()
				.eq("id", id);
			if (error) throw error;
			toast.success("Line item deleted");
			fetchData();
		} catch {
			toast.error("Failed to delete");
		}
	};

	// Budget modification
	const saveModification = async () => {
		if (!modifyDialog.item || !modifyForm.new_amount) return;
		setSaving(true);
		try {
			const newAmt = Number.parseFloat(modifyForm.new_amount);
			await supabase.from("project_budget_modifications").insert({
				project_id: projectId,
				item_id: modifyDialog.item.id,
				previous_amount: modifyDialog.item.budgeted_amount,
				new_amount: newAmt,
				reason: modifyForm.reason || null,
				modified_by: profile!.id,
			});
			await supabase
				.from("project_budget_items")
				.update({ budgeted_amount: newAmt })
				.eq("id", modifyDialog.item.id);
			setModifyDialog({ open: false });
			setModifyForm({ new_amount: "", reason: "" });
			toast.success("Budget modified");
			fetchData();
		} catch {
			toast.error("Failed to modify budget");
		} finally {
			setSaving(false);
		}
	};

	// Link cost to budget item
	const saveCostLink = async () => {
		if (!linkDialog.cost) return;
		setSaving(true);
		try {
			const cost = linkDialog.cost;
			const budgetItemId = linkItemId || null;
			const table =
				cost.source === "invoice"
					? "project_invoices"
					: cost.source === "milestone"
						? "job_milestones"
						: "time_logs";
			const { error } = await supabase
				.from(table)
				.update({ budget_item_id: budgetItemId } as any)
				.eq("id", cost.id);
			if (error) throw error;
			setLinkDialog({ open: false });
			setLinkItemId("");
			toast.success("Cost linked to budget item");
			fetchData();
		} catch {
			toast.error("Failed to link cost");
		} finally {
			setSaving(false);
		}
	};

	// Save job-level budget item mapping
	const saveJobMapping = async (jobId: string, budgetItemId: string | null) => {
		try {
			const { error } = await supabase
				.from("jobs")
				.update({ default_budget_item_id: budgetItemId } as any)
				.eq("id", jobId);
			if (error) throw error;
			toast.success("Job budget mapping updated — future costs will auto-link");
			fetchData();
		} catch {
			toast.error("Failed to update job mapping");
		}
	};

	if (loading) {
		return (
			<div className="space-y-4">
				<div className="h-24 animate-pulse rounded-lg bg-muted" />
				<div className="h-64 animate-pulse rounded-lg bg-muted" />
			</div>
		);
	}

	const itemModifications = (itemId: string) =>
		modifications.filter((m) => m.item_id === itemId);
	const sourceLabel = (s: string) =>
		s === "invoice" ? "Invoice" : s === "milestone" ? "Milestone" : "Timesheet";
	const sourceBadgeVariant = (
		s: string,
	): "default" | "secondary" | "outline" =>
		s === "invoice" ? "default" : s === "milestone" ? "secondary" : "outline";

	return (
		<div className="space-y-6">
			{/* Summary Cards */}
			<div className="grid grid-cols-2 gap-4 md:grid-cols-4">
				<Card className="bg-gradient-to-br from-sky-100/80 to-sky-50/40 dark:from-sky-500/10 dark:to-sky-500/5">
					<CardContent className="pt-6">
						<div className="mb-1 flex items-center gap-2">
							<DollarSign className="h-4 w-4 text-muted-foreground" />
							<span className="text-muted-foreground text-sm">
								Total Budget
							</span>
						</div>
						<div className="font-bold text-2xl">
							${totalBudget.toLocaleString()}
						</div>
						{projectBudget != null &&
							projectBudget > 0 &&
							totalAllocated > 0 &&
							totalAllocated !== projectBudget && (
								<span className="text-muted-foreground text-xs">
									Allocated: ${totalAllocated.toLocaleString()}
								</span>
							)}
					</CardContent>
				</Card>
				<Card
					className={`bg-gradient-to-br ${variance < 0 ? "from-red-100/80 to-red-50/40 dark:from-red-500/10 dark:to-red-500/5" : "from-emerald-100/80 to-emerald-50/40 dark:from-emerald-500/10 dark:to-emerald-500/5"}`}
				>
					<CardContent className="pt-6">
						<div className="mb-1 flex items-center gap-2">
							{variance < 0 ? (
								<TrendingDown className="h-4 w-4 text-destructive" />
							) : (
								<TrendingUp className="h-4 w-4 text-muted-foreground" />
							)}
							<span className="text-muted-foreground text-sm">Variance</span>
						</div>
						<div
							className={`font-bold text-2xl ${variance < 0 ? "text-destructive" : ""}`}
						>
							{variance < 0 ? "-" : ""}${Math.abs(variance).toLocaleString()}
						</div>
					</CardContent>
				</Card>
				<Card className="bg-gradient-to-br from-amber-100/80 to-amber-50/40 dark:from-amber-500/10 dark:to-amber-500/5">
					<CardContent className="pt-6">
						<div className="mb-1 flex items-center gap-2">
							<DollarSign className="h-4 w-4 text-muted-foreground" />
							<span className="text-muted-foreground text-sm">
								Actual Spend
							</span>
						</div>
						<div className="font-bold text-2xl">
							${totalActuals.toLocaleString()}
						</div>
						<Progress value={spentPct} className="mt-2 h-2" />
						<span className="text-muted-foreground text-xs">
							{spentPct.toFixed(0)}% of budget
						</span>
					</CardContent>
				</Card>
				<Card className="bg-gradient-to-br from-violet-100/80 to-violet-50/40 dark:from-violet-500/10 dark:to-violet-500/5">
					<CardContent className="pt-6">
						<div className="mb-2 text-muted-foreground text-sm">
							Cost Breakdown
						</div>
						<div className="space-y-1 text-sm">
							<div className="flex justify-between">
								<span className="text-muted-foreground">Linked</span>
								<span className="font-medium">
									$
									{linkedCosts
										.reduce((s, c) => s + c.amount, 0)
										.toLocaleString()}
								</span>
							</div>
							<div className="flex justify-between">
								<span className="text-muted-foreground">Unlinked</span>
								<span className="font-medium text-amber-600">
									$
									{unlinkedCosts
										.reduce((s, c) => s + c.amount, 0)
										.toLocaleString()}
								</span>
							</div>
							<div className="flex justify-between">
								<span className="text-muted-foreground">Total costs</span>
								<span className="font-medium">{costRecords.length}</span>
							</div>
						</div>
					</CardContent>
				</Card>
			</div>

			{/* Budget Table */}
			<Card>
				<CardHeader className="flex flex-row items-center justify-between pb-4">
					<CardTitle className="text-lg">Budget Line Items</CardTitle>
					<Button
						size="sm"
						onClick={() => {
							setCategoryName("");
							setCategoryDialog({ open: true });
						}}
					>
						<FolderPlus className="mr-1.5 h-4 w-4" />
						Add Category
					</Button>
				</CardHeader>
				<CardContent>
					{categories.length === 0 ? (
						<div className="py-12 text-center">
							<DollarSign className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
							<p className="mb-4 text-muted-foreground">
								No budget categories yet. Create your first category to start
								tracking costs.
							</p>
							<Button
								onClick={() => {
									setCategoryName("");
									setCategoryDialog({ open: true });
								}}
							>
								<FolderPlus className="mr-2 h-4 w-4" />
								Add Category
							</Button>
						</div>
					) : (
						<div className="space-y-2">
							{categories.map((cat) => {
								const catItems = items.filter((i) => i.category_id === cat.id);
								const catBudget = catItems.reduce(
									(s, i) => s + Number(i.budgeted_amount),
									0,
								);
								const catActual = getCategoryActual(cat.id);
								const isOpen = expandedCategories.has(cat.id);

								return (
									<Collapsible
										key={cat.id}
										open={isOpen}
										onOpenChange={() => toggleCategory(cat.id)}
									>
										<div className="rounded-lg border">
											<CollapsibleTrigger asChild>
												<div className="flex cursor-pointer items-center justify-between px-4 py-3 transition-colors hover:bg-muted/50">
													<div className="flex items-center gap-2">
														{isOpen ? (
															<ChevronDown className="h-4 w-4" />
														) : (
															<ChevronRight className="h-4 w-4" />
														)}
														<span className="font-semibold">{cat.name}</span>
														<Badge variant="secondary" className="text-xs">
															{catItems.length} items
														</Badge>
													</div>
													<div className="flex items-center gap-4">
														<div className="text-right text-sm">
															<span className="font-semibold">
																${catBudget.toLocaleString()}
															</span>
															<span className="mx-1 text-muted-foreground">
																/
															</span>
															<span
																className={
																	catActual > catBudget
																		? "font-medium text-destructive"
																		: "text-muted-foreground"
																}
															>
																${catActual.toLocaleString()} spent
															</span>
														</div>
														<Button
															size="sm"
															variant="ghost"
															className="h-7 w-7 p-0"
															onClick={(e) => {
																e.stopPropagation();
																setCategoryName(cat.name);
																setCategoryDialog({ open: true, editing: cat });
															}}
														>
															<Pencil className="h-3.5 w-3.5" />
														</Button>
														<Button
															size="sm"
															variant="ghost"
															className="h-7 w-7 p-0 text-destructive"
															onClick={(e) => {
																e.stopPropagation();
																deleteCategory(cat.id);
															}}
														>
															<Trash2 className="h-3.5 w-3.5" />
														</Button>
													</div>
												</div>
											</CollapsibleTrigger>
											<CollapsibleContent>
												<div className="border-t">
													<Table>
														<TableHeader>
															<TableRow>
																<TableHead className="w-[100px]">
																	Code
																</TableHead>
																<TableHead>Description</TableHead>
																<TableHead className="w-[120px] text-right">
																	Budgeted
																</TableHead>
																<TableHead className="w-[120px] text-right">
																	Actual
																</TableHead>
																<TableHead className="w-[120px] text-right">
																	Variance
																</TableHead>
																<TableHead className="w-[80px] text-right">
																	Actions
																</TableHead>
															</TableRow>
														</TableHeader>
														<TableBody>
															{catItems.length === 0 ? (
																<TableRow>
																	<TableCell
																		colSpan={6}
																		className="py-6 text-center text-muted-foreground"
																	>
																		No line items yet
																	</TableCell>
																</TableRow>
															) : (
																catItems.map((item) => {
																	const mods = itemModifications(item.id);
																	const itemActual = getItemActual(item.id);
																	const itemVariance =
																		Number(item.budgeted_amount) - itemActual;
																	const itemPct =
																		Number(item.budgeted_amount) > 0
																			? (itemActual /
																					Number(item.budgeted_amount)) *
																				100
																			: 0;
																	return (
																		<TableRow key={item.id}>
																			<TableCell className="font-mono text-sm">
																				{item.cost_code || "—"}
																			</TableCell>
																			<TableCell>
																				<div>{item.description}</div>
																				{item.notes && (
																					<div className="mt-0.5 text-muted-foreground text-xs">
																						{item.notes}
																					</div>
																				)}
																				{Number(item.budgeted_amount) > 0 && (
																					<Progress
																						value={Math.min(itemPct, 100)}
																						className="mt-1.5 h-1.5"
																					/>
																				)}
																			</TableCell>
																			<TableCell className="text-right font-medium">
																				<div className="flex items-center justify-end gap-1">
																					$
																					{Number(
																						item.budgeted_amount,
																					).toLocaleString()}
																					{mods.length > 0 && (
																						<Button
																							size="sm"
																							variant="ghost"
																							className="h-5 w-5 p-0"
																							onClick={() =>
																								setHistoryDialog({
																									open: true,
																									itemId: item.id,
																									itemDesc: item.description,
																								})
																							}
																						>
																							<History className="h-3 w-3 text-muted-foreground" />
																						</Button>
																					)}
																				</div>
																			</TableCell>
																			<TableCell className="text-right">
																				${itemActual.toLocaleString()}
																			</TableCell>
																			<TableCell
																				className={`text-right font-medium ${itemVariance < 0 ? "text-destructive" : ""}`}
																			>
																				{itemVariance < 0 ? "-" : ""}$
																				{Math.abs(
																					itemVariance,
																				).toLocaleString()}
																			</TableCell>
																			<TableCell className="text-right">
																				<div className="flex items-center justify-end gap-0.5">
																					<Button
																						size="sm"
																						variant="ghost"
																						className="h-7 w-7 p-0"
																						title="Modify budget"
																						onClick={() => {
																							setModifyForm({
																								new_amount:
																									item.budgeted_amount.toString(),
																								reason: "",
																							});
																							setModifyDialog({
																								open: true,
																								item,
																							});
																						}}
																					>
																						<DollarSign className="h-3.5 w-3.5" />
																					</Button>
																					<Button
																						size="sm"
																						variant="ghost"
																						className="h-7 w-7 p-0"
																						onClick={() => {
																							setItemForm({
																								cost_code: item.cost_code,
																								description: item.description,
																								budgeted_amount:
																									item.budgeted_amount.toString(),
																								notes: item.notes || "",
																							});
																							setItemDialog({
																								open: true,
																								categoryId: item.category_id,
																								editing: item,
																							});
																						}}
																					>
																						<Pencil className="h-3.5 w-3.5" />
																					</Button>
																					<Button
																						size="sm"
																						variant="ghost"
																						className="h-7 w-7 p-0 text-destructive"
																						onClick={() => deleteItem(item.id)}
																					>
																						<Trash2 className="h-3.5 w-3.5" />
																					</Button>
																				</div>
																			</TableCell>
																		</TableRow>
																	);
																})
															)}
														</TableBody>
													</Table>
													<div className="border-t px-4 py-2">
														<Button
															size="sm"
															variant="ghost"
															onClick={() => {
																setItemForm({
																	cost_code: "",
																	description: "",
																	budgeted_amount: "",
																	notes: "",
																});
																setItemDialog({
																	open: true,
																	categoryId: cat.id,
																});
															}}
														>
															<Plus className="mr-1 h-3.5 w-3.5" />
															Add Line Item
														</Button>
													</div>
												</div>
											</CollapsibleContent>
										</div>
									</Collapsible>
								);
							})}
						</div>
					)}
				</CardContent>
			</Card>

			{/* Unlinked Costs */}
			{unlinkedCosts.length > 0 && items.length > 0 && (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-lg">
							<LinkIcon className="h-5 w-5" />
							Unlinked Costs ({unlinkedCosts.length})
						</CardTitle>
						<p className="text-muted-foreground text-sm">
							These costs are not linked to any budget line item. Link them for
							accurate per-item tracking.
						</p>
					</CardHeader>
					<CardContent>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Source</TableHead>
									<TableHead>Description</TableHead>
									<TableHead className="text-right">Amount</TableHead>
									<TableHead className="w-[80px] text-right">Action</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{unlinkedCosts.slice(0, 20).map((cost) => (
									<TableRow key={`${cost.source}-${cost.id}`}>
										<TableCell>
											<Badge
												variant={sourceBadgeVariant(cost.source)}
												className="text-xs"
											>
												{sourceLabel(cost.source)}
											</Badge>
										</TableCell>
										<TableCell className="text-sm">
											{cost.description}
										</TableCell>
										<TableCell className="text-right font-medium">
											${cost.amount.toLocaleString()}
										</TableCell>
										<TableCell className="text-right">
											<Button
												size="sm"
												variant="outline"
												className="h-7 text-xs"
												onClick={() => {
													setLinkItemId("");
													setLinkDialog({ open: true, cost });
												}}
											>
												<LinkIcon className="mr-1 h-3 w-3" />
												Link
											</Button>
										</TableCell>
									</TableRow>
								))}
							</TableBody>
						</Table>
						{unlinkedCosts.length > 20 && (
							<p className="mt-2 text-center text-muted-foreground text-sm">
								Showing 20 of {unlinkedCosts.length} unlinked costs
							</p>
						)}
					</CardContent>
				</Card>
			)}

			{/* Job → Budget Item Mappings */}
			{items.length > 0 && jobMappings.length > 0 && (
				<Card>
					<CardHeader
						className="cursor-pointer"
						onClick={() => setShowJobMappings((p) => !p)}
					>
						<CardTitle className="flex items-center gap-2 text-lg">
							{showJobMappings ? (
								<ChevronDown className="h-5 w-5" />
							) : (
								<ChevronRight className="h-5 w-5" />
							)}
							Auto-Link: Job → Budget Item (
							{jobMappings.filter((j) => j.default_budget_item_id).length}/
							{jobMappings.length} mapped)
						</CardTitle>
						<p className="text-muted-foreground text-sm">
							Assign a default budget line item to each job. Future milestones
							and timesheets will auto-link.
						</p>
					</CardHeader>
					{showJobMappings && (
						<CardContent>
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead>Job</TableHead>
										<TableHead>Trade</TableHead>
										<TableHead>Default Budget Item</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{jobMappings.map((job) => (
										<TableRow key={job.id}>
											<TableCell className="font-medium">{job.title}</TableCell>
											<TableCell className="text-muted-foreground text-sm">
												{job.trade_type?.replace(/_/g, " ") || "—"}
											</TableCell>
											<TableCell>
												<Select
													value={job.default_budget_item_id || "none"}
													onValueChange={(v) =>
														saveJobMapping(job.id, v === "none" ? null : v)
													}
												>
													<SelectTrigger className="w-full max-w-xs">
														<SelectValue placeholder="Not mapped" />
													</SelectTrigger>
													<SelectContent>
														<SelectItem value="none">Not mapped</SelectItem>
														{categories.map((cat) => {
															const catItems = items.filter(
																(i) => i.category_id === cat.id,
															);
															return catItems.map((item) => (
																<SelectItem key={item.id} value={item.id}>
																	{cat.name} →{" "}
																	{item.cost_code ? `[${item.cost_code}] ` : ""}
																	{item.description}
																</SelectItem>
															));
														})}
													</SelectContent>
												</Select>
											</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						</CardContent>
					)}
				</Card>
			)}

			{/* Category Dialog */}
			<Dialog
				open={categoryDialog.open}
				onOpenChange={(o) => setCategoryDialog({ open: o })}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>
							{categoryDialog.editing ? "Edit Category" : "Add Budget Category"}
						</DialogTitle>
					</DialogHeader>
					<Input
						placeholder="e.g. Structural, Finishes, MEP"
						value={categoryName}
						onChange={(e) => setCategoryName(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === "Enter") saveCategory();
						}}
					/>
					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setCategoryDialog({ open: false })}
						>
							Cancel
						</Button>
						<Button
							onClick={saveCategory}
							disabled={saving || !categoryName.trim()}
						>
							{categoryDialog.editing ? "Update" : "Add"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* Item Dialog */}
			<Dialog
				open={itemDialog.open}
				onOpenChange={(o) => setItemDialog({ open: o })}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>
							{itemDialog.editing ? "Edit Line Item" : "Add Line Item"}
						</DialogTitle>
					</DialogHeader>
					<div className="space-y-3">
						<div>
							<label className="font-medium text-sm">Cost Code</label>
							<Input
								placeholder="e.g. 03-100"
								value={itemForm.cost_code}
								onChange={(e) =>
									setItemForm((p) => ({ ...p, cost_code: e.target.value }))
								}
							/>
						</div>
						<div>
							<label className="font-medium text-sm">Description *</label>
							<Input
								placeholder="e.g. Concrete Foundations"
								value={itemForm.description}
								onChange={(e) =>
									setItemForm((p) => ({ ...p, description: e.target.value }))
								}
							/>
						</div>
						<div>
							<label className="font-medium text-sm">Budgeted Amount ($)</label>
							<Input
								type="number"
								placeholder="0"
								value={itemForm.budgeted_amount}
								onChange={(e) =>
									setItemForm((p) => ({
										...p,
										budgeted_amount: e.target.value,
									}))
								}
							/>
						</div>
						<div>
							<label className="font-medium text-sm">Notes</label>
							<Textarea
								placeholder="Optional notes..."
								value={itemForm.notes}
								onChange={(e) =>
									setItemForm((p) => ({ ...p, notes: e.target.value }))
								}
							/>
						</div>
					</div>
					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setItemDialog({ open: false })}
						>
							Cancel
						</Button>
						<Button
							onClick={saveItem}
							disabled={saving || !itemForm.description.trim()}
						>
							{itemDialog.editing ? "Update" : "Add"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* Modify Budget Dialog */}
			<Dialog
				open={modifyDialog.open}
				onOpenChange={(o) => setModifyDialog({ open: o })}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Modify Budget</DialogTitle>
					</DialogHeader>
					{modifyDialog.item && (
						<div className="space-y-3">
							<p className="text-muted-foreground text-sm">
								Reallocating budget for:{" "}
								<strong>{modifyDialog.item.description}</strong>
							</p>
							<div className="flex items-center gap-2 text-sm">
								<span className="text-muted-foreground">Current:</span>
								<span className="font-medium">
									${Number(modifyDialog.item.budgeted_amount).toLocaleString()}
								</span>
							</div>
							<div>
								<label className="font-medium text-sm">New Amount ($)</label>
								<Input
									type="number"
									value={modifyForm.new_amount}
									onChange={(e) =>
										setModifyForm((p) => ({ ...p, new_amount: e.target.value }))
									}
								/>
							</div>
							<div>
								<label className="font-medium text-sm">Reason for Change</label>
								<Textarea
									placeholder="Why is this budget being modified?"
									value={modifyForm.reason}
									onChange={(e) =>
										setModifyForm((p) => ({ ...p, reason: e.target.value }))
									}
								/>
							</div>
						</div>
					)}
					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setModifyDialog({ open: false })}
						>
							Cancel
						</Button>
						<Button
							onClick={saveModification}
							disabled={saving || !modifyForm.new_amount}
						>
							Modify Budget
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* Link Cost Dialog */}
			<Dialog
				open={linkDialog.open}
				onOpenChange={(o) => setLinkDialog({ open: o })}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Link Cost to Budget Item</DialogTitle>
					</DialogHeader>
					{linkDialog.cost && (
						<div className="space-y-3">
							<div className="rounded border p-3 text-sm">
								<div className="flex items-center justify-between">
									<Badge
										variant={sourceBadgeVariant(linkDialog.cost.source)}
										className="text-xs"
									>
										{sourceLabel(linkDialog.cost.source)}
									</Badge>
									<span className="font-semibold">
										${linkDialog.cost.amount.toLocaleString()}
									</span>
								</div>
								<p className="mt-1 text-muted-foreground">
									{linkDialog.cost.description}
								</p>
							</div>
							<div>
								<label className="font-medium text-sm">
									Assign to Budget Item
								</label>
								<Select value={linkItemId} onValueChange={setLinkItemId}>
									<SelectTrigger>
										<SelectValue placeholder="Select a budget item..." />
									</SelectTrigger>
									<SelectContent>
										{categories.map((cat) => {
											const catItems = items.filter(
												(i) => i.category_id === cat.id,
											);
											return catItems.map((item) => (
												<SelectItem key={item.id} value={item.id}>
													{cat.name} →{" "}
													{item.cost_code ? `[${item.cost_code}] ` : ""}
													{item.description}
												</SelectItem>
											));
										})}
									</SelectContent>
								</Select>
							</div>
						</div>
					)}
					<DialogFooter>
						<Button
							variant="outline"
							onClick={() => setLinkDialog({ open: false })}
						>
							Cancel
						</Button>
						<Button onClick={saveCostLink} disabled={saving || !linkItemId}>
							Link
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* History Dialog */}
			<Dialog
				open={historyDialog.open}
				onOpenChange={(o) => setHistoryDialog({ open: o })}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Modification History</DialogTitle>
					</DialogHeader>
					{historyDialog.itemId && (
						<div className="space-y-2">
							<p className="mb-3 text-muted-foreground text-sm">
								{historyDialog.itemDesc}
							</p>
							{itemModifications(historyDialog.itemId).map((m) => (
								<div key={m.id} className="rounded border p-3 text-sm">
									<div className="flex justify-between">
										<span>
											${Number(m.previous_amount).toLocaleString()} → $
											{Number(m.new_amount).toLocaleString()}
										</span>
										<span className="text-muted-foreground text-xs">
											{new Date(m.created_at).toLocaleDateString()}
										</span>
									</div>
									{m.reason && (
										<p className="mt-1 text-muted-foreground">{m.reason}</p>
									)}
								</div>
							))}
							{itemModifications(historyDialog.itemId).length === 0 && (
								<p className="py-4 text-center text-muted-foreground">
									No modifications recorded
								</p>
							)}
						</div>
					)}
				</DialogContent>
			</Dialog>
		</div>
	);
}
