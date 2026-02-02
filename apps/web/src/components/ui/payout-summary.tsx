import { ChevronDown, ChevronUp } from "lucide-react";
import { useMemo, useState } from "react";
import { formatCurrency } from "@/lib/gst";

export interface PayoutSummaryBreakdownItem {
	label: string;
	value: number | string;
	hint?: string;
}

interface PayoutSummaryProps {
	builderPaysIncGst: number;
	buildMatchFeeIncGst: number;
	youGetPaidNet: number;
	breakdownItems?: PayoutSummaryBreakdownItem[];
	className?: string;
}

export function PayoutSummary({
	builderPaysIncGst,
	buildMatchFeeIncGst,
	youGetPaidNet,
	breakdownItems = [],
	className = "",
}: PayoutSummaryProps) {
	const [open, setOpen] = useState(false);

	const safe = useMemo(() => {
		const round2 = (n: number) => Math.round(n * 100) / 100;
		const builder = round2(Number(builderPaysIncGst) || 0);
		const fee = round2(Math.max(0, Number(buildMatchFeeIncGst) || 0));
		// Always reconcile the displayed net to (builder - fee) so the three numbers add up.
		const you = round2(builder - fee);
		return { builder, fee, you, rawYou: round2(Number(youGetPaidNet) || 0) };
	}, [builderPaysIncGst, buildMatchFeeIncGst, youGetPaidNet]);

	return (
		<div
			className={`rounded-xl border border-border bg-muted/30 p-4 ${className}`}
		>
			<div className="space-y-3">
				<div className="flex items-baseline justify-between gap-4">
					<p className="text-muted-foreground text-sm">Builder Pays</p>
					<p className="font-semibold text-sm tabular-nums">
						{formatCurrency(safe.builder)}
					</p>
				</div>

				<div className="flex items-baseline justify-between gap-4">
					<p className="text-muted-foreground text-sm">BuildMatch Fee</p>
					<p className="font-semibold text-muted-foreground text-sm tabular-nums">
						-{formatCurrency(safe.fee)}
					</p>
				</div>

				<div className="h-px w-full bg-border" />

				<div className="flex items-end justify-between gap-4">
					<div>
						<p className="text-muted-foreground text-sm">You Get Paid</p>
						<p className="text-muted-foreground text-xs">(net)</p>
					</div>
					<p className="font-bold text-foreground text-xl tabular-nums sm:text-2xl">
						{formatCurrency(safe.you)}
					</p>
				</div>
			</div>

			{breakdownItems.length > 0 && (
				<div className="mt-3">
					<button
						type="button"
						onClick={() => setOpen((v) => !v)}
						className="inline-flex items-center gap-2 font-medium text-primary text-sm underline-offset-4 hover:underline"
					>
						{open ? "Hide breakdown" : "View breakdown"}
						{open ? (
							<ChevronUp className="h-4 w-4" />
						) : (
							<ChevronDown className="h-4 w-4" />
						)}
					</button>

					{open && (
						<div className="mt-3 rounded-lg border border-border bg-background/60 p-3">
							<div className="space-y-2">
								{breakdownItems.map((item, idx) => (
									<div
										key={`${item.label}-${idx}`}
										className="flex items-start justify-between gap-4"
									>
										<div className="min-w-0">
											<p className="text-muted-foreground text-sm">
												{item.label}
											</p>
											{item.hint && (
												<p className="text-muted-foreground text-xs">
													{item.hint}
												</p>
											)}
										</div>
										<p className="font-medium text-foreground text-sm tabular-nums">
											{typeof item.value === "number"
												? formatCurrency(item.value)
												: item.value}
										</p>
									</div>
								))}
							</div>
						</div>
					)}
				</div>
			)}
		</div>
	);
}
