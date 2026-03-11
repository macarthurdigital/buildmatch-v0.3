"use client";
import { CheckCircle, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";

interface PaysOnTimeBadgeProps {
	avgRating?: number | null;
	avgDaysToPay?: number | null;
	size?: "sm" | "md";
}

export default function PaysOnTimeBadge({
	avgRating,
	avgDaysToPay,
	size = "md",
}: PaysOnTimeBadgeProps) {
	// Only show if rating is 4.0 or higher (Avg 4★+ earns badge)
	if (avgRating === null || avgRating === undefined || avgRating < 4) {
		return null;
	}

	const iconSize = size === "sm" ? "h-3 w-3" : "h-4 w-4";
	const textSize = size === "sm" ? "text-xs" : "text-sm";

	return (
		<TooltipProvider>
			<Tooltip>
				<TooltipTrigger asChild>
					<Badge
						variant="outline"
						className={`border-green-200 bg-green-50 text-green-700 hover:bg-green-100 ${textSize} gap-1`}
					>
						<CheckCircle className={iconSize} />
						Pays on Time
					</Badge>
				</TooltipTrigger>
				<TooltipContent>
					<div className="text-sm">
						<div className="flex items-center gap-1 font-medium">
							<Clock className="h-3 w-3" />
							Payment Speed: {avgRating?.toFixed(1)} ★
						</div>
						{avgDaysToPay !== null && avgDaysToPay !== undefined && (
							<div className="text-muted-foreground">
								Average {avgDaysToPay} days to approve payments
							</div>
						)}
					</div>
				</TooltipContent>
			</Tooltip>
		</TooltipProvider>
	);
}
