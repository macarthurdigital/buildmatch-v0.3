"use client";

interface InvoiceTotalsProps {
	subtotal: number;
	marginAmount?: number;
	gstAmount: number;
	total: number;
	gstIncluded: boolean;
	showMargin: boolean;
}

function formatCurrency(value: number): string {
	return `$${Number(value).toLocaleString("en-AU", { minimumFractionDigits: 2 })}`;
}

export function InvoiceTotals({
	subtotal,
	marginAmount = 0,
	gstAmount,
	total,
	gstIncluded,
	showMargin,
}: InvoiceTotalsProps) {
	return (
		<div className="space-y-2 border-t pt-4">
			<div className="flex justify-between text-sm">
				<span className="text-muted-foreground">Subtotal</span>
				<span className="font-medium">{formatCurrency(subtotal)}</span>
			</div>
			{showMargin && (
				<div className="flex justify-between text-sm">
					<span className="text-muted-foreground">Margin</span>
					<span className="font-medium">{formatCurrency(marginAmount)}</span>
				</div>
			)}
			{gstIncluded && (
				<div className="flex justify-between text-sm">
					<span className="text-muted-foreground">GST</span>
					<span className="font-medium">{formatCurrency(gstAmount)}</span>
				</div>
			)}
			<div className="flex justify-between border-t pt-2 font-semibold text-base">
				<span>Total</span>
				<span>{formatCurrency(total)}</span>
			</div>
		</div>
	);
}
