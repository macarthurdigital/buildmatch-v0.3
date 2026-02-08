"use client";
import { format } from "date-fns";
import {
	ArrowLeft,
	BarChart3,
	Briefcase,
	Building2,
	CheckCircle,
	ClipboardList,
	Crown,
	DollarSign,
	Gift,
	HardHat,
	LogOut,
	MessageSquareText,
	Shield,
	Users,
	XCircle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import BuilderSubscriptionsTab from "@/components/admin/BuilderSubscriptionsTab";
import InactivityStrikesTab from "@/components/admin/InactivityStrikesTab";
import PlatformAnalyticsTab from "@/components/admin/PlatformAnalyticsTab";
import ReferralsManagementTab from "@/components/admin/ReferralsManagementTab";
import SubcontractorDetailsTab from "@/components/admin/SubcontractorDetailsTab";
import { SupportTicketsTab } from "@/components/admin/SupportTicketsTab";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useSendEmail } from "@/hooks/useEmail";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

interface UserData {
	id: string;
	full_name: string;
	email: string;
	role: string;
	company_name: string | null;
	phone: string | null;
	created_at: string;
}

interface JobData {
	id: string;
	title: string;
	trade_type: string;
	location: string;
	status: string;
	builder_name: string;
	budget_min: number | null;
	budget_max: number | null;
	created_at: string;
}

interface BidData {
	id: string;
	subcontractor_name: string;
	job_title: string;
	amount: number;
	pricing_type: string;
	status: string;
	created_at: string;
}

interface SubcontractorApplicationData {
	id: string;
	profile_id: string;
	full_name: string;
	email: string;
	phone: string | null;
	company_name: string | null;
	abn: string | null;
	trades: string[];
	service_areas: string[];
	license_number: string | null;
	insurance_provider: string | null;
	insurance_expiry: string | null;
	bio: string | null;
	years_experience: number | null;
	business_address: string | null;
	website: string | null;
	application_status: string;
	created_at: string;
	user_id: string;
}

interface BuilderApplicationData {
	id: string;
	full_name: string;
	email: string;
	phone: string | null;
	company_name: string | null;
	abn: string | null;
	application_status: string;
	created_at: string;
	user_id: string;
}

export default function AdminDashboard() {
	const router = useRouter();
	const { user, profile, loading: authLoading, signOut } = useAuth();
	const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
	const [loading, setLoading] = useState(true);
	const [users, setUsers] = useState<UserData[]>([]);
	const [jobs, setJobs] = useState<JobData[]>([]);
	const [bids, setBids] = useState<BidData[]>([]);
	const [subcontractorApplications, setSubcontractorApplications] = useState<
		SubcontractorApplicationData[]
	>([]);
	const [builderApplications, setBuilderApplications] = useState<
		BuilderApplicationData[]
	>([]);
	const [stats, setStats] = useState({
		users: 0,
		jobs: 0,
		bids: 0,
		pendingSubApps: 0,
		pendingBuilderApps: 0,
		builders: 0,
		subcontractors: 0,
		completedJobs: 0,
		totalJobValue: 0,
	});
	const [rejectionReason, setRejectionReason] = useState<string>("");
	const [rejectingId, setRejectingId] = useState<string | null>(null);
	const [rejectingType, setRejectingType] = useState<
		"builder" | "subcontractor" | null
	>(null);
	const [activeTab, setActiveTab] = useState("overview");
	const sendEmailMutation = useSendEmail();

	useEffect(() => {
		if (authLoading) return;
		if (!user) {
			setIsAdmin(false);
			setLoading(false);
			return;
		}
		checkAdminStatus();
	}, [user, authLoading]);

	const checkAdminStatus = async () => {
		if (!user) {
			setIsAdmin(false);
			setLoading(false);
			return;
		}

		const { data, error } = await supabase
			.from("user_roles")
			.select("role")
			.eq("user_id", user.id)
			.eq("role", "admin")
			.maybeSingle();

		if (error || !data) {
			setIsAdmin(false);
			setLoading(false);
			return;
		}

		setIsAdmin(true);
		fetchAllData();
	};

	const fetchAllData = async () => {
		try {
			// Fetch users with more details
			const { data: profilesData } = await supabase
				.from("profiles")
				.select(
					"*, subcontractor_profile:subcontractor_profiles(application_status)",
				)
				.order("created_at", { ascending: false });

			if (profilesData) {
				const approvedUsers = profilesData.filter((p) => {
					if (p.role === "builder") return true;
					if (p.role === "subcontractor") {
						const subProfile = p.subcontractor_profile as any;
						return subProfile?.application_status === "approved";
					}
					return false;
				});

				setUsers(
					approvedUsers.map((p) => ({
						id: p.id,
						full_name: p.full_name,
						email: p.email,
						role: p.role,
						company_name: p.company_name,
						phone: p.phone,
						created_at: p.created_at,
					})),
				);
			}

			// Fetch jobs with more details
			const { data: jobsData } = await supabase
				.from("jobs")
				.select("*, builder:profiles!jobs_builder_id_fkey(full_name)")
				.order("created_at", { ascending: false });

			if (jobsData) {
				setJobs(
					jobsData.map((j) => ({
						id: j.id,
						title: j.title,
						trade_type: j.trade_type,
						location: j.suburb ? `${j.suburb}, ${j.state}` : j.location,
						status: j.status,
						builder_name: (j.builder as any)?.full_name || "Unknown",
						budget_min: j.budget_min,
						budget_max: j.budget_max,
						created_at: j.created_at,
					})),
				);
			}

			// Fetch bids with more details
			const { data: bidsData } = await supabase
				.from("bids")
				.select(
					"*, subcontractor:profiles!bids_subcontractor_id_fkey(full_name), job:jobs(title)",
				)
				.order("created_at", { ascending: false });

			if (bidsData) {
				setBids(
					bidsData.map((b) => ({
						id: b.id,
						subcontractor_name:
							(b.subcontractor as any)?.full_name || "Unknown",
						job_title: (b.job as any)?.title || "Unknown",
						amount: b.amount,
						pricing_type: b.pricing_type,
						status: b.status,
						created_at: b.created_at,
					})),
				);
			}

			// Fetch subcontractor applications
			const { data: subAppsData } = await supabase
				.from("subcontractor_profiles")
				.select(
					"*, profile:profiles!subcontractor_profiles_profile_id_fkey(full_name, email, phone, company_name, abn, user_id)",
				)
				.order("created_at", { ascending: false });

			if (subAppsData) {
				setSubcontractorApplications(
					subAppsData.map((a) => ({
						id: a.id,
						profile_id: a.profile_id,
						full_name: (a.profile as any)?.full_name || "Unknown",
						email: (a.profile as any)?.email || "Unknown",
						phone: (a.profile as any)?.phone,
						company_name: (a.profile as any)?.company_name,
						abn: (a.profile as any)?.abn,
						trades: a.trades || [],
						service_areas: a.service_areas || [],
						license_number: a.license_number,
						insurance_provider: a.insurance_provider,
						insurance_expiry: a.insurance_expiry,
						bio: a.bio,
						years_experience: a.years_experience,
						business_address: a.business_address,
						website: a.website,
						application_status: a.application_status,
						created_at: a.created_at,
						user_id: (a.profile as any)?.user_id,
					})),
				);
			}

			// Fetch builder applications
			const builderApps =
				profilesData?.filter((p) => p.role === "builder") || [];
			setBuilderApplications(
				builderApps.map((b) => ({
					id: b.id,
					full_name: b.full_name,
					email: b.email,
					phone: b.phone,
					company_name: b.company_name,
					abn: b.abn,
					application_status: (b as any).application_status || "pending",
					created_at: b.created_at,
					user_id: b.user_id,
				})),
			);

			// Calculate stats
			const pendingSubApps =
				subAppsData?.filter((a) => a.application_status === "pending").length ||
				0;
			const pendingBuilderApps =
				builderApps?.filter((b) => (b as any).application_status === "pending")
					.length || 0;
			const builders =
				profilesData?.filter((p) => p.role === "builder").length || 0;
			const subcontractors =
				profilesData?.filter((p) => p.role === "subcontractor").length || 0;
			const completedJobs =
				jobsData?.filter((j) => j.status === "completed").length || 0;
			const totalJobValue =
				bidsData
					?.filter((b) => b.status === "accepted")
					.reduce((sum, b) => sum + b.amount, 0) || 0;

			setStats({
				users: profilesData?.length || 0,
				jobs: jobsData?.length || 0,
				bids: bidsData?.length || 0,
				pendingSubApps,
				pendingBuilderApps,
				builders,
				subcontractors,
				completedJobs,
				totalJobValue,
			});
		} catch (error) {
			logger.error("Error fetching data:", error);
		} finally {
			setLoading(false);
		}
	};

	const updateJobStatus = async (
		jobId: string,
		newStatus: "open" | "in_progress" | "completed" | "cancelled",
	) => {
		try {
			const { error } = await supabase
				.from("jobs")
				.update({ status: newStatus })
				.eq("id", jobId);

			if (error) throw error;

			toast({
				title: "Status Updated",
				description: `Job status changed to ${newStatus}`,
			});
			fetchAllData();
		} catch (error: any) {
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		}
	};

	const approveSubcontractorApplication = async (
		app: SubcontractorApplicationData,
	) => {
		try {
			logger.info("Approving subcontractor application:", {
				appId: app.id,
				profileId: app.profile_id,
				userId: app.user_id,
				adminUserId: user?.id,
			});

			// Update subcontractor_profiles table
			const { error: subProfileError, data: subProfileData } = await supabase
				.from("subcontractor_profiles")
				.update({
					application_status: "approved",
					reviewed_at: new Date().toISOString(),
					reviewed_by: user?.id,
				})
				.eq("id", app.id)
				.select();

			if (subProfileError) {
				logger.error("Error updating subcontractor_profiles:", subProfileError);
				throw subProfileError;
			}

			logger.info("Updated subcontractor_profiles:", subProfileData);

			// Also update profiles table application_status
			const { error: profileError, data: profileData } = await supabase
				.from("profiles")
				.update({
					application_status: "approved",
					reviewed_at: new Date().toISOString(),
					reviewed_by: user?.id,
				})
				.eq("id", app.profile_id)
				.select();

			if (profileError) {
				logger.error("Error updating profiles:", profileError);
				throw profileError;
			}

			logger.info("Updated profiles:", profileData);

			// Verify the update worked
			const { data: verifyData, error: verifyError } = await supabase
				.from("profiles")
				.select("application_status")
				.eq("id", app.profile_id)
				.single();

			if (verifyError) {
				logger.error("Error verifying profile update:", verifyError);
				throw new Error(`Failed to verify update: ${verifyError.message}`);
			}

			if (verifyData?.application_status !== "approved") {
				logger.error("Profile status not updated correctly:", verifyData);
				throw new Error(
					`Profile status is still ${verifyData?.application_status}, not approved`,
				);
			}

			logger.info("Profile update verified:", verifyData);

			await supabase.from("notifications").insert({
				user_id: app.user_id,
				title: "Application Approved!",
				message:
					"Your subcontractor application has been approved. You can now log in and start bidding on jobs.",
				type: "success",
				link: "/login",
			});

			// Send approval email
			try {
				await sendEmailMutation.mutateAsync({
					type: "application_approved",
					email: app.email,
					name: app.full_name,
				});
			} catch (emailError) {
				logger.error("Failed to send approval email:", emailError);
				// Don't fail approval if email fails - just log it
			}

			toast({
				title: "Approved",
				description: `${app.full_name}'s application has been approved.`,
			});
			fetchAllData();
		} catch (error: any) {
			logger.error("Error approving subcontractor application:", error);
			toast({
				title: "Error",
				description: error.message || "Failed to approve application. Check console for details.",
				variant: "destructive",
			});
		}
	};

	const rejectSubcontractorApplication = async (
		app: SubcontractorApplicationData,
	) => {
		if (!rejectionReason.trim()) {
			toast({
				title: "Error",
				description: "Please provide a rejection reason.",
				variant: "destructive",
			});
			return;
		}

		try {
			// Update subcontractor_profiles table
			const { error: subProfileError } = await supabase
				.from("subcontractor_profiles")
				.update({
					application_status: "rejected",
					rejection_reason: rejectionReason,
					reviewed_at: new Date().toISOString(),
					reviewed_by: user?.id,
				})
				.eq("id", app.id);

			if (subProfileError) throw subProfileError;

			// Also update profiles table application_status
			const { error: profileError } = await supabase
				.from("profiles")
				.update({
					application_status: "rejected",
					reviewed_at: new Date().toISOString(),
					reviewed_by: user?.id,
				})
				.eq("id", app.profile_id);

			if (profileError) throw profileError;

			await supabase.from("notifications").insert({
				user_id: app.user_id,
				title: "Application Update",
				message: `Your application was not approved. Reason: ${rejectionReason}`,
				type: "error",
			});

			// Send rejection email
			try {
				await sendEmailMutation.mutateAsync({
					type: "application_rejected",
					email: app.email,
					name: app.full_name,
				});
			} catch (emailError) {
				logger.error("Failed to send rejection email:", emailError);
				// Don't fail rejection if email fails
			}

			toast({
				title: "Rejected",
				description: `${app.full_name}'s application has been rejected.`,
			});
			setRejectingId(null);
			setRejectingType(null);
			setRejectionReason("");
			fetchAllData();
		} catch (error: any) {
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		}
	};

	const approveBuilderApplication = async (app: BuilderApplicationData) => {
		try {
			logger.info("Approving builder application:", {
				appId: app.id,
				userId: app.user_id,
				adminUserId: user?.id,
			});

			const { error, data } = await supabase
				.from("profiles")
				.update({
					application_status: "approved",
					reviewed_at: new Date().toISOString(),
					reviewed_by: user?.id,
				})
				.eq("id", app.id)
				.select();

			if (error) {
				logger.error("Error updating profiles:", error);
				throw error;
			}

			logger.info("Updated profiles:", data);

			// Verify the update worked
			const { data: verifyData, error: verifyError } = await supabase
				.from("profiles")
				.select("application_status")
				.eq("id", app.id)
				.single();

			if (verifyError) {
				logger.error("Error verifying profile update:", verifyError);
				throw new Error(`Failed to verify update: ${verifyError.message}`);
			}

			if (verifyData?.application_status !== "approved") {
				logger.error("Profile status not updated correctly:", verifyData);
				throw new Error(
					`Profile status is still ${verifyData?.application_status}, not approved`,
				);
			}

			logger.info("Profile update verified:", verifyData);

			await supabase.from("notifications").insert({
				user_id: app.user_id,
				title: "Application Approved!",
				message:
					"Your builder application has been approved. You can now log in and start posting jobs.",
				type: "success",
				link: "/login",
			});

			// Send approval email
			try {
				await sendEmailMutation.mutateAsync({
					type: "application_approved",
					email: app.email,
					name: app.full_name,
				});
			} catch (emailError) {
				logger.error("Failed to send approval email:", emailError);
				// Don't fail approval if email fails - just log it
			}

			toast({
				title: "Approved",
				description: `${app.full_name}'s builder application has been approved.`,
			});
			fetchAllData();
		} catch (error: any) {
			logger.error("Error approving builder application:", error);
			toast({
				title: "Error",
				description: error.message || "Failed to approve application. Check console for details.",
				variant: "destructive",
			});
		}
	};

	const rejectBuilderApplication = async (app: BuilderApplicationData) => {
		if (!rejectionReason.trim()) {
			toast({
				title: "Error",
				description: "Please provide a rejection reason.",
				variant: "destructive",
			});
			return;
		}

		try {
			const { error } = await supabase
				.from("profiles")
				.update({
					application_status: "rejected",
					reviewed_at: new Date().toISOString(),
					reviewed_by: user?.id,
				})
				.eq("id", app.id);

			if (error) throw error;

			await supabase.from("notifications").insert({
				user_id: app.user_id,
				title: "Application Update",
				message: `Your builder application was not approved. Reason: ${rejectionReason}`,
				type: "error",
			});

			// Send rejection email
			try {
				await sendEmailMutation.mutateAsync({
					type: "application_rejected",
					email: app.email,
					name: app.full_name,
				});
			} catch (emailError) {
				logger.error("Failed to send rejection email:", emailError);
				// Don't fail rejection if email fails
			}

			toast({
				title: "Rejected",
				description: `${app.full_name}'s builder application has been rejected.`,
			});
			setRejectingId(null);
			setRejectingType(null);
			setRejectionReason("");
			fetchAllData();
		} catch (error: any) {
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		}
	};

	const handleSignOut = async () => {
		await signOut();
		router.push("/");
	};

	const checkingAdmin = user != null && isAdmin === null;
	const showLoading = authLoading || checkingAdmin || loading;

	if (showLoading) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
			</div>
		);
	}

	if (isAdmin === false) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<Card className="mx-4 w-full max-w-md">
					<CardContent className="pt-6 text-center">
						<Shield className="mx-auto mb-4 h-12 w-12 text-destructive" />
						<h2 className="mb-2 font-bold text-xl">Access Denied</h2>
						<p className="mb-4 text-muted-foreground">
							You don't have permission to access the admin dashboard.
						</p>
						<Button onClick={() => router.push("/")}>Return Home</Button>
					</CardContent>
				</Card>
			</div>
		);
	}

	const totalPendingApps = stats.pendingSubApps + stats.pendingBuilderApps;

	return (
		<div className="min-h-screen bg-background">
			<header className="sticky top-0 z-10 border-b bg-card">
				<div className="container mx-auto flex min-w-0 flex-col gap-3 px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4 sm:py-4">
					<div className="flex min-w-0 items-center gap-2 sm:gap-3">
						<Shield className="h-5 w-5 shrink-0 text-primary sm:h-6 sm:w-6" />
						<h1 className="min-w-0 truncate font-bold text-lg sm:text-xl">Admin Dashboard</h1>
						{totalPendingApps > 0 && (
							<Badge variant="destructive" className="shrink-0 animate-pulse">
								{totalPendingApps} pending
							</Badge>
						)}
					</div>
					<div className="flex flex-wrap items-center gap-2">
						{profile?.role === "builder" && (
							<Button variant="outline" size="sm" asChild className="w-full min-h-[44px] sm:w-auto sm:min-h-0">
								<Link href="/builder/dashboard">
									<ArrowLeft className="mr-2 h-4 w-4 shrink-0" /> 
									<span className="hidden sm:inline">Builder Dashboard</span>
									<span className="sm:hidden">Builder</span>
								</Link>
							</Button>
						)}
						{profile?.role === "subcontractor" && (
							<Button variant="outline" size="sm" asChild className="w-full min-h-[44px] sm:w-auto sm:min-h-0">
								<Link href="/subcontractor/dashboard">
									<ArrowLeft className="mr-2 h-4 w-4 shrink-0" /> 
									<span className="hidden sm:inline">Subcontractor Dashboard</span>
									<span className="sm:hidden">Subcontractor</span>
								</Link>
							</Button>
						)}
						{(!profile || (profile.role !== "builder" && profile.role !== "subcontractor")) && (
							<Button variant="outline" size="sm" asChild className="w-full min-h-[44px] sm:w-auto sm:min-h-0">
								<Link href="/">
									<ArrowLeft className="mr-2 h-4 w-4 shrink-0" /> 
									<span className="hidden sm:inline">Back to Home</span>
									<span className="sm:hidden">Home</span>
								</Link>
							</Button>
						)}
						<Button variant="ghost" onClick={handleSignOut} className="w-full min-h-[44px] sm:w-auto sm:min-h-0">
							<LogOut className="mr-2 h-4 w-4 shrink-0" /> 
							<span className="hidden sm:inline">Sign Out</span>
							<span className="sm:hidden">Sign Out</span>
						</Button>
					</div>
				</div>
			</header>

			<main className="container mx-auto min-w-0 px-3 py-6 sm:px-4 sm:py-8">
				{/* Quick Stats Cards */}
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
							<div className="font-bold text-lg sm:text-2xl">{stats.builders}</div>
						</CardContent>
					</Card>
					<Card>
						<CardHeader className="pb-2 px-3 pt-3 sm:px-6 sm:pt-6">
							<CardTitle className="font-medium text-muted-foreground text-xs">
								Subcontractors
							</CardTitle>
						</CardHeader>
						<CardContent className="px-3 pb-3 sm:px-6 sm:pb-6">
							<div className="font-bold text-lg sm:text-2xl">{stats.subcontractors}</div>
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
								className={`font-bold text-lg sm:text-2xl ${totalPendingApps > 0 ? "text-primary" : ""}`}
							>
								{totalPendingApps}
							</div>
						</CardContent>
					</Card>
				</div>

				{/* Main Tabs */}
				<Tabs
					value={activeTab}
					onValueChange={setActiveTab}
					className="space-y-4"
				>
					<div className="overflow-x-auto">
						<TabsList className="inline-flex h-auto min-w-fit gap-1 sm:gap-2 lg:grid lg:grid-cols-10">
						<TabsTrigger value="overview" className="shrink-0 flex items-center gap-1">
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
						<TabsTrigger value="support" className="shrink-0 flex items-center gap-1">
							<MessageSquareText className="h-4 w-4 shrink-0" />
							<span className="hidden sm:inline">Support</span>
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
						<TabsTrigger value="referrals" className="shrink-0 flex items-center gap-1">
							<Gift className="h-4 w-4 shrink-0" />
							<span className="hidden sm:inline">Referrals</span>
						</TabsTrigger>
						<TabsTrigger value="users" className="shrink-0 flex items-center gap-1">
							<Users className="h-4 w-4 shrink-0" />
							<span className="hidden sm:inline">Users</span>
						</TabsTrigger>
						<TabsTrigger value="jobs" className="shrink-0 flex items-center gap-1">
							<Briefcase className="h-4 w-4 shrink-0" />
							<span className="hidden sm:inline">Jobs</span>
						</TabsTrigger>
						<TabsTrigger value="bids" className="shrink-0 flex items-center gap-1">
							<DollarSign className="h-4 w-4 shrink-0" />
							<span className="hidden sm:inline">Bids</span>
						</TabsTrigger>
						<TabsTrigger value="inactivity" className="shrink-0 flex items-center gap-1">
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

					{/* Inactivity Tab */}
					<TabsContent value="inactivity">
						<InactivityStrikesTab />
					</TabsContent>

					{/* Applications Tab */}
					<TabsContent value="applications">
						<div className="space-y-6">
							{/* Builder Applications */}
							<Card>
								<CardHeader>
									<div className="flex items-center gap-2">
										<Building2 className="h-5 w-5 text-primary" />
										<CardTitle>Builder Applications</CardTitle>
										{stats.pendingBuilderApps > 0 && (
											<Badge variant="destructive">
												{stats.pendingBuilderApps} pending
											</Badge>
										)}
									</div>
								</CardHeader>
								<CardContent>
									<div className="space-y-4">
										{builderApplications.map((app) => (
											<Card
												key={app.id}
												className={
													app.application_status === "pending"
														? "border-primary/50"
														: ""
												}
											>
												<CardContent className="pt-4">
													<div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
														<div className="flex-1 space-y-3">
															<div className="flex items-center gap-3">
																<h3 className="font-semibold text-lg">
																	{app.full_name}
																</h3>
																<Badge
																	variant={
																		app.application_status === "pending"
																			? "secondary"
																			: app.application_status === "approved"
																				? "default"
																				: "destructive"
																	}
																>
																	{app.application_status}
																</Badge>
															</div>

															<div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
																<div className="min-w-0">
																	<span className="text-muted-foreground">
																		Email:
																	</span>
																	<p className="truncate font-medium">{app.email}</p>
																</div>
																<div className="min-w-0">
																	<span className="text-muted-foreground">
																		Phone:
																	</span>
																	<p className="truncate font-medium">
																		{app.phone || "-"}
																	</p>
																</div>
																<div className="min-w-0">
																	<span className="text-muted-foreground">
																		Company:
																	</span>
																	<p className="truncate font-medium">
																		{app.company_name || "-"}
																	</p>
																</div>
																<div className="min-w-0">
																	<span className="text-muted-foreground">
																		ABN:
																	</span>
																	<p className="truncate font-medium">
																		{app.abn || "-"}
																	</p>
																</div>
																<div className="min-w-0">
																	<span className="text-muted-foreground">
																		Applied:
																	</span>
																	<p className="truncate font-medium">
																		{format(
																			new Date(app.created_at),
																			"dd MMM yyyy",
																		)}
																	</p>
																</div>
															</div>
														</div>

														{app.application_status === "pending" && (
															<div className="flex w-full flex-col gap-2 lg:w-auto lg:min-w-[200px]">
																{rejectingId === app.id &&
																rejectingType === "builder" ? (
																	<>
																		<Textarea
																			placeholder="Reason for rejection..."
																			value={rejectionReason}
																			onChange={(e) =>
																				setRejectionReason(e.target.value)
																			}
																			className="text-sm"
																			rows={3}
																		/>
																		<div className="flex flex-col gap-2 sm:flex-row">
																			<Button
																				size="sm"
																				variant="destructive"
																				className="w-full min-h-[44px] sm:w-auto sm:min-h-0"
																				onClick={() =>
																					rejectBuilderApplication(app)
																				}
																			>
																				Confirm Reject
																			</Button>
																			<Button
																				size="sm"
																				variant="ghost"
																				className="w-full min-h-[44px] sm:w-auto sm:min-h-0"
																				onClick={() => {
																					setRejectingId(null);
																					setRejectingType(null);
																					setRejectionReason("");
																				}}
																			>
																				Cancel
																			</Button>
																		</div>
																	</>
																) : (
																	<>
																		<Button
																			size="sm"
																			variant="default"
																			className="w-full min-h-[44px] sm:w-auto sm:min-h-0"
																			onClick={() =>
																				approveBuilderApplication(app)
																			}
																		>
																			<CheckCircle className="mr-1 h-4 w-4 shrink-0" />
																			Approve
																		</Button>
																		<Button
																			size="sm"
																			variant="outline"
																			className="w-full min-h-[44px] sm:w-auto sm:min-h-0"
																			onClick={() => {
																				setRejectingId(app.id);
																				setRejectingType("builder");
																			}}
																		>
																			<XCircle className="mr-1 h-4 w-4 shrink-0" />
																			Reject
																		</Button>
																	</>
																)}
															</div>
														)}
													</div>
												</CardContent>
											</Card>
										))}
										{builderApplications.length === 0 && (
											<div className="py-8 text-center text-muted-foreground">
												No builder applications found
											</div>
										)}
									</div>
								</CardContent>
							</Card>

							{/* Subcontractor Applications */}
							<Card>
								<CardHeader>
									<div className="flex items-center gap-2">
										<HardHat className="h-5 w-5 text-primary" />
										<CardTitle>Subcontractor Applications</CardTitle>
										{stats.pendingSubApps > 0 && (
											<Badge variant="destructive">
												{stats.pendingSubApps} pending
											</Badge>
										)}
									</div>
								</CardHeader>
								<CardContent>
									<div className="space-y-4">
										{subcontractorApplications.map((app) => (
											<Card
												key={app.id}
												className={
													app.application_status === "pending"
														? "border-primary/50"
														: ""
												}
											>
												<CardContent className="pt-4">
													<div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
														<div className="flex-1 space-y-3">
															<div className="flex items-center gap-3">
																<h3 className="font-semibold text-lg">
																	{app.full_name}
																</h3>
																<Badge
																	variant={
																		app.application_status === "pending"
																			? "secondary"
																			: app.application_status === "approved"
																				? "default"
																				: "destructive"
																	}
																>
																	{app.application_status}
																</Badge>
															</div>

															<div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
																<div className="min-w-0">
																	<span className="text-muted-foreground">
																		Email:
																	</span>
																	<p className="truncate font-medium">{app.email}</p>
																</div>
																<div className="min-w-0">
																	<span className="text-muted-foreground">
																		Phone:
																	</span>
																	<p className="truncate font-medium">
																		{app.phone || "-"}
																	</p>
																</div>
																<div className="min-w-0">
																	<span className="text-muted-foreground">
																		Company:
																	</span>
																	<p className="truncate font-medium">
																		{app.company_name || "-"}
																	</p>
																</div>
																<div className="min-w-0">
																	<span className="text-muted-foreground">
																		ABN:
																	</span>
																	<p className="truncate font-medium">
																		{app.abn || "-"}
																	</p>
																</div>
																<div className="min-w-0">
																	<span className="text-muted-foreground">
																		License Number:
																	</span>
																	<p className="truncate font-medium">
																		{app.license_number || "-"}
																	</p>
																</div>
																<div className="min-w-0">
																	<span className="text-muted-foreground">
																		Years Experience:
																	</span>
																	<p className="truncate font-medium">
																		{app.years_experience ?? "-"}
																	</p>
																</div>
																<div className="min-w-0 sm:col-span-2">
																	<span className="text-muted-foreground">
																		Business Address:
																	</span>
																	<p className="break-words font-medium">
																		{app.business_address || "-"}
																	</p>
																</div>
																<div className="min-w-0">
																	<span className="text-muted-foreground">
																		Website:
																	</span>
																	<p className="truncate font-medium">
																		{app.website ? (
																			<a
																				href={app.website}
																				target="_blank"
																				rel="noopener noreferrer"
																				className="truncate text-primary hover:underline"
																			>
																				{app.website}
																			</a>
																		) : (
																			"-"
																		)}
																	</p>
																</div>
																<div className="min-w-0">
																	<span className="text-muted-foreground">
																		Insurance Provider:
																	</span>
																	<p className="truncate font-medium">
																		{app.insurance_provider || "-"}
																	</p>
																</div>
																<div className="min-w-0">
																	<span className="text-muted-foreground">
																		Insurance Expiry:
																	</span>
																	<p className="truncate font-medium">
																		{app.insurance_expiry
																			? format(
																					new Date(app.insurance_expiry),
																					"dd MMM yyyy",
																				)
																			: "-"}
																	</p>
																</div>
																<div className="min-w-0">
																	<span className="text-muted-foreground">
																		Applied:
																	</span>
																	<p className="truncate font-medium">
																		{format(
																			new Date(app.created_at),
																			"dd MMM yyyy",
																		)}
																	</p>
																</div>
															</div>

															<div>
																<span className="text-muted-foreground text-sm">
																	Trades:
																</span>
																<div className="mt-1 flex flex-wrap gap-1">
																	{app.trades.map((trade) => (
																		<Badge
																			key={trade}
																			variant="outline"
																			className="text-xs capitalize"
																		>
																			{trade.replace("_", " ")}
																		</Badge>
																	))}
																</div>
															</div>

															{app.service_areas.length > 0 && (
																<div>
																	<span className="text-muted-foreground text-sm">
																		Service Areas:
																	</span>
																	<div className="mt-1 flex flex-wrap gap-1">
																		{app.service_areas.map((area) => (
																			<Badge
																				key={area}
																				variant="secondary"
																				className="text-xs"
																			>
																				{area}
																			</Badge>
																		))}
																	</div>
																</div>
															)}

															{app.bio && (
																<div>
																	<span className="text-muted-foreground text-sm">
																		Bio:
																	</span>
																	<p className="mt-1 text-sm">{app.bio}</p>
																</div>
															)}
														</div>

														{app.application_status === "pending" && (
															<div className="flex w-full flex-col gap-2 lg:w-auto lg:min-w-[200px]">
																{rejectingId === app.id &&
																rejectingType === "subcontractor" ? (
																	<>
																		<Textarea
																			placeholder="Reason for rejection..."
																			value={rejectionReason}
																			onChange={(e) =>
																				setRejectionReason(e.target.value)
																			}
																			className="text-sm"
																			rows={3}
																		/>
																		<div className="flex flex-col gap-2 sm:flex-row">
																			<Button
																				size="sm"
																				variant="destructive"
																				className="w-full min-h-[44px] sm:w-auto sm:min-h-0"
																				onClick={() =>
																					rejectSubcontractorApplication(app)
																				}
																			>
																				Confirm Reject
																			</Button>
																			<Button
																				size="sm"
																				variant="ghost"
																				className="w-full min-h-[44px] sm:w-auto sm:min-h-0"
																				onClick={() => {
																					setRejectingId(null);
																					setRejectingType(null);
																					setRejectionReason("");
																				}}
																			>
																				Cancel
																			</Button>
																		</div>
																	</>
																) : (
																	<>
																		<Button
																			size="sm"
																			variant="default"
																			className="w-full min-h-[44px] sm:w-auto sm:min-h-0"
																			onClick={() =>
																				approveSubcontractorApplication(app)
																			}
																		>
																			<CheckCircle className="mr-1 h-4 w-4 shrink-0" />
																			Approve
																		</Button>
																		<Button
																			size="sm"
																			variant="outline"
																			className="w-full min-h-[44px] sm:w-auto sm:min-h-0"
																			onClick={() => {
																				setRejectingId(app.id);
																				setRejectingType("subcontractor");
																			}}
																		>
																			<XCircle className="mr-1 h-4 w-4 shrink-0" />
																			Reject
																		</Button>
																	</>
																)}
															</div>
														)}
													</div>
												</CardContent>
											</Card>
										))}
										{subcontractorApplications.length === 0 && (
											<div className="py-8 text-center text-muted-foreground">
												No subcontractor applications found
											</div>
										)}
									</div>
								</CardContent>
							</Card>
						</div>
					</TabsContent>

					{/* Builder Subscriptions Tab */}
					<TabsContent value="builder-subs">
						<BuilderSubscriptionsTab />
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
						<Card>
							<CardHeader>
								<CardTitle>All Users</CardTitle>
							</CardHeader>
							<CardContent>
								<div className="overflow-x-auto rounded-md border">
									<Table className="min-w-[700px]">
										<TableHeader>
											<TableRow>
												<TableHead className="min-w-[120px]">Name</TableHead>
												<TableHead className="min-w-[180px]">Email</TableHead>
												<TableHead className="min-w-[120px]">Phone</TableHead>
												<TableHead className="min-w-[150px]">Company</TableHead>
												<TableHead className="min-w-[100px]">User Type</TableHead>
												<TableHead className="min-w-[120px]">Joined</TableHead>
											</TableRow>
										</TableHeader>
										<TableBody>
											{users.map((user) => (
												<TableRow key={user.id}>
													<TableCell className="font-medium">
														<div className="truncate">{user.full_name}</div>
													</TableCell>
													<TableCell>
														<div className="truncate">{user.email}</div>
													</TableCell>
													<TableCell>{user.phone || "-"}</TableCell>
													<TableCell>
														<div className="truncate">{user.company_name || "-"}</div>
													</TableCell>
													<TableCell>
														<Badge
															variant={
																user.role === "builder"
																	? "default"
																	: "secondary"
															}
														>
															{user.role}
														</Badge>
													</TableCell>
													<TableCell>
														{format(new Date(user.created_at), "dd MMM yyyy")}
													</TableCell>
												</TableRow>
											))}
											{users.length === 0 && (
												<TableRow>
													<TableCell
														colSpan={6}
														className="py-8 text-center text-muted-foreground"
													>
														No users found
													</TableCell>
												</TableRow>
											)}
										</TableBody>
									</Table>
								</div>
							</CardContent>
						</Card>
					</TabsContent>

					{/* Jobs Tab */}
					<TabsContent value="jobs">
						<Card>
							<CardHeader>
								<CardTitle>All Jobs</CardTitle>
							</CardHeader>
							<CardContent>
								<div className="overflow-x-auto rounded-md border">
									<Table className="min-w-[900px]">
										<TableHeader>
											<TableRow>
												<TableHead className="min-w-[150px]">Job Title</TableHead>
												<TableHead className="min-w-[100px]">Trade</TableHead>
												<TableHead className="min-w-[150px]">Location</TableHead>
												<TableHead className="min-w-[120px]">Builder</TableHead>
												<TableHead className="min-w-[150px]">Budget</TableHead>
												<TableHead className="min-w-[100px]">Status</TableHead>
												<TableHead className="min-w-[120px]">Posted</TableHead>
												<TableHead className="min-w-[140px]">Actions</TableHead>
											</TableRow>
										</TableHeader>
										<TableBody>
											{jobs.map((job) => (
												<TableRow key={job.id}>
													<TableCell className="font-medium">
														<div className="truncate">{job.title}</div>
													</TableCell>
													<TableCell className="capitalize">
														{job.trade_type.replace("_", " ")}
													</TableCell>
													<TableCell>
														<div className="truncate">{job.location}</div>
													</TableCell>
													<TableCell>
														<div className="truncate">{job.builder_name}</div>
													</TableCell>
													<TableCell>
														{job.budget_min && job.budget_max
															? `$${job.budget_min.toLocaleString()} - $${job.budget_max.toLocaleString()}`
															: "-"}
													</TableCell>
													<TableCell>
														<Badge
															variant={
																job.status === "open"
																	? "default"
																	: job.status === "in_progress"
																		? "secondary"
																		: job.status === "completed"
																			? "outline"
																			: "destructive"
															}
														>
															{job.status.replace("_", " ")}
														</Badge>
													</TableCell>
													<TableCell>
														{format(new Date(job.created_at), "dd MMM yyyy")}
													</TableCell>
													<TableCell>
														<Select
															value={job.status}
															onValueChange={(
																value:
																	| "open"
																	| "in_progress"
																	| "completed"
																	| "cancelled",
															) => updateJobStatus(job.id, value)}
														>
															<SelectTrigger className="w-full min-w-[120px]">
																<SelectValue />
															</SelectTrigger>
															<SelectContent>
																<SelectItem value="open">Open</SelectItem>
																<SelectItem value="in_progress">
																	In Progress
																</SelectItem>
																<SelectItem value="completed">
																	Completed
																</SelectItem>
																<SelectItem value="cancelled">
																	Cancelled
																</SelectItem>
															</SelectContent>
														</Select>
													</TableCell>
												</TableRow>
											))}
											{jobs.length === 0 && (
												<TableRow>
													<TableCell
														colSpan={8}
														className="py-8 text-center text-muted-foreground"
													>
														No jobs found
													</TableCell>
												</TableRow>
											)}
										</TableBody>
									</Table>
								</div>
							</CardContent>
						</Card>
					</TabsContent>

					{/* Bids Tab */}
					<TabsContent value="bids">
						<Card>
							<CardHeader>
								<CardTitle>All Bids</CardTitle>
							</CardHeader>
							<CardContent>
								<div className="overflow-x-auto rounded-md border">
									<Table className="min-w-[800px]">
										<TableHeader>
											<TableRow>
												<TableHead className="min-w-[150px]">Subcontractor</TableHead>
												<TableHead className="min-w-[150px]">Job Title</TableHead>
												<TableHead className="min-w-[120px]">Bid Amount</TableHead>
												<TableHead className="min-w-[100px]">Type</TableHead>
												<TableHead className="min-w-[100px]">Status</TableHead>
												<TableHead className="min-w-[120px]">Submitted</TableHead>
											</TableRow>
										</TableHeader>
										<TableBody>
											{bids.map((bid) => (
												<TableRow key={bid.id}>
													<TableCell className="font-medium">
														<div className="truncate">{bid.subcontractor_name}</div>
													</TableCell>
													<TableCell>
														<div className="truncate">{bid.job_title}</div>
													</TableCell>
													<TableCell>${bid.amount.toLocaleString()}</TableCell>
													<TableCell>
														<Badge variant="outline" className="capitalize">
															{bid.pricing_type}
														</Badge>
													</TableCell>
													<TableCell>
														<Badge
															variant={
																bid.status === "pending"
																	? "secondary"
																	: bid.status === "accepted"
																		? "default"
																		: "outline"
															}
														>
															{bid.status}
														</Badge>
													</TableCell>
													<TableCell>
														{format(new Date(bid.created_at), "dd MMM yyyy")}
													</TableCell>
												</TableRow>
											))}
											{bids.length === 0 && (
												<TableRow>
													<TableCell
														colSpan={6}
														className="py-8 text-center text-muted-foreground"
													>
														No bids found
													</TableCell>
												</TableRow>
											)}
										</TableBody>
									</Table>
								</div>
							</CardContent>
						</Card>
					</TabsContent>
				</Tabs>
			</main>
		</div>
	);
}
