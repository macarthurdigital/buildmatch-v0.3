import {
	AlertTriangle,
	ArrowRight,
	Calendar,
	CheckCircle,
	Clock,
	DollarSign,
	Eye,
	FileText,
	FolderOpen,
	GitBranch,
	Lock,
	MapPin,
	MessageSquare,
	Send,
	Shield,
	Star,
	Upload,
	User,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

// Mock data
const mockJob = {
	title: "Kitchen Electrical Fit Out",
	trade: "Electrician",
	address: "42 Pacific Highway, Mosman NSW",
	startDate: "15 Feb 2026",
	description:
		"Complete electrical upgrade for kitchen renovation including new lighting, power points, and switchboard upgrade.",
	project: "123 Ocean View - Mosman",
};

const mockBids = [
	{
		name: "Mike's Electrical",
		rating: 4.9,
		jobs: 47,
		amount: "$9,200",
		message: "Available to start Monday. 15 years experience.",
	},
	{
		name: "Sydney Spark Co",
		rating: 4.7,
		jobs: 32,
		amount: "$8,800",
		message: "Can complete in 4 days. Licensed & insured.",
	},
	{
		name: "Pro Wiring Services",
		rating: 4.8,
		jobs: 28,
		amount: "$9,500",
		message: "Premium fixtures included. 5-year warranty.",
	},
];

const mockMilestones = [
	{ title: "Rough-in Complete", amount: "$3,500", status: "paid" },
	{ title: "Fixtures Installed", amount: "$3,200", status: "pending_approval" },
	{ title: "Final Inspection", amount: "$2,500", status: "upcoming" },
];

const mockInvoices = [
	{
		id: "INV-001",
		vendor: "Mike's Electrical",
		amount: "$3,500",
		date: "15 Jan 2026",
	},
	{
		id: "INV-002",
		vendor: "Tile World Sydney",
		amount: "$1,200",
		date: "18 Jan 2026",
	},
	{
		id: "INV-003",
		vendor: "Mike's Electrical",
		amount: "$3,200",
		date: "22 Jan 2026",
	},
];

const mockEvents = [
	{ title: "Electrician on site", time: "8:00 AM", type: "work" },
	{ title: "Material delivery", time: "10:30 AM", type: "delivery" },
	{ title: "Client walkthrough", time: "4:00 PM", type: "meeting" },
];

// Mockup Components
export function PostJobMockup({
	isExpanded = false,
}: {
	isExpanded?: boolean;
}) {
	return (
		<Card className="overflow-hidden border-border">
			<div className="border-border border-b bg-gradient-to-br from-sky-100/80 to-sky-50/40 px-4 py-3 dark:from-sky-500/10 dark:to-sky-500/5">
				<div className="flex items-center gap-2">
					<div className="rounded-lg bg-sky-200/60 p-1.5 dark:bg-sky-500/20">
						<FileText className="h-4 w-4 text-sky-600 dark:text-sky-400" />
					</div>
					<span className="font-medium text-foreground text-sm">
						Post New Job
					</span>
				</div>
			</div>

			<CardContent className="space-y-3 p-4">
				{/* Project Selection */}
				<div>
					<label className="mb-1 block font-medium text-muted-foreground text-xs">
						Project
					</label>
					<div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-foreground text-sm">
						<FolderOpen className="h-3 w-3 text-muted-foreground" />
						{mockJob.project}
					</div>
				</div>

				{/* Job Title */}
				<div>
					<label className="mb-1 block font-medium text-muted-foreground text-xs">
						Job Title
					</label>
					<div className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-foreground text-sm">
						{mockJob.title}
					</div>
				</div>

				{/* Description - Only show when expanded */}
				{isExpanded && (
					<div>
						<label className="mb-1 block font-medium text-muted-foreground text-xs">
							Description
						</label>
						<div className="min-h-[50px] rounded-lg border border-border bg-muted/50 px-3 py-2 text-foreground text-sm">
							{mockJob.description}
						</div>
					</div>
				)}

				{/* Trade & Address */}
				<div className="grid grid-cols-2 gap-3">
					<div>
						<label className="mb-1 block font-medium text-muted-foreground text-xs">
							Trade Required
						</label>
						<div className="rounded-lg border border-border bg-muted/50 px-3 py-2">
							<Badge variant="secondary" className="text-xs">
								{mockJob.trade}
							</Badge>
						</div>
					</div>
					<div>
						<label className="mb-1 block font-medium text-muted-foreground text-xs">
							Start Date
						</label>
						<div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-foreground text-sm">
							<Calendar className="h-3 w-3 text-muted-foreground" />
							{mockJob.startDate}
						</div>
					</div>
				</div>

				{/* Address */}
				<div>
					<label className="mb-1 block font-medium text-muted-foreground text-xs">
						Address
					</label>
					<div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-foreground text-sm">
						<MapPin className="h-3 w-3 text-muted-foreground" />
						{mockJob.address}
					</div>
				</div>

				{/* Options Row - Only show when expanded */}
				{isExpanded && (
					<>
						<div className="grid grid-cols-2 gap-3">
							<div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-2.5">
								<Shield className="h-4 w-4 text-muted-foreground" />
								<span className="text-foreground text-xs">
									Insurance Required
								</span>
								<div className="relative ml-auto h-4 w-8 rounded-full bg-accent">
									<div className="absolute top-0.5 right-0.5 h-3 w-3 rounded-full bg-white" />
								</div>
							</div>
							<div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 p-2.5">
								<Lock className="h-4 w-4 text-muted-foreground" />
								<span className="text-foreground text-xs">Private Job</span>
								<div className="relative ml-auto h-4 w-8 rounded-full bg-muted-foreground/30">
									<div className="absolute top-0.5 left-0.5 h-3 w-3 rounded-full bg-white" />
								</div>
							</div>
						</div>

						<div>
							<label className="mb-1 block font-medium text-muted-foreground text-xs">
								Photo Attachments
							</label>
							<div className="flex items-center justify-center gap-2 rounded-lg border border-border border-dashed bg-muted/20 p-3 text-muted-foreground">
								<Upload className="h-4 w-4" />
								<span className="text-xs">Drop files or click to upload</span>
							</div>
						</div>
					</>
				)}

				<Button className="w-full bg-accent text-accent-foreground hover:bg-accent/90">
					<Send className="mr-2 h-4 w-4" />
					Post to Network
				</Button>
			</CardContent>
		</Card>
	);
}

export function ReviewBidsMockup({
	isExpanded = false,
}: {
	isExpanded?: boolean;
}) {
	const bidsToShow = isExpanded ? mockBids : mockBids.slice(0, 2);

	return (
		<Card className="overflow-hidden border-border">
			<div className="flex items-center justify-between border-border border-b bg-gradient-to-br from-amber-100/80 to-amber-50/40 px-4 py-3 dark:from-amber-500/10 dark:to-amber-500/5">
				<div className="flex items-center gap-2">
					<div className="rounded-lg bg-amber-200/60 p-1.5 dark:bg-amber-500/20">
						<User className="h-4 w-4 text-amber-600 dark:text-amber-400" />
					</div>
					<span className="font-medium text-foreground text-sm">
						Incoming Bids
					</span>
				</div>
				<Badge
					variant="secondary"
					className="bg-amber-200/60 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
				>
					{mockBids.length} bids
				</Badge>
			</div>

			<CardContent className="space-y-2 p-4">
				{bidsToShow.map((bid, i) => (
					<div
						key={i}
						className="rounded-lg border border-border bg-muted/30 p-3 transition-colors hover:border-accent/50"
					>
						<div className="mb-2 flex items-start justify-between">
							<div className="flex items-center gap-2">
								<div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted">
									<User className="h-4 w-4 text-muted-foreground" />
								</div>
								<div>
									<div className="font-medium text-foreground text-sm">
										{bid.name}
									</div>
									<div className="flex items-center gap-1 text-muted-foreground text-xs">
										<Star className="h-3 w-3 fill-amber-500 text-amber-500" />
										{bid.rating} • {bid.jobs} jobs
									</div>
								</div>
							</div>
							<div className="text-right">
								<div className="font-bold text-accent text-sm">
									{bid.amount}
								</div>
							</div>
						</div>
						<p className="line-clamp-1 text-muted-foreground text-xs">
							{bid.message}
						</p>
						{isExpanded && (
							<div className="mt-3 flex gap-2">
								<Button
									size="sm"
									className="flex-1 bg-accent text-accent-foreground hover:bg-accent/90"
								>
									Accept
								</Button>
								<Button size="sm" variant="outline" className="flex-1">
									<MessageSquare className="mr-1 h-3 w-3" />
									Chat
								</Button>
							</div>
						)}
					</div>
				))}
			</CardContent>
		</Card>
	);
}

export function MilestonePaymentsMockup({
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
						Milestone Tracker
					</span>
				</div>
			</div>

			<CardContent className="p-4">
				<div className="mb-4">
					<div className="mb-2 flex justify-between text-xs">
						<span className="text-muted-foreground">Progress</span>
						<span className="font-medium text-foreground">2 of 3 complete</span>
					</div>
					<div className="h-2 overflow-hidden rounded-full bg-muted">
						<div
							className="h-full rounded-full bg-accent"
							style={{ width: "66%" }}
						/>
					</div>
				</div>

				<div className="space-y-2">
					{mockMilestones.map((milestone, i) => (
						<div
							key={i}
							className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-3"
						>
							<div
								className={`flex h-7 w-7 items-center justify-center rounded-full ${
									milestone.status === "paid"
										? "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400"
										: milestone.status === "pending_approval"
											? "bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400"
											: "bg-muted text-muted-foreground"
								}`}
							>
								{milestone.status === "paid" ? (
									<CheckCircle className="h-4 w-4" />
								) : milestone.status === "pending_approval" ? (
									<Clock className="h-4 w-4" />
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
							{milestone.status === "pending_approval" && isExpanded && (
								<Button
									size="sm"
									className="bg-accent text-accent-foreground hover:bg-accent/90"
								>
									Approve
								</Button>
							)}
							{milestone.status === "paid" && (
								<Badge
									variant="secondary"
									className="bg-emerald-100 text-emerald-700 text-xs dark:bg-emerald-500/20 dark:text-emerald-400"
								>
									Paid
								</Badge>
							)}
						</div>
					))}
				</div>
			</CardContent>
		</Card>
	);
}

export function DocumentsMockup({
	isExpanded = false,
}: {
	isExpanded?: boolean;
}) {
	return (
		<Card className="overflow-hidden border-border">
			<div className="border-border border-b bg-gradient-to-br from-violet-100/80 to-violet-50/40 px-4 py-3 dark:from-violet-500/10 dark:to-violet-500/5">
				<div className="flex items-center gap-2">
					<div className="rounded-lg bg-violet-200/60 p-1.5 dark:bg-violet-500/20">
						<FileText className="h-4 w-4 text-violet-600 dark:text-violet-400" />
					</div>
					<span className="font-medium text-foreground text-sm">
						Invoice Management
					</span>
				</div>
			</div>

			<CardContent className="p-4">
				<div className="mb-4 space-y-2">
					{mockInvoices.slice(0, isExpanded ? 3 : 2).map((inv, i) => (
						<div
							key={i}
							className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3"
						>
							<div className="flex items-center gap-3">
								<FileText className="h-4 w-4 text-violet-500" />
								<div>
									<div className="font-medium text-foreground text-sm">
										{inv.id}
									</div>
									<div className="text-muted-foreground text-xs">
										{inv.vendor}
									</div>
								</div>
							</div>
							<div className="text-right">
								<div className="font-medium text-foreground text-sm">
									{inv.amount}
								</div>
								<div className="text-muted-foreground text-xs">{inv.date}</div>
							</div>
						</div>
					))}
				</div>

				{isExpanded && (
					<div className="rounded-lg border border-accent/20 bg-accent/10 p-4">
						<div className="mb-2 flex items-center justify-between">
							<span className="font-medium text-foreground text-sm">
								Client Invoice Bundle
							</span>
							<Badge
								variant="secondary"
								className="bg-accent/20 text-accent text-xs"
							>
								Ready
							</Badge>
						</div>
						<div className="mb-3 text-muted-foreground text-xs">
							3 invoices consolidated • Total: $7,900 + 15% margin
						</div>
						<Button
							size="sm"
							className="w-full bg-accent text-accent-foreground hover:bg-accent/90"
						>
							<Send className="mr-2 h-4 w-4" />
							Send to Client
						</Button>
					</div>
				)}
			</CardContent>
		</Card>
	);
}

export function CalendarMockup({
	isExpanded = false,
}: {
	isExpanded?: boolean;
}) {
	return (
		<Card className="overflow-hidden border-border">
			<div className="border-border border-b bg-gradient-to-br from-sky-100/80 to-sky-50/40 px-4 py-3 dark:from-sky-500/10 dark:to-sky-500/5">
				<div className="flex items-center gap-2">
					<div className="rounded-lg bg-sky-200/60 p-1.5 dark:bg-sky-500/20">
						<Calendar className="h-4 w-4 text-sky-600 dark:text-sky-400" />
					</div>
					<span className="font-medium text-foreground text-sm">
						Calendar & Site Diary
					</span>
				</div>
			</div>

			<CardContent className="p-4">
				<div className="mb-3 flex items-center justify-between">
					<div className="font-medium text-foreground text-sm">
						Today - Jan 25
					</div>
					<Button size="sm" variant="outline" className="h-7 text-xs">
						<Calendar className="mr-1 h-3 w-3" />
						Add
					</Button>
				</div>

				<div className="space-y-2">
					{mockEvents.map((event, i) => (
						<div
							key={i}
							className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-2.5"
						>
							<div
								className={`h-8 w-1.5 rounded-full ${
									event.type === "work"
										? "bg-accent"
										: event.type === "delivery"
											? "bg-amber-500"
											: "bg-sky-500"
								}`}
							/>
							<div className="flex-1">
								<div className="font-medium text-foreground text-sm">
									{event.title}
								</div>
								<div className="text-muted-foreground text-xs">
									{event.time}
								</div>
							</div>
						</div>
					))}
				</div>

				{isExpanded && (
					<div className="mt-4 rounded-lg border border-border border-dashed bg-muted/50 p-3">
						<div className="mb-2 flex items-center gap-2">
							<Eye className="h-4 w-4 text-accent" />
							<span className="font-medium text-foreground text-sm">
								Site Diary Entry
							</span>
						</div>
						<div className="mb-2 text-muted-foreground text-xs">
							Electrical rough-in complete. All wiring tested. Ready for
							inspection.
						</div>
						<Button size="sm" variant="outline" className="h-7 w-full text-xs">
							Share with Team
						</Button>
					</div>
				)}
			</CardContent>
		</Card>
	);
}

const mockDefects = [
	{
		title: "Cracked tile - ensuite",
		priority: "high",
		status: "open",
		date: "Jan 22",
	},
	{
		title: "Paint touch-up - hallway",
		priority: "medium",
		status: "in_progress",
		date: "Jan 20",
	},
	{
		title: "Door alignment - bedroom 2",
		priority: "low",
		status: "resolved",
		date: "Jan 18",
	},
];

export function DefectsMockup({
	isExpanded = false,
}: {
	isExpanded?: boolean;
}) {
	return (
		<Card className="overflow-hidden border-border">
			<div className="border-border border-b bg-gradient-to-br from-red-100/80 to-red-50/40 px-4 py-3 dark:from-red-500/10 dark:to-red-500/5">
				<div className="flex items-center gap-2">
					<div className="rounded-lg bg-red-200/60 p-1.5 dark:bg-red-500/20">
						<AlertTriangle className="h-4 w-4 text-red-600 dark:text-red-400" />
					</div>
					<span className="font-medium text-foreground text-sm">
						Defect & Snagging Manager
					</span>
				</div>
			</div>

			<CardContent className="p-4">
				{/* Plan preview with pin */}
				<div className="relative mb-4 overflow-hidden rounded-lg border border-border">
					<div className="flex h-64 w-full items-center justify-center rounded-md border border-border bg-muted/80">
						<FileText className="h-12 w-12 text-muted-foreground/60" />
					</div>
					<div className="absolute" style={{ left: "65%", top: "40%" }}>
						<div className="flex h-6 w-6 animate-pulse items-center justify-center rounded-full border-2 border-destructive bg-destructive/20">
							<MapPin className="h-3.5 w-3.5 text-destructive" />
						</div>
					</div>
					<div className="absolute" style={{ left: "30%", top: "60%" }}>
						<div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-amber-500 bg-amber-500/20">
							<MapPin className="h-3.5 w-3.5 text-amber-500" />
						</div>
					</div>
				</div>

				<div className="mb-4 space-y-2">
					{mockDefects.map((defect, i) => (
						<div
							key={i}
							className="flex items-center gap-3 rounded-lg border border-border bg-muted/30 p-2.5"
						>
							<AlertTriangle
								className={`h-4 w-4 shrink-0 ${
									defect.status === "resolved"
										? "text-emerald-500"
										: "text-destructive"
								}`}
							/>
							<div className="min-w-0 flex-1">
								<div className="truncate font-medium text-foreground text-sm">
									{defect.title}
								</div>
								<div className="text-muted-foreground text-xs">
									{defect.date}
								</div>
							</div>
							<Badge
								variant="secondary"
								className={`shrink-0 text-[10px] ${
									defect.priority === "high"
										? "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400"
										: defect.priority === "medium"
											? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400"
											: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400"
								}`}
							>
								{defect.priority}
							</Badge>
							<Badge
								variant="secondary"
								className={`shrink-0 text-[10px] ${
									defect.status === "open"
										? "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400"
										: defect.status === "in_progress"
											? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-400"
											: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400"
								}`}
							>
								{defect.status.replace("_", " ")}
							</Badge>
						</div>
					))}
				</div>

				{isExpanded && (
					<div className="rounded-lg border border-border bg-muted/30 p-3">
						<div className="mb-2 flex items-center gap-2">
							<Clock className="h-3.5 w-3.5 text-muted-foreground" />
							<span className="font-semibold text-foreground text-xs">
								Version History
							</span>
						</div>
						<div className="relative ml-1.5 space-y-2 border-border border-l-2">
							{[
								{
									version: "v3",
									summary: "Status → in progress",
									by: "Mike's Electrical",
									time: "Jan 22, 2:15 PM",
								},
								{
									version: "v2",
									summary: "Priority → high, assigned to job",
									by: "You",
									time: "Jan 22, 9:00 AM",
								},
								{
									version: "v1",
									summary: "Defect created",
									by: "You",
									time: "Jan 20, 3:30 PM",
								},
							].map((v, i) => (
								<div key={i} className="relative pl-4">
									<div
										className={`absolute top-1 -left-[5px] h-2 w-2 rounded-full border border-background ${i === 0 ? "bg-accent" : "bg-muted-foreground/40"}`}
									/>
									<div className="flex items-center gap-2">
										<span className="font-semibold text-[10px] text-foreground">
											{v.version}
										</span>
										<span className="text-[10px] text-muted-foreground">
											{v.summary}
										</span>
									</div>
									<div className="text-[10px] text-muted-foreground">
										{v.by} • {v.time}
									</div>
								</div>
							))}
						</div>
					</div>
				)}
			</CardContent>
		</Card>
	);
}

const mockVariations = [
	{
		title: "Additional waterproofing",
		type: "scope_increase",
		amount: "+$1,200",
		status: "approved",
		milestone: "Rough-in",
	},
	{
		title: "Upgraded fixtures",
		type: "material_change",
		amount: "+$800",
		status: "pending",
		milestone: "Fixtures",
	},
];

export function VariationsMockup({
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
						Variations & Audit Trail
					</span>
				</div>
			</div>

			<CardContent className="p-4">
				{/* Contract summary */}
				<div className="mb-4 rounded-lg border border-border bg-muted/30 p-3">
					<div className="mb-1 flex items-center justify-between">
						<span className="text-muted-foreground text-xs">
							Original Contract
						</span>
						<span className="font-medium text-foreground text-sm">$9,200</span>
					</div>
					<div className="mb-1 flex items-center justify-between">
						<span className="text-muted-foreground text-xs">
							Approved Variations
						</span>
						<span className="font-medium text-emerald-600 text-sm dark:text-emerald-400">
							+$1,200
						</span>
					</div>
					<div className="mt-1 flex items-center justify-between border-border border-t pt-1">
						<span className="font-semibold text-foreground text-xs">
							Revised Total
						</span>
						<span className="font-bold text-foreground text-sm">$10,400</span>
					</div>
				</div>

				<div className="mb-4 space-y-2">
					{mockVariations.map((v, i) => (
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
									icon: "✓",
									detail: "Additional waterproofing +$1,200",
									by: "You",
									time: "Jan 24, 10:00 AM",
									color: "text-emerald-500",
								},
								{
									action: "Created",
									icon: "＋",
									detail: "Upgraded fixtures +$800",
									by: "Mike's Electrical",
									time: "Jan 23, 2:30 PM",
									color: "text-amber-500",
								},
								{
									action: "Created",
									icon: "＋",
									detail: "Additional waterproofing +$1,200",
									by: "Mike's Electrical",
									time: "Jan 22, 9:15 AM",
									color: "text-blue-500",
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
				)}
			</CardContent>
		</Card>
	);
}
