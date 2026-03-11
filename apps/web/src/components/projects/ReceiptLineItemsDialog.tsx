"use client";

import { Loader2, Plus, Tag, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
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
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import type { ProjectDocument } from "@/lib/projectTypes";

const DEFAULT_CATEGORIES = [
	"Materials",
	"Labour",
	"Plant & Equipment",
	"Subcontractor",
	"Permits & Fees",
	"Transport",
	"Waste Removal",
	"Other",
];

interface LineItem {
	id: string;
	category: string;
	description: string;
	cost: string;
	marginPercent: string;
}

interface ReceiptLineItemsDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	projectId: string;
	receipt: ProjectDocument | null;
	defaultMarginPercent: number;
}

export default function ReceiptLineItemsDialog({
	open,
	onOpenChange,
	projectId,
	receipt,
	defaultMarginPercent,
}: ReceiptLineItemsDialogProps) {
	const [lineItems, setLineItems] = useState<LineItem[]>([]);
	const [saving, setSaving] = useState(false);
	const [customCategories, setCustomCategories] = useState<string[]>([]);
	const [newCategory, setNewCategory] = useState("");
	const [showAddCategory, setShowAddCategory] = useState(false);

	// Fetch custom categories for this project
	useEffect(() => {
		if (!open || !projectId) return;
		supabase
			.from("project_cost_categories")
			.select("name")
			.eq("project_id", projectId)
			.order("name")
			.then(({ data }) => {
				setCustomCategories((data || []).map((c: any) => c.name));
			});
	}, [open, projectId]);

	// Reset when opening with a new receipt
	useEffect(() => {
		if (open && receipt) {
			setLineItems([createEmptyItem()]);
		}
	}, [open, receipt]);

	const allCategories = [
		...DEFAULT_CATEGORIES,
		...customCategories.filter((c) => !DEFAULT_CATEGORIES.includes(c)),
	];

	const createEmptyItem = useCallback(
		(): LineItem => ({
			id: crypto.randomUUID(),
			category: "Materials",
			description: "",
			cost: "",
			marginPercent: String(defaultMarginPercent),
		}),
		[defaultMarginPercent],
	);

	const addLineItem = () => {
		setLineItems((prev) => [...prev, createEmptyItem()]);
	};

	const removeLineItem = (id: string) => {
		setLineItems((prev) => prev.filter((item) => item.id !== id));
	};

	const updateLineItem = (id: string, field: keyof LineItem, value: string) => {
		setLineItems((prev) =>
			prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
		);
	};

	const handleAddCustomCategory = async () => {
		const trimmed = newCategory.trim();
		if (!trimmed) return;
		if (allCategories.includes(trimmed)) {
			toast.error("Category already exists");
			return;
		}

		const { error } = await supabase
			.from("project_cost_categories")
			.insert({ project_id: projectId, name: trimmed });

		if (error) {
			toast.error("Failed to add category");
			return;
		}

		setCustomCategories((prev) => [...prev, trimmed]);
		setNewCategory("");
		setShowAddCategory(false);
		toast.success(`Category "${trimmed}" added`);
	};

	const calculateTotal = (cost: string, marginPercent: string) => {
		const c = Number.parseFloat(cost) || 0;
		const m = Number.parseFloat(marginPercent) || 0;
		const marginAmt = c * (m / 100);
		return { marginAmount: marginAmt, total: c + marginAmt };
	};

	const grandTotal = lineItems.reduce((sum, item) => {
		const { total } = calculateTotal(item.cost, item.marginPercent);
		return sum + total;
	}, 0);

	const handleSave = async () => {
		const validItems = lineItems.filter(
			(item) => item.description.trim() && Number.parseFloat(item.cost) > 0,
		);
		if (validItems.length === 0) {
			toast.error("Add at least one item with a description and cost");
			return;
		}
		if (!receipt) return;

		setSaving(true);
		try {
			const inserts = validItems.map((item) => ({
				project_id: projectId,
				receipt_document_id: receipt.id,
				receipt_url: receipt.url,
				receipt_name: receipt.name,
				category: item.category,
				description: item.description.trim(),
				cost: Number.parseFloat(item.cost),
				margin_percent: Number.parseFloat(item.marginPercent) || 0,
			}));

			const { error } = await supabase
				.from("project_receipt_items")
				.insert(inserts);

			if (error) throw error;

			toast.success(`${validItems.length} line item(s) saved`);
			onOpenChange(false);
		} catch (error: any) {
			toast.error(error.message || "Failed to save line items");
		} finally {
			setSaving(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[700px]">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<Tag className="h-5 w-5" />
						Add Cost Items
					</DialogTitle>
					<DialogDescription>
						Itemise costs from <strong>{receipt?.name}</strong> to track margins
						and create client invoices.
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-4 py-2">
					{lineItems.map((item, index) => (
						<div
							key={item.id}
							className="space-y-3 rounded-lg border bg-muted/30 p-3"
						>
							<div className="flex items-center justify-between">
								<span className="font-medium text-muted-foreground text-sm">
									Item {index + 1}
								</span>
								{lineItems.length > 1 && (
									<Button
										variant="ghost"
										size="icon"
										className="h-7 w-7"
										onClick={() => removeLineItem(item.id)}
									>
										<Trash2 className="h-4 w-4 text-destructive" />
									</Button>
								)}
							</div>
							<div className="grid grid-cols-2 gap-3">
								<div className="space-y-1">
									<Label className="text-xs">Category</Label>
									<Select
										value={item.category}
										onValueChange={(val) =>
											updateLineItem(item.id, "category", val)
										}
									>
										<SelectTrigger className="h-9">
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											{allCategories.map((cat) => (
												<SelectItem key={cat} value={cat}>
													{cat}
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</div>
								<div className="space-y-1">
									<Label className="text-xs">Description</Label>
									<Input
										className="h-9"
										placeholder="e.g. Timber framing supply"
										value={item.description}
										onChange={(e) =>
											updateLineItem(item.id, "description", e.target.value)
										}
									/>
								</div>
							</div>
							<div className="grid grid-cols-3 gap-3">
								<div className="space-y-1">
									<Label className="text-xs">Cost ($)</Label>
									<Input
										className="h-9"
										type="number"
										min="0"
										step="0.01"
										placeholder="0.00"
										value={item.cost}
										onChange={(e) =>
											updateLineItem(item.id, "cost", e.target.value)
										}
									/>
								</div>
								<div className="space-y-1">
									<Label className="text-xs">Margin (%)</Label>
									<Input
										className="h-9"
										type="number"
										min="0"
										step="0.5"
										value={item.marginPercent}
										onChange={(e) =>
											updateLineItem(item.id, "marginPercent", e.target.value)
										}
									/>
								</div>
								<div className="space-y-1">
									<Label className="text-xs">Total</Label>
									<div className="flex h-9 items-center rounded-md bg-muted px-3 font-medium text-sm">
										$
										{calculateTotal(
											item.cost,
											item.marginPercent,
										).total.toFixed(2)}
									</div>
								</div>
							</div>
						</div>
					))}

					<Button
						variant="outline"
						size="sm"
						onClick={addLineItem}
						className="w-full"
					>
						<Plus className="mr-2 h-4 w-4" />
						Add Line Item
					</Button>

					{/* Custom category */}
					{!showAddCategory ? (
						<Button
							variant="ghost"
							size="sm"
							onClick={() => setShowAddCategory(true)}
							className="text-muted-foreground text-xs"
						>
							+ Add custom category
						</Button>
					) : (
						<div className="flex items-end gap-2">
							<div className="flex-1 space-y-1">
								<Label className="text-xs">New Category</Label>
								<Input
									className="h-8"
									value={newCategory}
									onChange={(e) => setNewCategory(e.target.value)}
									placeholder="e.g. Temporary Works"
									onKeyDown={(e) =>
										e.key === "Enter" && handleAddCustomCategory()
									}
								/>
							</div>
							<Button
								size="sm"
								className="h-8"
								onClick={handleAddCustomCategory}
							>
								Add
							</Button>
							<Button
								size="sm"
								variant="ghost"
								className="h-8"
								onClick={() => setShowAddCategory(false)}
							>
								Cancel
							</Button>
						</div>
					)}

					<Separator />

					<div className="flex items-center justify-between font-semibold text-sm">
						<span>Grand Total (inc. margin)</span>
						<span className="text-lg">${grandTotal.toFixed(2)}</span>
					</div>
				</div>

				<DialogFooter className="gap-2">
					<Button variant="outline" onClick={() => onOpenChange(false)}>
						Skip
					</Button>
					<Button onClick={handleSave} disabled={saving}>
						{saving ? (
							<>
								<Loader2 className="mr-2 h-4 w-4 animate-spin" />
								Saving...
							</>
						) : (
							"Save Line Items"
						)}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
