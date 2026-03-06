"use client";

import { Badge } from "@/components/ui/badge";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { CheckCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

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
						className={cn(
							"border-primary/30 bg-primary/10 text-primary hover:bg-primary/20",
							textSize,
							"gap-1",
						)}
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
						{avgDaysToPay != null && (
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
