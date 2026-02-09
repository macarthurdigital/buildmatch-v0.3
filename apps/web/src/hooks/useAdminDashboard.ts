import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { useSendEmail } from "@/hooks/useEmail";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import type {
	AdminStats,
	BidData,
	BuilderApplicationData,
	JobData,
	SubcontractorApplicationData,
	UserData,
} from "@/app/(admin)/admin/types";

export function useAdminDashboard() {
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
	const [stats, setStats] = useState<AdminStats>({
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
	const sendEmailMutation = useSendEmail();

	const fetchAllData = useCallback(async () => {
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
	}, []);

	const checkAdminStatus = useCallback(async () => {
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
	}, [user, fetchAllData]);

	useEffect(() => {
		if (authLoading) return;
		if (!user) {
			setIsAdmin(false);
			setLoading(false);
			return;
		}
		checkAdminStatus();
	}, [user, authLoading, checkAdminStatus]);

	const updateJobStatus = useCallback(
		async (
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
		},
		[fetchAllData],
	);

	const approveSubcontractorApplication = useCallback(
		async (app: SubcontractorApplicationData) => {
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
					description:
						error.message ||
						"Failed to approve application. Check console for details.",
					variant: "destructive",
				});
			}
		},
		[user?.id, sendEmailMutation, fetchAllData],
	);

	const rejectSubcontractorApplication = useCallback(
		async (app: SubcontractorApplicationData) => {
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
		},
		[rejectionReason, user?.id, sendEmailMutation, fetchAllData],
	);

	const approveBuilderApplication = useCallback(
		async (app: BuilderApplicationData) => {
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
					description:
						error.message ||
						"Failed to approve application. Check console for details.",
					variant: "destructive",
				});
			}
		},
		[user?.id, sendEmailMutation, fetchAllData],
	);

	const rejectBuilderApplication = useCallback(
		async (app: BuilderApplicationData) => {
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
		},
		[rejectionReason, user?.id, sendEmailMutation, fetchAllData],
	);

	const handleSignOut = useCallback(async () => {
		await signOut();
		router.push("/");
	}, [signOut, router]);

	const checkingAdmin = user != null && isAdmin === null;
	const showLoading = authLoading || checkingAdmin || loading;

	return {
		isAdmin,
		loading: showLoading,
		user,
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
		fetchAllData,
		updateJobStatus,
		approveBuilderApplication,
		rejectBuilderApplication,
		approveSubcontractorApplication,
		rejectSubcontractorApplication,
		handleSignOut,
	};
}
