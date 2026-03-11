import {
	Building,
	Calendar,
	Camera,
	CheckCircle,
	Clock,
	DollarSign,
	FileText,
	GitBranch,
	MapPin,
	Send,
	Star,
	User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

// Mock data
const mockJob = {
	title: "Bathroom Renovation - Full Fit Out",
	builder: "Henry Frank Constructions",
	builderRating: 4.8,
	location: "Bondi, NSW",
	posted: "2 hours ago",
	startDate: "Feb 1, 2026",
};

const mockTimeLog = {
	date: "Jan 25, 2026",
	hours: 7.5,
	rate: 85,
	description:
		"Completed rough-in for bathroom. Installed copper pipes and tested pressure.",
};

const mockMilestones = [
	{ title: "Rough-in Complete", amount: "$3,500", status: "completed" },
	{ title: "Fixtures Installed", amount: "$3,200", status: "in_progress" },
	{ title: "Final Inspection", amount: "$2,500", status: "upcoming" },
];

const mockReviews = [
	{
		builder: "Summit Homes",
		rating: 5,
		comment: "Excellent work, very professional. Would hire again.",
		date: "2 weeks ago",
	},
	{
		builder: "Coastal Living Co",
		rating: 5,
		comment: "On time, clean work, great communication.",
		date: "1 month ago",
	},
];

// Mockup Components
export function SiteVisitMockup({
	isExpanded = false,
}: {
	isExpanded?: boolean;
}) {
	return (
		<Card className="overflow-hidden border-border">
			<div className="border-border border-b bg-gradient-to-br from-sky-100/80 to-sky-50/40 px-4 py-3 dark:from-sky-500/10 dark:to-sky-500/5">
				<div className="flex items-center gap-2">
					<div className="rounded-lg bg-sky-200/60 p-1.5 dark:bg-sky-500/20">
						<MapPin className="h-4 w-4 text-sky-600 dark:text-sky-400" />
					</div>
					<span className="font-medium text-foreground text-sm">
						Request Site Visit
					</span>
				</div>
			</div>

			<CardContent className="p-4">
				<div className="mb-4 rounded-lg border border-border bg-muted/30 p-3">
					<div className="mb-2 flex items-start justify-between">
						<div>
							<h4 className="font-medium text-foreground text-sm">
								{mockJob.title}
							</h4>
							<div className="mt-1 flex items-center gap-2 text-muted-foreground text-xs">
								<Building className="h-3 w-3" />
								{mockJob.builder}
								<Star className="ml-1 h-3 w-3 fill-amber-500 text-amber-500" />
								{mockJob.builderRating}
							</div>
						</div>
						<Badge variant="secondary" className="text-xs">
							Electrical
						</Badge>
					</div>

					<div className="grid grid-cols-2 gap-2 text-xs">
						<div className="flex items-center gap-1 text-muted-foreground">
							<MapPin className="h-3 w-3" />
							{mockJob.location}
						</div>
						<div className="flex items-center gap-1 text-muted-foreground">
							<Calendar className="h-3 w-3" />
							Start: {mockJob.startDate}
						</div>
					</div>
				</div>

				{isExpanded && (
					<div className="mb-4 space-y-3">
						<div>
							<label className="mb-1 block font-medium text-muted-foreground text-xs">
								Preferred Date
							</label>
							<div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-foreground text-sm">
								<Calendar className="h-3 w-3 text-muted-foreground" />
								Jan 28, 2026 - 9:00 AM
							</div>
						</div>
						<div>
							<label className="mb-1 block font-medium text-muted-foreground text-xs">
								Message to Builder
							</label>
							<div className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-foreground text-sm">
								Hi, I'd like to inspect the site before quoting.
							</div>
						</div>
					</div>
				)}

				<Button className="w-full bg-accent text-accent-foreground hover:bg-accent/90">
					<MapPin className="mr-2 h-4 w-4" />
					Request Site Visit
				</Button>
			</CardContent>
		</Card>
	);
}

export function SubmitBidMockup({
	isExpanded = false,
}: {
	isExpanded?: boolean;
}) {
	return (
		<Card className="overflow-hidden border-border">
			<div className="border-border border-b bg-gradient-to-br from-amber-100/80 to-amber-50/40 px-4 py-3 dark:from-amber-500/10 dark:to-amber-500/5">
				<div className="flex items-center gap-2">
					<div className="rounded-lg bg-amber-200/60 p-1.5 dark:bg-amber-500/20">
						<FileText className="h-4 w-4 text-amber-600 dark:text-amber-400" />
					</div>
					<span className="font-medium text-foreground text-sm">
						Submit Your Quote
					</span>
				</div>
			</div>

			<CardContent className="space-y-3 p-4">
				<div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
					<div className="mb-1 font-medium text-foreground">
						{mockJob.title}
					</div>
					<div className="text-muted-foreground text-xs">
						{mockJob.builder} • {mockJob.location}
					</div>
				</div>

				<div>
					<label className="mb-1 block font-medium text-muted-foreground text-xs">
						Your Quote
					</label>
					<div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2">
						<DollarSign className="h-3 w-3 text-muted-foreground" />
						<span className="font-medium text-foreground text-sm">9,200</span>
						<Badge variant="secondary" className="ml-auto text-xs">
							Inc. GST
						</Badge>
					</div>
				</div>

				{isExpanded && (
					<>
						<div>
							<label className="mb-1 block font-medium text-muted-foreground text-xs">
								Estimated Duration
							</label>
							<div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-foreground text-sm">
								<Clock className="h-3 w-3 text-muted-foreground" />5 working
								days
							</div>
						</div>
						<div>
							<label className="mb-1 block font-medium text-muted-foreground text-xs">
								Message
							</label>
							<div className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-foreground text-sm">
								Available to start Monday. 15 years experience.
							</div>
						</div>
					</>
				)}

				<Button className="w-full bg-accent text-accent-foreground hover:bg-accent/90">
					<Send className="mr-2 h-4 w-4" />
					Submit Quote
				</Button>
			</CardContent>
		</Card>
	);
}

export function TimeLogMockup({
	isExpanded = false,
}: {
	isExpanded?: boolean;
}) {
	return (
		<Card className="overflow-hidden border-border">
			<div className="border-border border-b bg-gradient-to-br from-violet-100/80 to-violet-50/40 px-4 py-3 dark:from-violet-500/10 dark:to-violet-500/5">
				<div className="flex items-center gap-2">
					<div className="rounded-lg bg-violet-200/60 p-1.5 dark:bg-violet-500/20">
						<Clock className="h-4 w-4 text-violet-600 dark:text-violet-400" />
					</div>
					<span className="font-medium text-foreground text-sm">
						Log Timesheet
					</span>
				</div>
			</div>

			<CardContent className="space-y-3 p-4">
				<div className="grid grid-cols-2 gap-3">
					<div>
						<label className="mb-1 block font-medium text-muted-foreground text-xs">
							Date
						</label>
						<div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-foreground text-sm">
							<Calendar className="h-3 w-3 text-muted-foreground" />
							{mockTimeLog.date}
						</div>
					</div>
					<div>
						<label className="mb-1 block font-medium text-muted-foreground text-xs">
							Hours
						</label>
						<div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-foreground text-sm">
							<Clock className="h-3 w-3 text-muted-foreground" />
							{mockTimeLog.hours} hrs
						</div>
					</div>
				</div>

				{isExpanded && (
					<>
						<div>
							<label className="mb-1 block font-medium text-muted-foreground text-xs">
								Work Description
							</label>
							<div className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-foreground text-sm">
								{mockTimeLog.description}
							</div>
						</div>

						<div className="rounded-lg border border-accent/20 bg-accent/10 p-3">
							<div className="flex items-center justify-between text-sm">
								<span className="text-muted-foreground">Rate</span>
								<span className="text-foreground">${mockTimeLog.rate}/hr</span>
							</div>
							<div className="mt-1 flex items-center justify-between text-sm">
								<span className="text-muted-foreground">Total</span>
								<span className="font-bold text-accent">
									${(mockTimeLog.hours * mockTimeLog.rate).toFixed(2)}
								</span>
							</div>
						</div>
					</>
				)}

				<Button className="w-full bg-accent text-accent-foreground hover:bg-accent/90">
					<Send className="mr-2 h-4 w-4" />
					Submit for Approval
				</Button>
			</CardContent>
		</Card>
	);
}

export function MilestoneSubmitMockup({
	isExpanded = false,
}: {
	isExpanded?: boolean;
}) {
	return (
		<Card className="overflow-hidden border-border">
			<div className="border-border border-b bg-gradient-to-br from-emerald-100/80 to-emerald-50/40 px-4 py-3 dark:from-emerald-500/10 dark:to-emerald-500/5">
				<div className="flex items-center gap-2">
					<div className="rounded-lg bg-emerald-200/60 p-1.5 dark:bg-emerald-500/20">
						<DollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
					</div>
					<span className="font-medium text-foreground text-sm">
						Complete Milestone
					</span>
				</div>
			</div>

			<CardContent className="p-4">
				<div className="mb-4 space-y-2">
					{mockMilestones.map((milestone, i) => (
						<div
							key={i}
							className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-2.5"
						>
							<div
								className={`flex h-7 w-7 items-center justify-center rounded-full ${
									milestone.status === "completed"
										? "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400"
										: milestone.status === "in_progress"
											? "bg-accent/10 text-accent"
											: "bg-muted text-muted-foreground"
								}`}
							>
								{milestone.status === "completed" ? (
									<CheckCircle className="h-4 w-4" />
								) : (
									<span className="font-medium text-xs">{i + 1}</span>
								)}
							</div>
							<div className="flex-1">
								<div className="font-medium text-foreground text-sm">
									{milestone.title}
								</div>
								<div className="text-muted-foreground text-xs">
									{milestone.amount}
								</div>
							</div>
							{milestone.status === "in_progress" && (
								<Badge
									variant="secondary"
									className="bg-accent/10 text-accent text-xs"
								>
									Current
								</Badge>
							)}
						</div>
					))}
				</div>

				{isExpanded && (
					<div className="mb-4 rounded-lg border border-accent/20 bg-accent/10 p-3">
						<div className="mb-2 flex items-center gap-2">
							<Camera className="h-4 w-4 text-accent" />
							<span className="font-medium text-foreground text-sm">
								Add Progress Photos
							</span>
						</div>
						<div className="grid grid-cols-3 gap-2">
							<div className="flex aspect-square items-center justify-center rounded-lg border-2 border-border border-dashed bg-muted">
								<Camera className="h-5 w-5 text-muted-foreground" />
							</div>
							<div className="flex aspect-square items-center justify-center rounded-lg bg-muted">
								<CheckCircle className="h-5 w-5 text-emerald-500" />
							</div>
							<div className="flex aspect-square items-center justify-center rounded-lg bg-muted">
								<CheckCircle className="h-5 w-5 text-emerald-500" />
							</div>
						</div>
					</div>
				)}

				<Button className="w-full bg-accent text-accent-foreground hover:bg-accent/90">
					<CheckCircle className="mr-2 h-4 w-4" />
					Mark as Complete
				</Button>
			</CardContent>
		</Card>
	);
}

export function ReviewsMockup({
	isExpanded = false,
}: {
	isExpanded?: boolean;
}) {
	return (
		<Card className="overflow-hidden border-border">
			<div className="border-border border-b bg-gradient-to-br from-amber-100/80 to-amber-50/40 px-4 py-3 dark:from-amber-500/10 dark:to-amber-500/5">
				<div className="flex items-center gap-2">
					<div className="rounded-lg bg-amber-200/60 p-1.5 dark:bg-amber-500/20">
						<Star className="h-4 w-4 text-amber-600 dark:text-amber-400" />
					</div>
					<span className="font-medium text-foreground text-sm">
						Your Reputation
					</span>
				</div>
			</div>

			<CardContent className="p-4">
				<div className="mb-4 rounded-lg border border-border bg-muted/30 p-3 text-center">
					<div className="mb-1 flex items-center justify-center gap-0.5">
						{[1, 2, 3, 4, 5].map((i) => (
							<Star key={i} className="h-4 w-4 fill-amber-500 text-amber-500" />
						))}
					</div>
					<div className="font-bold text-foreground text-xl">4.9</div>
					<div className="text-muted-foreground text-xs">
						Based on 47 reviews
					</div>
				</div>

				<div className="space-y-2">
					{mockReviews.slice(0, isExpanded ? 2 : 1).map((review, i) => (
						<div
							key={i}
							className="rounded-lg border border-border bg-muted/30 p-3"
						>
							<div className="mb-2 flex items-center justify-between">
								<div className="flex items-center gap-2">
									<div className="flex h-6 w-6 items-center justify-center rounded-full bg-muted">
										<User className="h-3 w-3 text-muted-foreground" />
									</div>
									<span className="font-medium text-foreground text-sm">
										{review.builder}
									</span>
								</div>
								<div className="flex items-center gap-0.5">
									{[...Array(review.rating)].map((_, j) => (
										<Star
											key={j}
											className="h-3 w-3 fill-amber-500 text-amber-500"
										/>
									))}
								</div>
							</div>
							<p className="line-clamp-2 text-muted-foreground text-xs">
								{review.comment}
							</p>
						</div>
					))}
				</div>

				{isExpanded && (
					<div className="mt-4 flex items-center gap-2 rounded-lg border border-accent/20 bg-accent/10 p-3">
						<FileText className="h-4 w-4 text-accent" />
						<span className="text-foreground text-sm">
							You have 1 pending review to submit
						</span>
					</div>
				)}
			</CardContent>
		</Card>
	);
}

const mockSubVariations = [
	{
		title: "Additional circuit for island",
		type: "scope_increase",
		amount: "+$950",
		status: "approved",
		milestone: "Rough-in",
	},
	{
		title: "Upgraded downlights",
		type: "material_change",
		amount: "+$600",
		status: "pending",
		milestone: "Fixtures",
	},
];

export function SubVariationsMockup({
	isExpanded = false,
}: {
	isExpanded?: boolean;
}) {
	return (
		<Card className="overflow-hidden border-border">
			<div className="border-border border-b bg-gradient-to-br from-orange-100/80 to-orange-50/40 px-4 py-3 dark:from-orange-500/10 dark:to-orange-500/5">
				<div className="flex items-center gap-2">
					<div className="rounded-lg bg-orange-200/60 p-1.5 dark:bg-orange-500/20">
						<GitBranch className="h-4 w-4 text-orange-600 dark:text-orange-400" />
					</div>
					<span className="font-medium text-foreground text-sm">
						Variations & Scope Changes
					</span>
				</div>
			</div>

			<CardContent className="p-4">
				{/* Contract summary from sub perspective */}
				<div className="mb-4 rounded-lg border border-border bg-muted/30 p-3">
					<div className="mb-1 flex items-center justify-between">
						<span className="text-muted-foreground text-xs">
							Original Quote
						</span>
						<span className="font-medium text-foreground text-sm">$9,200</span>
					</div>
					<div className="mb-1 flex items-center justify-between">
						<span className="text-muted-foreground text-xs">
							Approved Variations
						</span>
						<span className="font-medium text-emerald-600 text-sm dark:text-emerald-400">
							+$950
						</span>
					</div>
					<div className="mt-1 flex items-center justify-between border-border border-t pt-1">
						<span className="font-semibold text-foreground text-xs">
							Revised Contract
						</span>
						<span className="font-bold text-foreground text-sm">$10,150</span>
					</div>
				</div>

				<div className="mb-4 space-y-2">
					{mockSubVariations.map((v, i) => (
						<div
							key={i}
							className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-2.5"
						>
							<GitBranch className="h-4 w-4 shrink-0 text-orange-500" />
							<div className="min-w-0 flex-1">
								<div className="truncate font-medium text-foreground text-sm">
									{v.title}
								</div>
								<div className="text-muted-foreground text-xs">
									Linked to: {v.milestone}
								</div>
							</div>
							<span className="shrink-0 font-medium text-foreground text-sm">
								{v.amount}
							</span>
							<Badge
								variant="secondary"
								className={`shrink-0 text-[10px] ${
									v.status === "approved"
										? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400"
										: "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400"
								}`}
							>
								{v.status}
							</Badge>
						</div>
					))}
				</div>

				{isExpanded && (
					<>
						<Button className="mb-3 w-full bg-accent text-accent-foreground hover:bg-accent/90">
							<GitBranch className="mr-2 h-4 w-4" />
							Request Variation
						</Button>
						<div className="rounded-lg border border-border bg-muted/30 p-3">
							<div className="mb-2 flex items-center gap-2">
								<Clock className="h-3.5 w-3.5 text-muted-foreground" />
								<span className="font-semibold text-foreground text-xs">
									Audit Trail
								</span>
							</div>
							<div className="relative ml-1.5 space-y-2 border-border border-l-2">
								{[
									{
										action: "Approved",
										detail: "Additional circuit +$950",
										by: "Henry Frank Constructions",
										time: "Jan 24, 10:00 AM",
									},
									{
										action: "Submitted",
										detail: "Upgraded downlights +$600",
										by: "You",
										time: "Jan 23, 2:30 PM",
									},
									{
										action: "Submitted",
										detail: "Additional circuit +$950",
										by: "You",
										time: "Jan 22, 9:15 AM",
									},
								].map((entry, i) => (
									<div key={i} className="relative pl-4">
										<div
											className={`absolute top-1 -left-[5px] h-2 w-2 rounded-full border border-background ${i === 0 ? "bg-accent" : "bg-muted-foreground/40"}`}
										/>
										<div className="flex items-center gap-2">
											<Badge
												variant="outline"
												className="px-1.5 py-0 text-[10px]"
											>
												{entry.action}
											</Badge>
											<span className="text-[10px] text-foreground">
												{entry.detail}
											</span>
										</div>
										<div className="text-[10px] text-muted-foreground">
											{entry.by} • {entry.time}
										</div>
									</div>
								))}
							</div>
						</div>
					</>
				)}
			</CardContent>
		</Card>
	);
}
