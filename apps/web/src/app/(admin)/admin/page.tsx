"use client";
import {
	BarChart3,
	Briefcase,
	ClipboardList,
	Crown,
	DollarSign,
	Gift,
	HardHat,
	MessageSquareText,
	Scale,
	Shield,
	Users,
} from "lucide-react";
import { useState } from "react";
import AdminDisputesTab from "@/components/admin/AdminDisputesTab";
import BuilderSubscriptionsTab from "@/components/admin/BuilderSubscriptionsTab";
import InactivityStrikesTab from "@/components/admin/InactivityStrikesTab";
import PlatformAnalyticsTab from "@/components/admin/PlatformAnalyticsTab";
import ReferralsManagementTab from "@/components/admin/ReferralsManagementTab";
import SubcontractorDetailsTab from "@/components/admin/SubcontractorDetailsTab";
import { SupportTicketsTab } from "@/components/admin/SupportTicketsTab";
import { AdminAccessDenied } from "@/components/admin/AdminAccessDenied";
import { AdminApplicationsTab } from "@/components/admin/AdminApplicationsTab";
import { AdminBidsTab } from "@/components/admin/AdminBidsTab";
import { AdminDashboardHeader } from "@/components/admin/AdminDashboardHeader";
import { AdminJobsTab } from "@/components/admin/AdminJobsTab";
import { AdminStatsCards } from "@/components/admin/AdminStatsCards";
import { AdminUsersTab } from "@/components/admin/AdminUsersTab";
import { Badge } from "@/components/ui/badge";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAdminDashboard } from "@/hooks/useAdminDashboard";
import { useRouter } from "next/navigation";

const ADMIN_TABS = [
	{ value: "overview", label: "Overview" },
	{ value: "applications", label: "Applications" },
	{ value: "support", label: "Support" },
	{ value: "disputes", label: "Disputes" },
	{ value: "builder-subs", label: "Builder Subs" },
	{ value: "subcontractors", label: "Subcontractors" },
	{ value: "referrals", label: "Referrals" },
	{ value: "users", label: "Users" },
	{ value: "jobs", label: "Jobs" },
	{ value: "bids", label: "Bids" },
	{ value: "inactivity", label: "Inactivity" },
] as const;

export default function AdminDashboard() {
	const router = useRouter();
	const [activeTab, setActiveTab] = useState("overview");
	const {
		isAdmin,
		loading,
		profile,
		stats,
		users,
		jobs,
		bids,
		builderApplications,
		subcontractorApplications,
		rejectionReason,
		rejectingId,
		rejectingType,
		setRejectionReason,
		setRejectingId,
		setRejectingType,
		updateJobStatus,
		approveBuilderApplication,
		rejectBuilderApplication,
		approveSubcontractorApplication,
		rejectSubcontractorApplication,
		handleSignOut,
	} = useAdminDashboard();

	if (loading) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
			</div>
		);
	}

	if (isAdmin === false) {
		return (
			<AdminAccessDenied onReturnHome={() => router.push("/")} />
		);
	}

	const totalPendingApps = stats.pendingSubApps + stats.pendingBuilderApps;

	return (
		<div className="min-h-screen bg-background">
			<AdminDashboardHeader
				totalPendingApps={totalPendingApps}
				profile={profile}
				onSignOut={handleSignOut}
			/>

			<main className="container mx-auto min-w-0 px-3 py-6 sm:px-4 sm:py-8">
				<AdminStatsCards stats={stats} totalPendingApps={totalPendingApps} />

				{/* Main Tabs */}
				<Tabs
					value={activeTab}
					onValueChange={setActiveTab}
					className="space-y-4"
				>
					{/* Mobile: tab select */}
					<div className="w-full md:hidden">
						<Select value={activeTab} onValueChange={setActiveTab}>
							<SelectTrigger className="h-11 w-full min-h-[44px]">
								<SelectValue placeholder="Select section" />
							</SelectTrigger>
							<SelectContent>
								{ADMIN_TABS.map((tab) => (
									<SelectItem key={tab.value} value={tab.value}>
										{tab.value === "applications" && totalPendingApps > 0
											? `${tab.label} (${totalPendingApps} pending)`
											: tab.label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
					{/* Desktop: tab list */}
					<div className="hidden overflow-x-auto md:block">
						<TabsList className="inline-flex h-auto min-w-fit gap-1 sm:gap-2 lg:grid lg:grid-cols-11">
							<TabsTrigger
								value="overview"
								className="shrink-0 flex items-center gap-1"
							>
								<BarChart3 className="h-4 w-4 shrink-0" />
								<span className="hidden sm:inline">Overview</span>
							</TabsTrigger>
							<TabsTrigger
								value="applications"
								className="relative shrink-0 flex items-center gap-1"
							>
								<ClipboardList className="h-4 w-4 shrink-0" />
								<span className="hidden sm:inline">Applications</span>
								{totalPendingApps > 0 && (
									<Badge
										className="ml-1 flex h-5 w-5 shrink-0 items-center justify-center p-0 text-xs"
										variant="destructive"
									>
										{totalPendingApps}
									</Badge>
								)}
							</TabsTrigger>
							<TabsTrigger
								value="support"
								className="shrink-0 flex items-center gap-1"
							>
								<MessageSquareText className="h-4 w-4 shrink-0" />
								<span className="hidden sm:inline">Support</span>
							</TabsTrigger>
							<TabsTrigger
								value="disputes"
								className="shrink-0 flex items-center gap-1"
							>
								<Scale className="h-4 w-4 shrink-0" />
								<span className="hidden sm:inline">Disputes</span>
							</TabsTrigger>
							<TabsTrigger
								value="builder-subs"
								className="shrink-0 flex items-center gap-1"
							>
								<Crown className="h-4 w-4 shrink-0" />
								<span className="hidden sm:inline">Builder Subs</span>
							</TabsTrigger>
							<TabsTrigger
								value="subcontractors"
								className="shrink-0 flex items-center gap-1"
							>
								<HardHat className="h-4 w-4 shrink-0" />
								<span className="hidden sm:inline">Subcontractors</span>
							</TabsTrigger>
							<TabsTrigger
								value="referrals"
								className="shrink-0 flex items-center gap-1"
							>
								<Gift className="h-4 w-4 shrink-0" />
								<span className="hidden sm:inline">Referrals</span>
							</TabsTrigger>
							<TabsTrigger
								value="users"
								className="shrink-0 flex items-center gap-1"
							>
								<Users className="h-4 w-4 shrink-0" />
								<span className="hidden sm:inline">Users</span>
							</TabsTrigger>
							<TabsTrigger
								value="jobs"
								className="shrink-0 flex items-center gap-1"
							>
								<Briefcase className="h-4 w-4 shrink-0" />
								<span className="hidden sm:inline">Jobs</span>
							</TabsTrigger>
							<TabsTrigger
								value="bids"
								className="shrink-0 flex items-center gap-1"
							>
								<DollarSign className="h-4 w-4 shrink-0" />
								<span className="hidden sm:inline">Bids</span>
							</TabsTrigger>
							<TabsTrigger
								value="inactivity"
								className="shrink-0 flex items-center gap-1"
							>
								<Shield className="h-4 w-4 shrink-0" />
								<span className="hidden sm:inline">Inactivity</span>
							</TabsTrigger>
						</TabsList>
					</div>

					{/* Overview Tab */}
					<TabsContent value="overview">
						<PlatformAnalyticsTab />
					</TabsContent>

					{/* Support Tab */}
					<TabsContent value="support">
						<SupportTicketsTab />
					</TabsContent>

					{/* Disputes Tab */}
					<TabsContent value="disputes">
						<AdminDisputesTab />
					</TabsContent>

					{/* Inactivity Tab */}
					<TabsContent value="inactivity">
						<InactivityStrikesTab />
					</TabsContent>

					{/* Applications Tab */}
					<TabsContent value="applications">
						<AdminApplicationsTab
							builderApplications={builderApplications}
							subcontractorApplications={subcontractorApplications}
							stats={stats}
							rejectingId={rejectingId}
							rejectingType={rejectingType}
							rejectionReason={rejectionReason}
							setRejectionReason={setRejectionReason}
							setRejectingId={setRejectingId}
							setRejectingType={setRejectingType}
							onApproveBuilder={approveBuilderApplication}
							onRejectBuilder={rejectBuilderApplication}
							onApproveSubcontractor={approveSubcontractorApplication}
							onRejectSubcontractor={rejectSubcontractorApplication}
						/>
					</TabsContent>

					{/* Builder Subscriptions Tab */}
					<TabsContent value="builder-subs">
						{/* <BuilderSubscriptionsTab /> */}
					</TabsContent>

					{/* Subcontractor Details Tab */}
					<TabsContent value="subcontractors">
						<SubcontractorDetailsTab />
					</TabsContent>

					{/* Referrals Tab */}
					<TabsContent value="referrals">
						<ReferralsManagementTab />
					</TabsContent>

					{/* Users Tab */}
					<TabsContent value="users">
						<AdminUsersTab users={users} />
					</TabsContent>

					{/* Jobs Tab */}
					<TabsContent value="jobs">
						<AdminJobsTab jobs={jobs} onUpdateStatus={updateJobStatus} />
					</TabsContent>

					{/* Bids Tab */}
					<TabsContent value="bids">
						<AdminBidsTab bids={bids} />
					</TabsContent>
				</Tabs>
			</main>
		</div>
	);
}
