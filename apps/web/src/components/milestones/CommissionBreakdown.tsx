/**
 * CommissionBreakdown component for displaying commission calculation details
 * 
 * Displays commission rate, reason (large_job, repeat_3_plus, standard), and referral discount
 * if applied. Data comes from payment intent metadata (commission_rate, commission_reason, discount_applied).
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Info } from "lucide-react";
import { PLATFORM_FEE_LABEL } from "@/lib/platform-fees";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";

interface CommissionBreakdownProps {
	totalAmount: number; // In cents
	commissionRate: number; // As decimal (e.g., 0.1 for 10%)
	commissionReason?: "large_job" | "repeat_3_plus" | "standard";
	discountApplied?: boolean;
	applicationFee?: number; // In cents
	className?: string;
}

export function CommissionBreakdown({
	totalAmount,
	commissionRate,
	commissionReason,
	discountApplied,
	applicationFee,
	className,
}: CommissionBreakdownProps) {
	const totalDollars = totalAmount / 100;
	const feeAmount = applicationFee || Math.round(totalAmount * commissionRate);
	const netAmount = totalAmount - feeAmount;

	const getReasonLabel = () => {
		switch (commissionReason) {
			case "large_job":
				return "Large Job Discount";
			case "repeat_3_plus":
				return "Repeat Customer Discount";
			case "standard":
			default:
				return "Standard Rate";
		}
	};

	const getReasonDescription = () => {
		switch (commissionReason) {
			case "large_job":
				return "Jobs over $75,000 receive a reduced commission rate";
			case "repeat_3_plus":
				return "Builders with 3+ completed jobs receive a reduced rate";
			case "standard":
			default:
				return "Standard platform commission rate";
		}
	};

	return (
		<Card className={className}>
			<CardHeader className="pb-3">
				<CardTitle className="text-sm font-medium">Payment Breakdown</CardTitle>
			</CardHeader>
			<CardContent className="space-y-3">
				{/* Total Amount */}
				<div className="flex items-center justify-between">
					<span className="text-muted-foreground text-sm">Total Amount</span>
					<span className="font-medium">${totalDollars.toLocaleString()}</span>
				</div>

				{/* Commission Rate */}
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-1">
						<span className="text-muted-foreground text-sm">
							Commission Rate
						</span>
						<TooltipProvider>
							<Tooltip>
								<TooltipTrigger asChild>
									<Info className="h-3 w-3 cursor-help text-muted-foreground" />
								</TooltipTrigger>
								<TooltipContent>
									<div className="space-y-1">
										<p className="font-medium">{getReasonLabel()}</p>
										<p className="text-xs">{getReasonDescription()}</p>
										{discountApplied && (
											<p className="text-xs text-green-600">
												Referral discount applied
											</p>
										)}
									</div>
								</TooltipContent>
							</Tooltip>
						</TooltipProvider>
					</div>
					<div className="flex items-center gap-2">
						<span className="font-medium">
							{(commissionRate * 100).toFixed(1)}%
						</span>
						<Badge variant="outline" className="text-xs">
							{getReasonLabel()}
						</Badge>
					</div>
				</div>

				{/* Platform Fee */}
				<div className="flex items-center justify-between border-t pt-2">
					<span className="text-muted-foreground text-sm">{PLATFORM_FEE_LABEL}</span>
					<span className="font-medium">
						-${(feeAmount / 100).toLocaleString()}
					</span>
				</div>

				{/* Net to Subcontractor */}
				<div className="flex items-center justify-between border-t pt-2">
					<span className="font-medium text-sm">Net to Subcontractor</span>
					<span className="font-bold text-green-600">
						${(netAmount / 100).toLocaleString()}
					</span>
				</div>
			</CardContent>
		</Card>
	);
}
