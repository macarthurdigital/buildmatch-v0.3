"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { formatCurrency } from "@/lib/gst";

export interface RateItem {
	description: string;
	unit: string;
	unit_rate: number;
	estimated_quantity: number;
}

const COMMON_UNITS = [
	"m²",
	"m",
	"each",
	"kg",
	"tonne",
	"litre",
	"hour",
	"day",
	"lot",
	"lineal m",
];

interface RateScheduleFormProps {
	items: RateItem[];
	onChange: (items: RateItem[]) => void;
}

export default function RateScheduleForm({
	items,
	onChange,
}: RateScheduleFormProps) {
	const addItem = () => {
		onChange([
			...items,
			{ description: "", unit: "each", unit_rate: 0, estimated_quantity: 0 },
		]);
	};

	const removeItem = (index: number) => {
		onChange(items.filter((_, i) => i !== index));
	};

	const updateItem = (
		index: number,
		field: keyof RateItem,
		value: string | number,
	) => {
		const updated = [...items];
		updated[index] = { ...updated[index], [field]: value };
		onChange(updated);
	};

	const total = items.reduce(
		(sum, item) => sum + item.unit_rate * item.estimated_quantity,
		0,
	);

	return (
		<div className="space-y-3">
			<div className="flex items-center justify-between">
				<Label className="font-medium text-sm">Rate Schedule</Label>
				<Button type="button" variant="outline" size="sm" onClick={addItem}>
					<Plus className="mr-1 h-3.5 w-3.5" />
					Add Item
				</Button>
			</div>

			{items.length === 0 && (
				<p className="rounded-lg border border-dashed py-4 text-center text-muted-foreground text-sm">
					Add rate items to define your pricing schedule
				</p>
			)}

			{items.map((item, index) => (
				<div
					key={index}
					className="space-y-3 rounded-lg border bg-muted/10 p-3"
				>
					<div className="flex items-start justify-between gap-2">
						<div className="flex-1 space-y-2">
							<Input
								placeholder="Description (e.g. Tiling, Plastering)"
								value={item.description}
								onChange={(e) =>
									updateItem(index, "description", e.target.value)
								}
								required
							/>
						</div>
						<Button
							type="button"
							variant="ghost"
							size="icon"
							className="shrink-0 text-muted-foreground hover:text-destructive"
							onClick={() => removeItem(index)}
						>
							<Trash2 className="h-4 w-4" />
						</Button>
					</div>
					<div className="grid grid-cols-3 gap-2">
						<div className="space-y-1">
							<Label className="text-muted-foreground text-xs">Unit</Label>
							<Select
								value={item.unit}
								onValueChange={(v) => updateItem(index, "unit", v)}
							>
								<SelectTrigger className="h-9">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{COMMON_UNITS.map((u) => (
										<SelectItem key={u} value={u}>
											{u}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
						<div className="space-y-1">
							<Label className="text-muted-foreground text-xs">
								Rate ($/{item.unit})
							</Label>
							<Input
								type="number"
								placeholder="0"
								value={item.unit_rate || ""}
								onChange={(e) =>
									updateItem(
										index,
										"unit_rate",
										Number.parseFloat(e.target.value) || 0,
									)
								}
								min="0"
								step="0.01"
								className="h-9"
							/>
						</div>
						<div className="space-y-1">
							<Label className="text-muted-foreground text-xs">Est. Qty</Label>
							<Input
								type="number"
								placeholder="0"
								value={item.estimated_quantity || ""}
								onChange={(e) =>
									updateItem(
										index,
										"estimated_quantity",
										Number.parseFloat(e.target.value) || 0,
									)
								}
								min="0"
								step="0.01"
								className="h-9"
							/>
						</div>
					</div>
					{item.unit_rate > 0 && item.estimated_quantity > 0 && (
						<div className="text-right text-muted-foreground text-xs">
							Line total:{" "}
							<span className="font-medium text-foreground">
								{formatCurrency(item.unit_rate * item.estimated_quantity)}
							</span>
						</div>
					)}
				</div>
			))}

			{items.length > 0 && total > 0 && (
				<div className="space-y-1 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-500/20 dark:bg-amber-500/10">
					<div className="flex items-center justify-between">
						<span className="font-medium text-sm">Estimated Total</span>
						<span className="font-bold text-lg tabular-nums">
							{formatCurrency(total)}
						</span>
					</div>
					<p className="text-muted-foreground text-xs">
						Estimate only — final amount based on actual quantities completed
					</p>
				</div>
			)}
		</div>
	);
}
