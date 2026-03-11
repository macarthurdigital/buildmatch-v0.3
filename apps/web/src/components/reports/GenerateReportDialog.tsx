"use client";

import {
	addMonths,
	addWeeks,
	format,
	startOfMonth,
	startOfWeek,
	subMonths,
	subWeeks,
} from "date-fns";
import { CalendarIcon, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { cn } from "@/lib/utils";

type PeriodType = "monthly" | "weekly" | "custom";

interface GenerateReportDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	projectId: string;
	projectName: string;
	createdBy: string;
	onGenerated: () => void;
}

export default function GenerateReportDialog({
	open,
	onOpenChange,
	projectId,
	projectName,
	createdBy,
	onGenerated,
}: GenerateReportDialogProps) {
	const now = new Date();

	const months = Array.from({ length: 6 }, (_, i) => {
		const d = startOfMonth(subMonths(now, i));
		return { value: format(d, "yyyy-MM-dd"), label: format(d, "MMMM yyyy") };
	});

	const weeks = Array.from({ length: 8 }, (_, i) => {
		const d = startOfWeek(subWeeks(now, i), { weekStartsOn: 1 });
		const end = new Date(d);
		end.setDate(end.getDate() + 6);
		return {
			value: format(d, "yyyy-MM-dd"),
			label: `${format(d, "MMM d")} – ${format(end, "MMM d, yyyy")}`,
		};
	});

	const [periodType, setPeriodType] = useState<PeriodType>("monthly");
	const [selectedMonth, setSelectedMonth] = useState(months[0].value);
	const [selectedWeek, setSelectedWeek] = useState(weeks[0].value);
	const [customStart, setCustomStart] = useState<Date | undefined>(undefined);
	const [customEnd, setCustomEnd] = useState<Date | undefined>(undefined);
	const [generating, setGenerating] = useState(false);

	const getDateRange = (): { start: Date; end: Date; label: string } => {
		if (periodType === "monthly") {
			const s = new Date(selectedMonth);
			return { start: s, end: addMonths(s, 1), label: format(s, "MMMM yyyy") };
		}
		if (periodType === "weekly") {
			const s = new Date(selectedWeek);
			return {
				start: s,
				end: addWeeks(s, 1),
				label: `Week of ${format(s, "MMM d, yyyy")}`,
			};
		}
		// custom
		const s = customStart || now;
		const e = customEnd || now;
		const end = new Date(e);
		end.setDate(end.getDate() + 1); // inclusive
		return {
			start: s,
			end,
			label: `${format(s, "MMM d")} – ${format(e, "MMM d, yyyy")}`,
		};
	};

	const handleGenerate = async () => {
		if (periodType === "custom" && (!customStart || !customEnd)) {
			toast.error("Please select both start and end dates");
			return;
		}

		setGenerating(true);
		try {
			const {
				start: periodStart,
				end: periodEnd,
				label: periodLabel,
			} = getDateRange();

			// Fetch jobs for this project
			const { data: jobs } = await supabase
				.from("jobs")
				.select("id, title, status, budget_max, trade_type")
				.eq("project_id", projectId);

			const jobIds = (jobs || []).map((j: any) => j.id);

			// Fetch milestones
			let milestones: any[] = [];
			if (jobIds.length > 0) {
				const { data } = await supabase
					.from("job_milestones")
					.select("*")
					.in("job_id", jobIds)
					.order("order_index");
				milestones = data || [];
			}

			// Fetch accepted bids (actuals)
			let bids: any[] = [];
			if (jobIds.length > 0) {
				const { data } = await supabase
					.from("bids")
					.select("job_id, amount, status")
					.in("job_id", jobIds)
					.eq("status", "accepted");
				bids = data || [];
			}

			// Fetch site diary photos for the period
			const { data: diaryEntries } = await supabase
				.from("site_diary_entries")
				.select("photos, entry_date, notes")
				.eq("project_id", projectId)
				.gte("entry_date", format(periodStart, "yyyy-MM-dd"))
				.lt("entry_date", format(periodEnd, "yyyy-MM-dd"))
				.order("entry_date", { ascending: false });

			const diaryPhotos = (diaryEntries || []).flatMap(
				(e: any) => e.photos || [],
			);
			const milestonePhotos = milestones.flatMap(
				(m: any) => m.progress_photos || [],
			);

			// Fetch project-level budget
			const { data: projectRow } = await supabase
				.from("builder_projects")
				.select("budget")
				.eq("id", projectId)
				.single();
			const projectBudget = (projectRow as any)?.budget;

			const jobBudgetTotal = (jobs || []).reduce(
				(sum: number, j: any) => sum + (j.budget_max || 0),
				0,
			);
			const totalBudget =
				projectBudget != null ? Number(projectBudget) : jobBudgetTotal;
			const totalSpent = bids.reduce(
				(sum: number, b: any) => sum + (b.amount || 0),
				0,
			);
			const totalPaid = milestones
				.filter((m: any) => m.status === "paid")
				.reduce((sum: number, m: any) => sum + m.amount, 0);

			const upcomingMilestones = milestones
				.filter((m: any) => m.status === "pending" || m.status === "requested")
				.slice(0, 10)
				.map((m: any) => ({
					title: m.title,
					amount: m.amount,
					status: m.status,
				}));

			const completedMilestones = milestones
				.filter((m: any) => m.status === "paid" || m.status === "approved")
				.map((m: any) => ({
					title: m.title,
					amount: m.amount,
					status: m.status,
				}));

			// Fetch budget line items for the report
			const { data: budgetItems } = await supabase
				.from("project_budget_items")
				.select("id, cost_code, description, budgeted_amount, category_id")
				.eq("project_id", projectId);

			const { data: budgetCategories } = await supabase
				.from("project_budget_categories")
				.select("id, name")
				.eq("project_id", projectId);

			const reportData = {
				projectName,
				reportMonth: periodLabel,
				periodType,
				periodStart: format(periodStart, "yyyy-MM-dd"),
				periodEnd: format(periodEnd, "yyyy-MM-dd"),
				totalBudget,
				totalSpent,
				totalPaid,
				budgetRemaining: totalBudget - totalSpent,
				budgetUtilisation:
					totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0,
				jobSummary: (jobs || []).map((j: any) => ({
					title: j.title,
					status: j.status,
					budget: j.budget_max,
					accepted: bids.find((b: any) => b.job_id === j.id)?.amount || null,
				})),
				upcomingMilestones,
				completedMilestones,
				photos: [...diaryPhotos, ...milestonePhotos].slice(0, 12),
				photoCount: diaryPhotos.length + milestonePhotos.length,
				diaryNotes: (diaryEntries || [])
					.filter((e: any) => e.notes)
					.slice(0, 5)
					.map((e: any) => ({ date: e.entry_date, notes: e.notes })),
				budgetBreakdown: (budgetCategories || []).map((cat: any) => ({
					category: cat.name,
					items: (budgetItems || [])
						.filter((bi: any) => bi.category_id === cat.id)
						.map((bi: any) => ({
							costCode: bi.cost_code,
							description: bi.description,
							budgeted: Number(bi.budgeted_amount),
						})),
				})),
			};

			const { error } = await supabase.from("project_reports").insert({
				project_id: projectId,
				created_by: createdBy,
				report_month: format(periodStart, "yyyy-MM-dd"),
				report_data: reportData,
				generated_type: "manual",
				status: "draft",
			});

			if (error) throw error;
			toast.success("Report generated! Review it before publishing.");
			onGenerated();
			onOpenChange(false);
		} catch (err) {
			logger.error("Error generating report:", err);
			toast.error("Failed to generate report");
		} finally {
			setGenerating(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Generate Project Status Report</DialogTitle>
				</DialogHeader>
				<div className="space-y-4">
					<p className="text-muted-foreground text-sm">
						Aggregate site photos, budget vs. actuals, and milestone progress
						into a professional report you can share with your client.
					</p>

					{/* Period Type */}
					<div>
						<Label>Report Period</Label>
						<Select
							value={periodType}
							onValueChange={(v) => setPeriodType(v as PeriodType)}
						>
							<SelectTrigger>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="monthly">Monthly</SelectItem>
								<SelectItem value="weekly">Weekly</SelectItem>
								<SelectItem value="custom">Custom Date Range</SelectItem>
							</SelectContent>
						</Select>
					</div>

					{/* Monthly picker */}
					{periodType === "monthly" && (
						<div>
							<Label>Month</Label>
							<Select value={selectedMonth} onValueChange={setSelectedMonth}>
								<SelectTrigger>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{months.map((m) => (
										<SelectItem key={m.value} value={m.value}>
											{m.label}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					)}

					{/* Weekly picker */}
					{periodType === "weekly" && (
						<div>
							<Label>Week</Label>
							<Select value={selectedWeek} onValueChange={setSelectedWeek}>
								<SelectTrigger>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									{weeks.map((w) => (
										<SelectItem key={w.value} value={w.value}>
											{w.label}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					)}

					{/* Custom date range */}
					{periodType === "custom" && (
						<div className="grid grid-cols-2 gap-3">
							<div>
								<Label>Start Date</Label>
								<Popover>
									<PopoverTrigger asChild>
										<Button
											variant="outline"
											className={cn(
												"w-full justify-start text-left font-normal",
												!customStart && "text-muted-foreground",
											)}
										>
											<CalendarIcon className="mr-2 h-4 w-4" />
											{customStart
												? format(customStart, "MMM d, yyyy")
												: "Pick date"}
										</Button>
									</PopoverTrigger>
									<PopoverContent className="w-auto p-0" align="start">
										<Calendar
											mode="single"
											selected={customStart}
											onSelect={setCustomStart}
											initialFocus
											className={cn("pointer-events-auto p-3")}
										/>
									</PopoverContent>
								</Popover>
							</div>
							<div>
								<Label>End Date</Label>
								<Popover>
									<PopoverTrigger asChild>
										<Button
											variant="outline"
											className={cn(
												"w-full justify-start text-left font-normal",
												!customEnd && "text-muted-foreground",
											)}
										>
											<CalendarIcon className="mr-2 h-4 w-4" />
											{customEnd
												? format(customEnd, "MMM d, yyyy")
												: "Pick date"}
										</Button>
									</PopoverTrigger>
									<PopoverContent className="w-auto p-0" align="start">
										<Calendar
											mode="single"
											selected={customEnd}
											onSelect={setCustomEnd}
											disabled={(date) =>
												customStart ? date < customStart : false
											}
											initialFocus
											className={cn("pointer-events-auto p-3")}
										/>
									</PopoverContent>
								</Popover>
							</div>
						</div>
					)}
				</div>
				<DialogFooter>
					<Button variant="outline" onClick={() => onOpenChange(false)}>
						Cancel
					</Button>
					<Button onClick={handleGenerate} disabled={generating}>
						{generating ? (
							<>
								<Loader2 className="mr-2 h-4 w-4 animate-spin" />
								Generating...
							</>
						) : (
							"Generate Report"
						)}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
