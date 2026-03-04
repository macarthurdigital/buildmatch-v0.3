"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { MaterialItem } from "@/lib/time-log-types";

interface MaterialItemsFieldProps {
	value: MaterialItem[];
	onChange: (value: MaterialItem[]) => void;
	disabled?: boolean;
}

export function MaterialItemsField({
	value,
	onChange,
	disabled = false,
}: MaterialItemsFieldProps) {
	const addRow = () => {
		if (value.length >= 20) return;
		onChange([...value, { description: "", amount: 0 }]);
	};

	const removeRow = (index: number) => {
		onChange(value.filter((_, i) => i !== index));
	};

	const updateRow = (index: number, field: keyof MaterialItem, fieldValue: string | number) => {
		const next = [...value];
		next[index] = { ...next[index], [field]: fieldValue };
		onChange(next);
	};

	return (
		<div className="space-y-2">
			<div className="flex items-center justify-between">
				<Label>Materials</Label>
				<Button
					type="button"
					variant="ghost"
					size="sm"
					onClick={addRow}
					disabled={disabled || value.length >= 20}
					className="text-xs"
				>
					<Plus className="mr-1 h-3 w-3" />
					Add material
				</Button>
			</div>
			{value.length === 0 ? (
				<p className="text-muted-foreground text-sm">No materials added. Optional.</p>
			) : (
				<div className="space-y-2">
					{value.map((item, index) => (
						<div
							key={index}
							className="flex items-center gap-2 rounded-lg bg-secondary/30 p-2"
						>
							<Input
								placeholder="Description"
								value={item.description}
								onChange={(e) => updateRow(index, "description", e.target.value)}
								disabled={disabled}
								className="flex-1 text-sm"
							/>
							<Input
								type="number"
								placeholder="Amount"
								min={0}
								step={0.01}
								value={item.amount === 0 ? "" : item.amount}
								onChange={(e) =>
									updateRow(index, "amount", Number(e.target.value) || 0)
								}
								disabled={disabled}
								className="w-24 text-sm"
							/>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								onClick={() => removeRow(index)}
								disabled={disabled}
								className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
							>
								<Trash2 className="h-4 w-4" />
							</Button>
						</div>
					))}
				</div>
			)}
		</div>
	);
}
