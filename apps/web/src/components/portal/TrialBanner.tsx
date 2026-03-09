"use client";

import Link from "next/link";
import { AlertTriangle, Clock, Sparkles } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	type BuilderSubscriptionStatus,
	useBuilderSubscription,
} from "@/hooks/useBuilderSubscription";
import { cn } from "@/lib/utils";

interface TrialBannerProps {
	status?: BuilderSubscriptionStatus | null;
	compact?: boolean;
}

export function TrialBanner({ status: providedStatus, compact = false }: TrialBannerProps) {
	const { status: fetchedStatus, loading } = useBuilderSubscription();
	const status = providedStatus ?? fetchedStatus;

	if (!providedStatus && loading) return null;
	if (!status) return null;

	// Don't show for paid subscribers
	if (status.subscription_active) return null;

	const { trial_active, trial_expired, trial_days_remaining } = status;

	// Trial expired
	if (trial_expired) {
		return (
			<Alert className="border-amber-500/50 bg-amber-50 dark:bg-amber-900/20">
				<AlertTriangle className="h-4 w-4 text-amber-600" />
				<AlertDescription className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<span className="font-medium text-amber-800 dark:text-amber-200">
							Your 90-day trial has ended.
						</span>
						<span className="ml-1 text-amber-700 dark:text-amber-300">
							Your existing data is safe. Subscribe to continue creating new
							jobs, diary entries, and invoices.
						</span>
					</div>
					<Link href="/builder/premium">
						<Button size="sm" className="whitespace-nowrap">
							<Sparkles className="mr-1 h-4 w-4" />
							Choose a Plan
						</Button>
					</Link>
				</AlertDescription>
			</Alert>
		);
	}

	// Active trial
	if (trial_active) {
		const urgentThreshold = 14;
		const isUrgent = trial_days_remaining <= urgentThreshold;

		if (compact) {
			return (
				<Alert className="border-sky-200 bg-slate-50 dark:border-sky-800/60 dark:bg-slate-900/40">
					<Clock className="h-4 w-4 text-slate-700 dark:text-slate-200" />
					<AlertDescription className="text-[15px] text-slate-800 dark:text-slate-100">
						<span className="font-semibold">
							{trial_days_remaining} day{trial_days_remaining !== 1 ? "s" : ""} left
						</span>{" "}
						on your free trial - you have full access to all features.
					</AlertDescription>
				</Alert>
			);
		}

		return (
			<Alert
				className={cn(
					isUrgent
						? "border-amber-500/50 bg-amber-50 dark:bg-amber-900/20"
						: "border-sky-500/30 bg-sky-50 dark:bg-sky-900/20",
				)}
			>
				<Clock
					className={cn(
						"h-4 w-4",
						isUrgent ? "text-amber-600" : "text-sky-600",
					)}
				/>
				<AlertDescription className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
					<span
						className={cn(
							isUrgent
								? "text-amber-800 dark:text-amber-200"
								: "text-sky-800 dark:text-sky-200",
						)}
					>
						<span className="font-medium">
							{trial_days_remaining} day{trial_days_remaining !== 1 ? "s" : ""} left
						</span>{" "}
						on your free trial - you have full access to all features.
						{isUrgent && " Subscribe now to keep your workflow running."}
					</span>
					<Link href="/builder/premium">
						<Button
							size="sm"
							variant={isUrgent ? "default" : "outline"}
							className="whitespace-nowrap"
						>
							<Sparkles className="mr-1 h-4 w-4" />
							View Plans
						</Button>
					</Link>
				</AlertDescription>
			</Alert>
		);
	}

	return null;
}
