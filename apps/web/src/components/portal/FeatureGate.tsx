import { Archive, ArrowRight, Lock, Sparkles } from "lucide-react";
import { type ReactNode, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import {
	type BuilderFeature,
	getRequiredTier,
	useFeatureAccess,
} from "@/hooks/useFeatureAccess";

interface FeatureGateProps {
	feature: BuilderFeature;
	children: ReactNode;
	/** Optional custom title for the upgrade prompt */
	title?: string;
	/** Optional custom description */
	description?: string;
}

const FEATURE_LABELS: Record<BuilderFeature, string> = {
	calendar: "Calendar & Scheduling",
	site_diary: "Site Diary",
	defects: "Defect Tracking",
	client_invoicing: "Client Invoicing",
	project_reports: "Project Reports",
	analytics: "Analytics",
};

const TIER_LABELS: Record<string, string> = {
	pro: "Pro",
	premium: "Premium",
};

export default function FeatureGate({
	feature,
	children,
	title,
	description,
}: FeatureGateProps) {
	const { hasAccess, trialExpired, currentTier, requiredTier, loading } =
		useFeatureAccess(feature);
	const [showUpgradeDialog, setShowUpgradeDialog] = useState(false);

	if (loading) return <>{children}</>;

	// Full access (paid subscriber or active trial)
	if (hasAccess && !trialExpired) return <>{children}</>;

	const featureLabel = FEATURE_LABELS[feature] || feature;
	const tierLabel = TIER_LABELS[requiredTier] || requiredTier;

	// Trial expired: read-only archive mode — content is visible but actions are blocked
	if (trialExpired) {
		return (
			<>
				<div className="relative">
					{/* Visible content with "Plan Expired" badge */}
					<div className="relative">
						<div className="absolute top-3 right-3 z-10">
							<TooltipProvider>
								<Tooltip>
									<TooltipTrigger asChild>
										<Link href="/builder/premium">
											<Badge
												variant="outline"
												className="cursor-pointer gap-1 border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-400"
											>
												<Archive className="h-3 w-3" />
												Plan Expired
											</Badge>
										</Link>
									</TooltipTrigger>
									<TooltipContent>
										<p>
											Your trial has ended. Subscribe to continue creating new
											records.
										</p>
									</TooltipContent>
								</Tooltip>
							</TooltipProvider>
						</div>
						{children}
					</div>
				</div>
			</>
		);
	}

	// No access at all (starter tier, never had trial access to this feature)
	return (
		<>
			<div className="relative">
				{/* Fully visible preview content */}
				<div className="pointer-events-none select-none" aria-hidden>
					{children}
				</div>

				{/* Transparent click-interceptor overlay */}
				<div
					className="absolute inset-0 z-10 cursor-pointer"
					onClick={() => setShowUpgradeDialog(true)}
				/>
			</div>

			{/* Upgrade prompt dialog */}
			<Dialog open={showUpgradeDialog} onOpenChange={setShowUpgradeDialog}>
				<DialogContent className="max-w-md text-center">
					<DialogHeader className="items-center">
						<div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
							<Lock className="h-7 w-7 text-primary" />
						</div>
						<DialogTitle className="text-xl">
							{title || `${featureLabel} requires ${tierLabel}`}
						</DialogTitle>
						<DialogDescription className="text-sm">
							{description ||
								`This is a preview of ${featureLabel.toLowerCase()}. Upgrade to the ${tierLabel} plan to start using this feature and other powerful tools for your business.`}
						</DialogDescription>
					</DialogHeader>
					<div className="mt-2 flex flex-col gap-3">
						<Button asChild size="lg">
							<Link href="/builder/premium">
								<Sparkles className="mr-2 h-4 w-4" />
								Upgrade to {tierLabel}
								<ArrowRight className="ml-2 h-4 w-4" />
							</Link>
						</Button>
						<p className="text-muted-foreground text-xs">
							You're currently on the{" "}
							<span className="font-medium capitalize">{currentTier}</span> plan
						</p>
					</div>
				</DialogContent>
			</Dialog>
		</>
	);
}
