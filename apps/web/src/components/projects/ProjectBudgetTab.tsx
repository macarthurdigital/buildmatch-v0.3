/**
 * ProjectBudgetTab – Budget tab for project detail.
 * Uses Next.js API routes only (no direct Supabase for budget data).
 */

"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
	DialogFooter,
} from "@/components/ui/dialog";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
	Plus,
	ChevronRight,
	ChevronDown,
	Pencil,
	Trash2,
	DollarSign,
	TrendingUp,
	TrendingDown,
	FolderPlus,
	History,
	Link as LinkIcon,
} from "lucide-react";
import { toast } from "sonner";
import type {
	ProjectBudgetCategory,
	ProjectBudgetItem,
	ProjectBudgetModification,
	BudgetActualsResponse,
	BudgetCostRecord,
} from "@/lib/types";
import { useAuthHeaders } from "@/hooks/useAuthHeaders";
import { budgetKeys, projectKeys } from "@/lib/query-keys";

interface JobBudgetMapping {
	id: string;
	title: string;
	trade_type: string;
	default_budget_item_id: string | null;
}

interface Props {
	projectId: string;
	jobs: { id: string; title: string; trade_type?: string; default_budget_item_id?: string | null }[];
	projectBudget?: number | null;
}

export default function ProjectBudgetTab({
	projectId,
	jobs,
	projectBudget,
}: Props) {
	const { getHeaders } = useAuthHeaders();
	const queryClient = useQueryClient();
	const base = `/api/projects/${projectId}/budget`;

	const categoriesQuery = useQuery({
		queryKey: budgetKeys.categories(projectId),
		queryFn: async () => {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch(`${base}/categories`, { headers });
			if (!res.ok) throw new Error("Failed to load categories");
			const data = await res.json();
			return (data.categories ?? []) as ProjectBudgetCategory[];
		},
		enabled: !!projectId,
		staleTime: 60 * 1000,
	});

	const itemsQuery = useQuery({
		queryKey: budgetKeys.items(projectId),
		queryFn: async () => {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch(`${base}/items`, { headers });
			if (!res.ok) throw new Error("Failed to load items");
			const data = await res.json();
			return (data.items ?? []) as ProjectBudgetItem[];
		},
		enabled: !!projectId,
		staleTime: 60 * 1000,
	});

	const modificationsQuery = useQuery({
		queryKey: budgetKeys.modifications(projectId),
		queryFn: async () => {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch(`${base}/modifications`, { headers });
			if (!res.ok) throw new Error("Failed to load modifications");
			const data = await res.json();
			return (data.modifications ?? []) as ProjectBudgetModification[];
		},
		enabled: !!projectId,
		staleTime: 60 * 1000,
	});

	const actualsQuery = useQuery({
		queryKey: budgetKeys.actuals(projectId),
		queryFn: async () => {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch(`${base}/actuals`, { headers });
			if (!res.ok) throw new Error("Failed to load actuals");
			const data = await res.json();
			return data as BudgetActualsResponse;
		},
		enabled: !!projectId,
		staleTime: 60 * 1000,
	});

	const costRecordsQuery = useQuery({
		queryKey: budgetKeys.costRecords(projectId),
		queryFn: async () => {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch(`${base}/cost-records`, { headers });
			if (!res.ok) throw new Error("Failed to load cost records");
			const data = await res.json();
			return (data.costRecords ?? []) as BudgetCostRecord[];
		},
		enabled: !!projectId,
		staleTime: 60 * 1000,
	});

	const categories = categoriesQuery.data ?? [];
	const items = itemsQuery.data ?? [];
	const modifications = modificationsQuery.data ?? [];
	const actuals = actualsQuery.data ?? null;
	const costRecords = costRecordsQuery.data ?? [];
	const loading =
		categoriesQuery.isLoading ||
		itemsQuery.isLoading ||
		modificationsQuery.isLoading ||
		actualsQuery.isLoading ||
		costRecordsQuery.isLoading;

	const jobMappings = useMemo(
		() =>
			jobs.map((j) => ({
				id: j.id,
				title: j.title,
				trade_type: j.trade_type ?? "",
				default_budget_item_id: j.default_budget_item_id ?? null,
			})),
		[jobs],
	);
	const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());

	// Expand all categories when data first loads
	useEffect(() => {
		if (categories.length > 0 && expandedCategories.size === 0) {
			setExpandedCategories(new Set(categories.map((c) => c.id)));
		}
	}, [categories, expandedCategories.size]);

	const [categoryDialog, setCategoryDialog] = useState<{
		open: boolean;
		editing?: ProjectBudgetCategory;
	}>({ open: false });
	const [itemDialog, setItemDialog] = useState<{
		open: boolean;
		categoryId?: string;
		editing?: ProjectBudgetItem;
	}>({ open: false });
	const [modifyDialog, setModifyDialog] = useState<{
		open: boolean;
		item?: ProjectBudgetItem;
	}>({ open: false });
	const [historyDialog, setHistoryDialog] = useState<{
		open: boolean;
		itemId?: string;
		itemDesc?: string;
	}>({ open: false });
	const [linkDialog, setLinkDialog] = useState<{
		open: boolean;
		cost?: BudgetCostRecord;
	}>({ open: false });
	const [showJobMappings, setShowJobMappings] = useState(false);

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

	const totalAllocated = items.reduce((s, i) => s + Number(i.budgeted_amount), 0);
	const bySource = actuals?.bySource ?? {
		invoice: 0,
		milestone: 0,
		timesheet: 0,
	};
	const totalActuals =
		bySource.invoice + bySource.milestone + bySource.timesheet;
	const totalBudget =
		projectBudget != null && projectBudget > 0 ? projectBudget : totalAllocated;
	const variance = totalBudget - totalActuals;
	const spentPct =
		totalBudget > 0 ? Math.min((totalActuals / totalBudget) * 100, 100) : 0;
	const unlinkedCosts = costRecords.filter((r) => !r.budget_item_id);

	const getItemActual = (itemId: string) => {
		const row = actuals?.byBudgetItem?.find(
			(b) => b.budget_item_id === itemId,
		);
		return row?.actual_amount ?? 0;
	};
	const getCategoryActual = (catId: string) => {
		const catItemIds = items
			.filter((i) => i.category_id === catId)
			.map((i) => i.id);
		return catItemIds.reduce((s, id) => s + getItemActual(id), 0);
	};
	const toggleCategory = (id: string) => {
		setExpandedCategories((prev) => {
			const next = new Set(prev);
			next.has(id) ? next.delete(id) : next.add(id);
			return next;
		});
	};

	const saveCategory = async () => {
		if (!categoryName.trim()) return;
		setSaving(true);
		try {
			const headers = (await getHeaders()) as Record<string, string>;
			if (categoryDialog.editing) {
				const res = await fetch(
					`${base}/categories/${categoryDialog.editing.id}`,
					{
						method: "PATCH",
						headers,
						body: JSON.stringify({
							name: categoryName.trim(),
							sort_order: categoryDialog.editing.sort_order,
						}),
					},
				);
				if (!res.ok) throw new Error((await res.json()).error ?? "Update failed");
			} else {
				const res = await fetch(`${base}/categories`, {
					method: "POST",
					headers,
					body: JSON.stringify({
						name: categoryName.trim(),
						sort_order: categories.length,
					}),
				});
				if (!res.ok) throw new Error((await res.json()).error ?? "Create failed");
			}
			setCategoryDialog({ open: false });
			setCategoryName("");
			toast.success(categoryDialog.editing ? "Category updated" : "Category added");
			queryClient.invalidateQueries({ queryKey: budgetKeys.categories(projectId) });
			queryClient.invalidateQueries({ queryKey: budgetKeys.items(projectId) });
		} catch (e) {
			toast.error(
				e instanceof Error ? e.message : "Failed to save category",
			);
		} finally {
			setSaving(false);
		}
	};

	const deleteCategory = async (id: string) => {
		if (items.some((i) => i.category_id === id)) {
			toast.error("Remove all line items first");
			return;
		}
		try {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch(`${base}/categories/${id}`, {
				method: "DELETE",
				headers,
			});
			if (!res.ok) throw new Error("Delete failed");
			toast.success("Category deleted");
			queryClient.invalidateQueries({ queryKey: budgetKeys.categories(projectId) });
			queryClient.invalidateQueries({ queryKey: budgetKeys.items(projectId) });
		} catch {
			toast.error("Failed to delete category");
		}
	};

	const saveItem = async () => {
		if (!itemForm.description.trim()) return;
		setSaving(true);
		try {
			const headers = (await getHeaders()) as Record<string, string>;
			const payload = {
				cost_code: itemForm.cost_code.trim(),
				description: itemForm.description.trim(),
				budgeted_amount: parseFloat(itemForm.budgeted_amount) || 0,
				notes: itemForm.notes || null,
			};
			if (itemDialog.editing) {
				const res = await fetch(`${base}/items/${itemDialog.editing.id}`, {
					method: "PATCH",
					headers,
					body: JSON.stringify(payload),
				});
				if (!res.ok) throw new Error((await res.json()).error ?? "Update failed");
			} else {
				const res = await fetch(`${base}/items`, {
					method: "POST",
					headers,
					body: JSON.stringify({
						...payload,
						category_id: itemDialog.categoryId,
						sort_order: items.filter((i) => i.category_id === itemDialog.categoryId).length,
					}),
				});
				if (!res.ok) throw new Error((await res.json()).error ?? "Create failed");
			}
			setItemDialog({ open: false });
			setItemForm({ cost_code: "", description: "", budgeted_amount: "", notes: "" });
			toast.success(itemDialog.editing ? "Line item updated" : "Line item added");
			queryClient.invalidateQueries({ queryKey: budgetKeys.items(projectId) });
			queryClient.invalidateQueries({ queryKey: budgetKeys.modifications(projectId) });
			queryClient.invalidateQueries({ queryKey: budgetKeys.actuals(projectId) });
			queryClient.invalidateQueries({ queryKey: budgetKeys.costRecords(projectId) });
		} catch (e) {
			toast.error(e instanceof Error ? e.message : "Failed to save line item");
		} finally {
			setSaving(false);
		}
	};

	const deleteItem = async (id: string) => {
		try {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch(`${base}/items/${id}`, {
				method: "DELETE",
				headers,
			});
			if (!res.ok) throw new Error("Delete failed");
			toast.success("Line item deleted");
			queryClient.invalidateQueries({ queryKey: budgetKeys.items(projectId) });
			queryClient.invalidateQueries({ queryKey: budgetKeys.modifications(projectId) });
			queryClient.invalidateQueries({ queryKey: budgetKeys.actuals(projectId) });
			queryClient.invalidateQueries({ queryKey: budgetKeys.costRecords(projectId) });
		} catch {
			toast.error("Failed to delete item");
		}
	};

	const saveModification = async () => {
		if (!modifyDialog.item || !modifyForm.new_amount) return;
		setSaving(true);
		try {
			const newAmt = parseFloat(modifyForm.new_amount);
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch(
				`${base}/items/${modifyDialog.item.id}`,
				{
					method: "PATCH",
					headers,
					body: JSON.stringify({
						budgeted_amount: newAmt,
						modification_reason: modifyForm.reason || null,
					}),
				},
			);
			if (!res.ok) throw new Error((await res.json()).error ?? "Modify failed");
			setModifyDialog({ open: false });
			setModifyForm({ new_amount: "", reason: "" });
			toast.success("Budget modified");
			queryClient.invalidateQueries({ queryKey: budgetKeys.items(projectId) });
			queryClient.invalidateQueries({ queryKey: budgetKeys.modifications(projectId) });
			queryClient.invalidateQueries({ queryKey: budgetKeys.actuals(projectId) });
			queryClient.invalidateQueries({ queryKey: budgetKeys.costRecords(projectId) });
		} catch (e) {
			toast.error(e instanceof Error ? e.message : "Failed to modify budget");
		} finally {
			setSaving(false);
		}
	};

	const saveCostLink = async () => {
		if (!linkDialog.cost) return;
		setSaving(true);
		try {
			const cost = linkDialog.cost;
			const budgetItemId =
				linkItemId === "none" || !linkItemId ? null : linkItemId;
			const headers = (await getHeaders()) as Record<string, string>;
			const path =
				cost.source === "invoice"
					? `${base}/link-invoice/${cost.id}`
					: cost.source === "milestone"
						? `${base}/link-milestone/${cost.id}`
						: `${base}/link-time-log/${cost.id}`;
			const res = await fetch(path, {
				method: "PATCH",
				headers,
				body: JSON.stringify({ budget_item_id: budgetItemId }),
			});
			if (!res.ok) throw new Error((await res.json()).error ?? "Link failed");
			setLinkDialog({ open: false });
			setLinkItemId("");
			toast.success("Cost linked to budget item");
			queryClient.invalidateQueries({ queryKey: budgetKeys.actuals(projectId) });
			queryClient.invalidateQueries({ queryKey: budgetKeys.costRecords(projectId) });
		} catch (e) {
			toast.error(e instanceof Error ? e.message : "Failed to link cost");
		} finally {
			setSaving(false);
		}
	};

	const saveJobMapping = async (jobId: string, defaultBudgetItemId: string | null) => {
		try {
			const headers = (await getHeaders()) as Record<string, string>;
			const res = await fetch(`${base}/jobs/${jobId}`, {
				method: "PATCH",
				headers,
				body: JSON.stringify({
					default_budget_item_id: defaultBudgetItemId,
				}),
			});
			if (!res.ok) throw new Error("Update failed");
			toast.success("Job budget mapping updated");
			queryClient.invalidateQueries({ queryKey: budgetKeys.costRecords(projectId) });
			queryClient.invalidateQueries({ queryKey: projectKeys.jobs(projectId) });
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
		<div className="min-w-0 max-w-full space-y-6 overflow-x-hidden">
			{/* Summary cards */}
			<div className="grid grid-cols-2 gap-4 md:grid-cols-4">
				<Card className="bg-linear-to-br from-sky-100/80 to-sky-50/40 dark:from-sky-500/10 dark:to-sky-500/5">
					<CardContent className="pt-6">
						<div className="mb-1 flex items-center gap-2">
							<DollarSign className="h-4 w-4 text-muted-foreground" />
							<span className="text-muted-foreground text-sm">Total Budget</span>
						</div>
						<div className="font-bold text-2xl">
							${totalBudget.toLocaleString()}
						</div>
					</CardContent>
				</Card>
				<Card
					className={
						variance < 0
							? "bg-linear-to-br from-red-100/80 to-red-50/40 dark:from-red-500/10 dark:to-red-500/5"
							: "bg-linear-to-br from-emerald-100/80 to-emerald-50/40 dark:from-emerald-500/10 dark:to-emerald-500/5"
					}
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
							{variance < 0 ? "-" : ""}$
							{Math.abs(variance).toLocaleString()}
						</div>
					</CardContent>
				</Card>
				<Card className="bg-linear-to-br from-amber-100/80 to-amber-50/40 dark:from-amber-500/10 dark:to-amber-500/5">
					<CardContent className="pt-6">
						<div className="mb-1 flex items-center gap-2">
							<DollarSign className="h-4 w-4 text-muted-foreground" />
							<span className="text-muted-foreground text-sm">Actual Spend</span>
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
				<Card className="bg-linear-to-br from-violet-100/80 to-violet-50/40 dark:from-violet-500/10 dark:to-violet-500/5">
					<CardContent className="pt-6">
						<div className="text-muted-foreground mb-2 text-sm">
							Cost breakdown
						</div>
						<div className="space-y-1 text-sm">
							<div className="flex justify-between">
								<span className="text-muted-foreground">Linked</span>
								<span className="font-medium">
									$
									{costRecords
										.filter((c) => c.budget_item_id)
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
						</div>
					</CardContent>
				</Card>
			</div>

			{/* Budget table */}
			<Card className="min-w-0">
				<CardHeader className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
					<CardTitle className="text-lg min-w-0">Budget line items</CardTitle>
					<Button
						size="sm"
						className="shrink-0 w-full sm:w-auto"
						onClick={() => {
							setCategoryName("");
							setCategoryDialog({ open: true });
						}}
					>
						<FolderPlus className="mr-1.5 h-4 w-4" />
						Add category
					</Button>
				</CardHeader>
				<CardContent>
					{categories.length === 0 ? (
						<div className="py-12 text-center">
							<DollarSign className="text-muted-foreground mx-auto mb-4 h-12 w-12" />
							<p className="text-muted-foreground mb-4">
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
								Add category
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
												<div className="flex min-w-0 cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3 transition-colors hover:bg-muted/50">
													<div className="flex min-w-0 items-center gap-2">
														{isOpen ? (
															<ChevronDown className="h-4 w-4 shrink-0" />
														) : (
															<ChevronRight className="h-4 w-4 shrink-0" />
														)}
														<span className="min-w-0 truncate font-semibold">{cat.name}</span>
														<Badge
															variant="secondary"
															className="text-xs shrink-0"
														>
															{catItems.length} items
														</Badge>
													</div>
													<div className="flex shrink-0 items-center gap-2 sm:gap-4">
														<div className="text-right text-sm">
															<span className="font-semibold">
																${catBudget.toLocaleString()}
															</span>
															<span className="text-muted-foreground mx-1">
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
																setCategoryDialog({
																	open: true,
																	editing: cat,
																});
															}}
														>
															<Pencil className="h-3.5 w-3.5" />
														</Button>
														<Button
															size="sm"
															variant="ghost"
															className="text-destructive h-7 w-7 p-0"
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
													{/* Mobile: card list */}
													<div className="space-y-2 px-3 py-3 md:hidden">
														{catItems.length === 0 ? (
															<p className="text-muted-foreground py-6 text-center text-sm">
																No line items yet
															</p>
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
																	<div
																		key={item.id}
																		className="flex min-w-0 flex-col gap-2 rounded-lg border bg-muted/20 p-3"
																	>
																		<div className="flex flex-wrap items-center justify-between gap-2">
																			<span className="font-mono text-sm">
																				{item.cost_code || "—"}
																			</span>
																			<div className="flex items-center gap-1">
																				<Button
																					size="sm"
																					variant="ghost"
																					className="h-7 w-7 p-0"
																					title="Modify budget"
																					onClick={() => {
																						setModifyForm({
																							new_amount: item.budgeted_amount.toString(),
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
																					className="text-destructive h-7 w-7 p-0"
																					onClick={() => deleteItem(item.id)}
																				>
																					<Trash2 className="h-3.5 w-3.5" />
																				</Button>
																			</div>
																		</div>
																		<div className="min-w-0">
																			<div className="font-medium">{item.description}</div>
																			{item.notes && (
																				<div className="text-muted-foreground mt-0.5 text-xs">
																					{item.notes}
																				</div>
																			)}
																			{Number(item.budgeted_amount) > 0 && (
																				<Progress
																					value={Math.min(itemPct, 100)}
																					className="mt-1.5 h-1.5"
																				/>
																			)}
																		</div>
																		<div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
																			<span>
																				Budgeted: $
																				{Number(item.budgeted_amount).toLocaleString()}
																				{mods.length > 0 && (
																					<Button
																						size="sm"
																						variant="ghost"
																						className="ml-1 h-5 w-5 p-0"
																						onClick={() =>
																							setHistoryDialog({
																								open: true,
																								itemId: item.id,
																								itemDesc: item.description,
																							})
																						}
																					>
																						<History className="text-muted-foreground h-3 w-3" />
																					</Button>
																				)}
																			</span>
																			<span>Actual: ${itemActual.toLocaleString()}</span>
																			<span
																				className={
																					itemVariance < 0 ? "font-medium text-destructive" : ""
																				}
																			>
																				Variance: {itemVariance < 0 ? "-" : ""}$
																				{Math.abs(itemVariance).toLocaleString()}
																			</span>
																		</div>
																	</div>
																);
															})
														)}
													</div>

													{/* Desktop: table */}
													<div className="hidden md:block">
														<Table>
															<TableHeader>
																<TableRow>
																	<TableHead className="w-[100px]">
																		Code
																	</TableHead>
																	<TableHead>Description</TableHead>
																	<TableHead className="text-right w-[120px]">
																		Budgeted
																	</TableHead>
																	<TableHead className="text-right w-[120px]">
																		Actual
																	</TableHead>
																	<TableHead className="text-right w-[120px]">
																		Variance
																	</TableHead>
																	<TableHead className="text-right w-[80px]">
																		Actions
																	</TableHead>
																</TableRow>
															</TableHeader>
															<TableBody>
																{catItems.length === 0 ? (
																	<TableRow>
																		<TableCell
																			colSpan={6}
																			className="text-muted-foreground py-6 text-center"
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
																						<div className="text-muted-foreground mt-0.5 text-xs">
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
																								<History className="text-muted-foreground h-3 w-3" />
																							</Button>
																						)}
																					</div>
																				</TableCell>
																				<TableCell className="text-right">
																					$
																					{itemActual.toLocaleString()}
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
																									new_amount: item.budgeted_amount.toString(),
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
																							className="text-destructive h-7 w-7 p-0"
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
													</div>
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
															Add line item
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

			{/* Unlinked costs */}
			{unlinkedCosts.length > 0 && items.length > 0 && (
				<Card className="min-w-0">
					<CardHeader>
						<CardTitle className="flex items-center gap-2 text-lg">
							<LinkIcon className="h-5 w-5" />
							Unlinked costs ({unlinkedCosts.length})
						</CardTitle>
						<p className="text-muted-foreground text-sm">
							Link these costs to a budget line item for accurate tracking.
						</p>
					</CardHeader>
					<CardContent>
						{/* Mobile: card list */}
						<div className="space-y-2 md:hidden">
							{unlinkedCosts.slice(0, 20).map((cost) => (
								<div
									key={`${cost.source}-${cost.id}`}
									className="flex min-w-0 flex-col gap-2 rounded-lg border bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between"
								>
									<div className="min-w-0 flex-1">
										<Badge
											variant={sourceBadgeVariant(cost.source)}
											className="text-xs"
										>
											{sourceLabel(cost.source)}
										</Badge>
										<p className="mt-1 text-sm">{cost.description}</p>
										<p className="font-medium">${cost.amount.toLocaleString()}</p>
									</div>
									<Button
										size="sm"
										variant="outline"
										className="h-7 shrink-0 text-xs"
										onClick={() => {
											setLinkItemId(cost.budget_item_id ?? "none");
											setLinkDialog({ open: true, cost });
										}}
									>
										<LinkIcon className="mr-1 h-3 w-3" />
										Link
									</Button>
								</div>
							))}
						</div>
						{/* Desktop: table */}
						<div className="hidden md:block">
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
														setLinkItemId(
															cost.budget_item_id ?? "none",
														);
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
						</div>
						{unlinkedCosts.length > 20 && (
							<p className="text-muted-foreground mt-2 text-center text-sm">
								Showing 20 of {unlinkedCosts.length} unlinked costs
							</p>
						)}
					</CardContent>
				</Card>
			)}

			{/* Job → budget item mappings */}
			{items.length > 0 && jobMappings.length > 0 && (
				<Card className="min-w-0">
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
							Job default budget item (
							{jobMappings.filter((j) => j.default_budget_item_id).length}/
							{jobMappings.length} mapped)
						</CardTitle>
						<p className="text-muted-foreground text-sm">
							Assign a default budget line item to each job.
						</p>
					</CardHeader>
					{showJobMappings && (
						<CardContent>
							{/* Mobile: card list */}
							<div className="space-y-3 md:hidden">
								{jobMappings.map((job) => (
									<div
										key={job.id}
										className="flex min-w-0 flex-col gap-2 rounded-lg border bg-muted/20 p-3"
									>
										<div className="font-medium">{job.title}</div>
										<p className="text-muted-foreground text-sm">
											{job.trade_type?.replace(/_/g, " ") || "—"}
										</p>
										<Select
											value={job.default_budget_item_id || "none"}
											onValueChange={(v) =>
												saveJobMapping(job.id, v === "none" ? null : v)
											}
										>
											<SelectTrigger className="w-full">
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
									</div>
								))}
							</div>
							{/* Desktop: table */}
							<div className="hidden md:block">
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>Job</TableHead>
											<TableHead>Trade</TableHead>
											<TableHead>Default budget item</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{jobMappings.map((job) => (
											<TableRow key={job.id}>
												<TableCell className="font-medium">
													{job.title}
												</TableCell>
												<TableCell className="text-muted-foreground text-sm">
													{job.trade_type?.replace(/_/g, " ") || "—"}
												</TableCell>
												<TableCell>
													<Select
														value={
															job.default_budget_item_id || "none"
														}
														onValueChange={(v) =>
															saveJobMapping(
																job.id,
																v === "none" ? null : v,
															)
														}
													>
														<SelectTrigger className="max-w-xs w-full">
															<SelectValue placeholder="Not mapped" />
														</SelectTrigger>
														<SelectContent>
															<SelectItem value="none">
																Not mapped
															</SelectItem>
															{categories.map((cat) => {
																const catItems = items.filter(
																	(i) => i.category_id === cat.id,
																);
																return catItems.map((item) => (
																	<SelectItem
																		key={item.id}
																		value={item.id}
																	>
																		{cat.name} →{" "}
																		{item.cost_code
																			? `[${item.cost_code}] `
																			: ""}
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
							</div>
						</CardContent>
					)}
				</Card>
			)}

			{/* Category dialog */}
			<Dialog
				open={categoryDialog.open}
				onOpenChange={(o) => setCategoryDialog({ open: o })}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>
							{categoryDialog.editing
								? "Edit category"
								: "Add budget category"}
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

			{/* Item dialog */}
			<Dialog
				open={itemDialog.open}
				onOpenChange={(o) => setItemDialog({ open: o })}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>
							{itemDialog.editing
								? "Edit line item"
								: "Add line item"}
						</DialogTitle>
					</DialogHeader>
					<div className="space-y-3">
						<div>
							<label className="font-medium text-sm">Cost code</label>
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
							<label className="font-medium text-sm">
								Budgeted amount ($)
							</label>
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

			{/* Modify budget dialog */}
			<Dialog
				open={modifyDialog.open}
				onOpenChange={(o) => setModifyDialog({ open: o })}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Modify budget</DialogTitle>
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
									$
									{Number(
										modifyDialog.item.budgeted_amount,
									).toLocaleString()}
								</span>
							</div>
							<div>
								<label className="font-medium text-sm">New amount ($)</label>
								<Input
									type="number"
									value={modifyForm.new_amount}
									onChange={(e) =>
										setModifyForm((p) => ({
											...p,
											new_amount: e.target.value,
										}))
									}
								/>
							</div>
							<div>
								<label className="font-medium text-sm">
									Reason for change
								</label>
								<Textarea
									placeholder="Why is this budget being modified?"
									value={modifyForm.reason}
									onChange={(e) =>
										setModifyForm((p) => ({
											...p,
											reason: e.target.value,
										}))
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
							Modify budget
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* Link cost dialog */}
			<Dialog
				open={linkDialog.open}
				onOpenChange={(o) => setLinkDialog({ open: o })}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Link cost to budget item</DialogTitle>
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
										$
										{linkDialog.cost.amount.toLocaleString()}
									</span>
								</div>
								<p className="text-muted-foreground mt-1">
									{linkDialog.cost.description}
								</p>
							</div>
							<div>
								<label className="font-medium text-sm">
									Assign to budget item
								</label>
								<Select
									value={linkItemId || "none"}
									onValueChange={setLinkItemId}
								>
									<SelectTrigger>
										<SelectValue placeholder="Select a budget item..." />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="none">Not linked</SelectItem>
										{categories.map((cat) => {
											const catItems = items.filter(
												(i) => i.category_id === cat.id,
											);
											return catItems.map((item) => (
												<SelectItem
													key={item.id}
													value={item.id}
												>
													{cat.name} →{" "}
													{item.cost_code
														? `[${item.cost_code}] `
														: ""}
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
						<Button onClick={saveCostLink} disabled={saving}>
							Link
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>

			{/* History dialog */}
			<Dialog
				open={historyDialog.open}
				onOpenChange={(o) => setHistoryDialog({ open: o })}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Modification history</DialogTitle>
					</DialogHeader>
					{historyDialog.itemId && (
						<div className="space-y-2">
							<p className="text-muted-foreground mb-3 text-sm">
								{historyDialog.itemDesc}
							</p>
							{itemModifications(historyDialog.itemId).map((m) => (
								<div
									key={m.id}
									className="rounded border p-3 text-sm"
								>
									<div className="flex justify-between">
										<span>
											$
											{Number(m.previous_amount).toLocaleString()}{" "}
											→ $
											{Number(m.new_amount).toLocaleString()}
										</span>
										<span className="text-muted-foreground text-xs">
											{new Date(m.created_at).toLocaleDateString()}
										</span>
									</div>
									{m.reason && (
										<p className="text-muted-foreground mt-1">{m.reason}</p>
									)}
								</div>
							))}
							{itemModifications(historyDialog.itemId).length === 0 && (
								<p className="text-muted-foreground py-4 text-center">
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
