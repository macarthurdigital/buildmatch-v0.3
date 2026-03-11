import { Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import Link from "next/link";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { useBuilderSubscription } from "@/hooks/useBuilderSubscription";

interface TrialExpiredActionGuardProps {
	children: ReactNode;
	/** Which tier is needed to unlock this action */
	requiredTier?: "pro" | "premium";
	/** Custom tooltip message */
	tooltipMessage?: string;
}

/**
 * Wraps action buttons (Create New, Upload, New Entry) to disable them
 * when the builder's trial has expired. The button is still visible but
 * clicking shows an upgrade tooltip instead.
 */
export function TrialExpiredActionGuard({
	children,
	requiredTier = "pro",
	tooltipMessage,
}: TrialExpiredActionGuardProps) {
	const { status, loading } = useBuilderSubscription();

	if (loading || !status) return <>{children}</>;

	// Allow actions during trial or with active subscription
	if (status.trial_active || status.subscription_active) {
		return <>{children}</>;
	}

	// Trial expired: wrap with disabled tooltip
	if (status.trial_expired) {
		const tierLabel = requiredTier === "premium" ? "Premium" : "Pro";
		const message =
			tooltipMessage || `Upgrade to ${tierLabel} to continue adding records.`;

		return (
			<TooltipProvider>
				<Tooltip>
					<TooltipTrigger asChild>
						<div className="inline-flex">
							<div className="pointer-events-none opacity-50">{children}</div>
						</div>
					</TooltipTrigger>
					<TooltipContent className="max-w-xs">
						<div className="flex items-start gap-2">
							<Sparkles className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
							<div>
								<p className="font-medium text-sm">{message}</p>
								<Link
									href="/builder/premium"
									className="mt-1 inline-block text-primary text-xs hover:underline"
								>
									View Plans →
								</Link>
							</div>
						</div>
					</TooltipContent>
				</Tooltip>
			</TooltipProvider>
		);
	}

	return <>{children}</>;
}
