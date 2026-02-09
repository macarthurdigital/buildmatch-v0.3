import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AdminStats } from "@/app/(admin)/admin/types";

interface AdminStatsCardsProps {
	stats: AdminStats;
	totalPendingApps: number;
}

export function AdminStatsCards({
	stats,
	totalPendingApps,
}: AdminStatsCardsProps) {
	return (
		<div className="mb-6 grid grid-cols-2 gap-2 sm:mb-8 sm:gap-4 md:grid-cols-4 lg:grid-cols-8">
			<Card>
				<CardHeader className="pb-2 px-3 pt-3 sm:px-6 sm:pt-6">
					<CardTitle className="font-medium text-muted-foreground text-xs">
						Users
					</CardTitle>
				</CardHeader>
				<CardContent className="px-3 pb-3 sm:px-6 sm:pb-6">
					<div className="font-bold text-lg sm:text-2xl">{stats.users}</div>
				</CardContent>
			</Card>
			<Card>
				<CardHeader className="pb-2 px-3 pt-3 sm:px-6 sm:pt-6">
					<CardTitle className="font-medium text-muted-foreground text-xs">
						Builders
					</CardTitle>
				</CardHeader>
				<CardContent className="px-3 pb-3 sm:px-6 sm:pb-6">
					<div className="font-bold text-lg sm:text-2xl">
						{stats.builders}
					</div>
				</CardContent>
			</Card>
			<Card>
				<CardHeader className="pb-2 px-3 pt-3 sm:px-6 sm:pt-6">
					<CardTitle className="font-medium text-muted-foreground text-xs">
						Subcontractors
					</CardTitle>
				</CardHeader>
				<CardContent className="px-3 pb-3 sm:px-6 sm:pb-6">
					<div className="font-bold text-lg sm:text-2xl">
						{stats.subcontractors}
					</div>
				</CardContent>
			</Card>
			<Card>
				<CardHeader className="pb-2 px-3 pt-3 sm:px-6 sm:pt-6">
					<CardTitle className="font-medium text-muted-foreground text-xs">
						Total Jobs
					</CardTitle>
				</CardHeader>
				<CardContent className="px-3 pb-3 sm:px-6 sm:pb-6">
					<div className="font-bold text-lg sm:text-2xl">{stats.jobs}</div>
				</CardContent>
			</Card>
			<Card>
				<CardHeader className="pb-2 px-3 pt-3 sm:px-6 sm:pt-6">
					<CardTitle className="font-medium text-muted-foreground text-xs">
						Completed
					</CardTitle>
				</CardHeader>
				<CardContent className="px-3 pb-3 sm:px-6 sm:pb-6">
					<div className="font-bold text-lg text-green-600 sm:text-2xl">
						{stats.completedJobs}
					</div>
				</CardContent>
			</Card>
			<Card>
				<CardHeader className="pb-2 px-3 pt-3 sm:px-6 sm:pt-6">
					<CardTitle className="font-medium text-muted-foreground text-xs">
						Total Bids
					</CardTitle>
				</CardHeader>
				<CardContent className="px-3 pb-3 sm:px-6 sm:pb-6">
					<div className="font-bold text-lg sm:text-2xl">{stats.bids}</div>
				</CardContent>
			</Card>
			<Card>
				<CardHeader className="pb-2 px-3 pt-3 sm:px-6 sm:pt-6">
					<CardTitle className="font-medium text-muted-foreground text-xs">
						Job Value
					</CardTitle>
				</CardHeader>
				<CardContent className="px-3 pb-3 sm:px-6 sm:pb-6">
					<div className="font-bold text-lg sm:text-2xl">
						${(stats.totalJobValue / 1000).toFixed(0)}k
					</div>
				</CardContent>
			</Card>
			<Card
				className={
					totalPendingApps > 0 ? "border-primary bg-primary/5" : ""
				}
			>
				<CardHeader className="pb-2 px-3 pt-3 sm:px-6 sm:pt-6">
					<CardTitle className="font-medium text-muted-foreground text-xs">
						Pending Apps
					</CardTitle>
				</CardHeader>
				<CardContent className="px-3 pb-3 sm:px-6 sm:pb-6">
					<div
						className={`font-bold text-lg sm:text-2xl ${
							totalPendingApps > 0 ? "text-primary" : ""
						}`}
					>
						{totalPendingApps}
					</div>
				</CardContent>
			</Card>
		</div>
	);
}
