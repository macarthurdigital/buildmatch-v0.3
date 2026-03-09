"use client";

import { useState } from "react";
import { format } from "date-fns";
import {
	ArrowRight,
	Calendar as CalendarIcon,
	Check,
	Clock,
	Pencil,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { logger } from "@/lib/logger";
import {
	createNotification,
	getUserIdFromProfileId,
} from "@/lib/notifications";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type StartDateStatus =
	| "none"
	| "proposed"
	| "approved"
	| "alternate_proposed";

interface StartDateRequestBannerProps {
	jobId: string;
	proposedStartDate: string | null;
	confirmedStartDate: string | null;
	startDateStatus: StartDateStatus;
	builderSuggestedStartDate: string | null;
	builderId: string;
	subcontractorId: string;
	subcontractorName: string;
	jobTitle: string;
	role: "builder" | "subcontractor";
	onUpdated: () => void;
}

export default function StartDateRequestBanner({
	jobId,
	proposedStartDate,
	confirmedStartDate,
	startDateStatus,
	builderSuggestedStartDate,
	builderId,
	subcontractorId,
	subcontractorName,
	jobTitle,
	role,
	onUpdated,
}: StartDateRequestBannerProps) {
	const [saving, setSaving] = useState(false);
	const [popoverOpen, setPopoverOpen] = useState(false);

	const disablePastDates = (date: Date) =>
		date < new Date(new Date().setHours(0, 0, 0, 0));

	const handleSubPropose = async (date: Date | undefined) => {
		if (!date) return;
		setSaving(true);
		try {
			const dateStr = format(date, "yyyy-MM-dd");
			const { error } = await supabase
				.from("jobs")
				.update({
					proposed_start_date: dateStr,
					start_date_status: "proposed",
					confirmed_start_date: null,
				} as Record<string, unknown>)
				.eq("id", jobId);
			if (error) throw error;

			const builderUserId = await getUserIdFromProfileId(builderId);
			if (builderUserId) {
				await createNotification({
					userId: builderUserId,
					type: "job_updated",
					title: "Start Date Requested 📅",
					message: `${subcontractorName} has proposed starting \"${jobTitle}\" on ${format(date, "dd MMM yyyy")}. Please approve or suggest an alternate date.`,
					link: `/builder/jobs/${jobId}`,
					jobId,
				});
			}

			toast({
				title: "Start date proposed",
				description: `Proposed ${format(date, "dd MMM yyyy")} — awaiting builder approval`,
			});
			setPopoverOpen(false);
			onUpdated();
		} catch (err: unknown) {
			logger.error("Error proposing start date:", err);
			toast({
				title: "Error",
				description: "Failed to propose start date",
				variant: "destructive",
			});
		} finally {
			setSaving(false);
		}
	};

	const handleBuilderApprove = async () => {
		if (!proposedStartDate) return;
		setSaving(true);
		try {
			const { error } = await supabase
				.from("jobs")
				.update({
					confirmed_start_date: proposedStartDate,
					start_date_status: "approved",
					start_date: proposedStartDate,
				} as Record<string, unknown>)
				.eq("id", jobId);
			if (error) throw error;

			const subUserId = await getUserIdFromProfileId(subcontractorId);
			if (subUserId) {
				await createNotification({
					userId: subUserId,
					type: "job_updated",
					title: "Start Date Approved ✅",
					message: `Your proposed start date of ${format(new Date(proposedStartDate), "dd MMM yyyy")} for \"${jobTitle}\" has been approved!`,
					link: `/subcontractor/jobs/${jobId}`,
					jobId,
				});
			}

			toast({ title: "Start date approved" });
			onUpdated();
		} catch (err: unknown) {
			logger.error("Error approving start date:", err);
			toast({
				title: "Error",
				description: "Failed to approve",
				variant: "destructive",
			});
		} finally {
			setSaving(false);
		}
	};

	const handleBuilderSuggest = async (date: Date | undefined) => {
		if (!date) return;
		setSaving(true);
		try {
			const dateStr = format(date, "yyyy-MM-dd");
			const { error } = await supabase
				.from("jobs")
				.update({
					builder_suggested_start_date: dateStr,
					start_date_status: "alternate_proposed",
					confirmed_start_date: null,
				} as Record<string, unknown>)
				.eq("id", jobId);
			if (error) throw error;

			const subUserId = await getUserIdFromProfileId(subcontractorId);
			if (subUserId) {
				await createNotification({
					userId: subUserId,
					type: "job_updated",
					title: "Alternate Start Date Suggested 📅",
					message: `The builder suggested ${format(date, "dd MMM yyyy")} as the start date for \"${jobTitle}\". Please accept or propose a new date.`,
					link: `/subcontractor/jobs/${jobId}`,
					jobId,
				});
			}

			toast({
				title: "Alternate date suggested",
				description: `Suggested ${format(date, "dd MMM yyyy")}`,
			});
			setPopoverOpen(false);
			onUpdated();
		} catch (err: unknown) {
			logger.error("Error suggesting alternate date:", err);
			toast({
				title: "Error",
				description: "Failed to suggest date",
				variant: "destructive",
			});
		} finally {
			setSaving(false);
		}
	};

	const handleSubAcceptAlternate = async () => {
		if (!builderSuggestedStartDate) return;
		setSaving(true);
		try {
			const { error } = await supabase
				.from("jobs")
				.update({
					proposed_start_date: builderSuggestedStartDate,
					confirmed_start_date: builderSuggestedStartDate,
					start_date_status: "approved",
					start_date: builderSuggestedStartDate,
				} as Record<string, unknown>)
				.eq("id", jobId);
			if (error) throw error;

			const builderUserId = await getUserIdFromProfileId(builderId);
			if (builderUserId) {
				await createNotification({
					userId: builderUserId,
					type: "job_updated",
					title: "Start Date Confirmed ✅",
					message: `${subcontractorName} accepted your suggested start date of ${format(new Date(builderSuggestedStartDate), "dd MMM yyyy")} for \"${jobTitle}\".`,
					link: `/builder/jobs/${jobId}`,
					jobId,
				});
			}

			toast({ title: "Start date confirmed" });
			onUpdated();
		} catch (err: unknown) {
			logger.error("Error accepting alternate date:", err);
			toast({
				title: "Error",
				description: "Failed to accept date",
				variant: "destructive",
			});
		} finally {
			setSaving(false);
		}
	};

	const status = (startDateStatus || "none") as StartDateStatus;

	// Approved (both parties agreed)
	if (status === "approved" && confirmedStartDate) {
		return (
			<div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
				<div className="flex items-center gap-3">
					<Check className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
					<div>
						<p className="font-semibold text-emerald-800 dark:text-emerald-300">
							Starting: {format(new Date(confirmedStartDate), "dd MMM yyyy")}
						</p>
						<p className="text-sm text-emerald-600 dark:text-emerald-400">
							This start date has been agreed by both parties
						</p>
					</div>
				</div>
				{role === "subcontractor" && (
					<Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
						<PopoverTrigger asChild>
							<Button
								variant="ghost"
								size="sm"
								disabled={saving}
								className="text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/50"
							>
								<Pencil className="mr-1 h-4 w-4" /> Change
							</Button>
						</PopoverTrigger>
						<PopoverContent className="w-auto p-0" align="end">
							<Calendar
								mode="single"
								selected={new Date(confirmedStartDate)}
								onSelect={handleSubPropose}
								disabled={disablePastDates}
								className={cn("pointer-events-auto p-3")}
							/>
						</PopoverContent>
					</Popover>
				)}
			</div>
		);
	}

	// Proposed (awaiting builder approval)
	if (status === "proposed" && proposedStartDate) {
		if (role === "builder") {
			return (
				<div className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/30">
					<div className="flex items-center gap-3">
						<Clock className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
						<div>
							<p className="font-semibold text-amber-800 dark:text-amber-300">
								Start Date Requested:{" "}
								{format(new Date(proposedStartDate), "dd MMM yyyy")}
							</p>
							<p className="text-sm text-amber-600 dark:text-amber-400">
								{subcontractorName} proposed this date — approve or suggest an
								alternate
							</p>
						</div>
					</div>
					<div className="flex shrink-0 items-center gap-2">
						<Button
							size="sm"
							onClick={handleBuilderApprove}
							disabled={saving}
							className="bg-emerald-600 text-white hover:bg-emerald-700"
						>
							<Check className="mr-1 h-4 w-4" /> Approve
						</Button>
						<Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
							<PopoverTrigger asChild>
								<Button size="sm" variant="outline" disabled={saving}>
									<ArrowRight className="mr-1 h-4 w-4" /> Suggest Alternate
								</Button>
							</PopoverTrigger>
							<PopoverContent className="w-auto p-0" align="end">
								<Calendar
									mode="single"
									onSelect={handleBuilderSuggest}
									disabled={disablePastDates}
									className={cn("pointer-events-auto p-3")}
								/>
							</PopoverContent>
						</Popover>
					</div>
				</div>
			);
		}

		return (
			<div className="flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/30">
				<div className="flex items-center gap-3">
					<Clock className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
					<div>
						<p className="font-semibold text-amber-800 dark:text-amber-300">
							Proposed Start:{" "}
							{format(new Date(proposedStartDate), "dd MMM yyyy")}
						</p>
						<p className="text-sm text-amber-600 dark:text-amber-400">
							Awaiting builder approval
						</p>
					</div>
				</div>
				<Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
					<PopoverTrigger asChild>
						<Button
							variant="ghost"
							size="sm"
							disabled={saving}
							className="text-amber-700 dark:text-amber-300"
						>
							<Pencil className="mr-1 h-4 w-4" /> Change
						</Button>
					</PopoverTrigger>
					<PopoverContent className="w-auto p-0" align="end">
						<Calendar
							mode="single"
							selected={new Date(proposedStartDate)}
							onSelect={handleSubPropose}
							disabled={disablePastDates}
							className={cn("pointer-events-auto p-3")}
						/>
					</PopoverContent>
				</Popover>
			</div>
		);
	}

	// Builder suggested alternate (awaiting subcontractor)
	if (status === "alternate_proposed" && builderSuggestedStartDate) {
		if (role === "subcontractor") {
			return (
				<div className="flex items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-950/30">
					<div className="flex items-center gap-3">
						<CalendarIcon className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
						<div>
							<p className="font-semibold text-blue-800 dark:text-blue-300">
								Builder Suggested:{" "}
								{format(new Date(builderSuggestedStartDate), "dd MMM yyyy")}
							</p>
							<p className="text-sm text-blue-600 dark:text-blue-400">
								{proposedStartDate
									? `You proposed ${format(new Date(proposedStartDate), "dd MMM")} — builder suggested this alternate`
									: "The builder suggested this start date"}
							</p>
						</div>
					</div>
					<div className="flex shrink-0 items-center gap-2">
						<Button
							size="sm"
							onClick={handleSubAcceptAlternate}
							disabled={saving}
							className="bg-emerald-600 text-white hover:bg-emerald-700"
						>
							<Check className="mr-1 h-4 w-4" /> Accept
						</Button>
						<Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
							<PopoverTrigger asChild>
								<Button size="sm" variant="outline" disabled={saving}>
									<CalendarIcon className="mr-1 h-4 w-4" /> Propose New
								</Button>
							</PopoverTrigger>
							<PopoverContent className="w-auto p-0" align="end">
								<Calendar
									mode="single"
									onSelect={handleSubPropose}
									disabled={disablePastDates}
									className={cn("pointer-events-auto p-3")}
								/>
							</PopoverContent>
						</Popover>
					</div>
				</div>
			);
		}

		return (
			<div className="flex items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-950/30">
				<div className="flex items-center gap-3">
					<Clock className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
					<div>
						<p className="font-semibold text-blue-800 dark:text-blue-300">
							You Suggested:{" "}
							{format(new Date(builderSuggestedStartDate), "dd MMM yyyy")}
						</p>
						<p className="text-sm text-blue-600 dark:text-blue-400">
							Awaiting {subcontractorName}'s response
						</p>
					</div>
				</div>
			</div>
		);
	}

	// None yet — only subcontractor can initiate
	if (role === "subcontractor") {
		return (
			<div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-800 dark:bg-emerald-950/30">
				<div className="flex items-center gap-3">
					<CalendarIcon className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
					<div>
						<p className="font-semibold text-emerald-800 dark:text-emerald-300">
							When will you start?
						</p>
						<p className="text-sm text-emerald-600 dark:text-emerald-400">
							Propose a start date for the builder to approve
						</p>
					</div>
				</div>
				<Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
					<PopoverTrigger asChild>
						<Button
							size="sm"
							disabled={saving}
							className="bg-emerald-600 text-white hover:bg-emerald-700"
						>
							<CalendarIcon className="mr-1 h-4 w-4" /> Propose Date
						</Button>
					</PopoverTrigger>
					<PopoverContent className="w-auto p-0" align="end">
						<Calendar
							mode="single"
							onSelect={handleSubPropose}
							disabled={disablePastDates}
							className={cn("pointer-events-auto p-3")}
						/>
					</PopoverContent>
				</Popover>
			</div>
		);
	}

	return null;
}

