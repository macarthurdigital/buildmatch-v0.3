import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import type {
	AdminStats,
	BidData,
	BuilderApplicationData,
	JobData,
	SubcontractorApplicationData,
	UserData,
} from "@/app/(admin)/admin/types";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useSendEmail } from "@/hooks/useEmail";
import { supabase } from "@/integrations/supabase/client";
import { getBidTotalAmount } from "@/lib/bid-utils";
import { logger } from "@/lib/logger";
import { adminKeys } from "@/lib/query-keys";

async function fetchAdminProfiles() {
	const { data, error } = await supabase
		.from("profiles")
		.select(
			"*, subcontractor_profile:subcontractor_profiles(application_status)",
		)
		.order("created_at", { ascending: false });
	if (error) throw error;
	return data ?? [];
}

async function fetchAdminJobs(): Promise<JobData[]> {
	const { data, error } = await supabase
		.from("jobs")
		.select("*, builder:profiles!jobs_builder_id_fkey(full_name)")
		.order("created_at", { ascending: false });
	if (error) throw error;
	return (data ?? []).map((j) => ({
		id: j.id,
		title: j.title,
		trade_type: j.trade_type,
		location: j.suburb ? `${j.suburb}, ${j.state}` : j.location,
		status: j.status,
		builder_name: (j.builder as any)?.full_name ?? "Unknown",
		budget_min: j.budget_min,
		budget_max: j.budget_max,
		created_at: j.created_at,
	}));
}

async function fetchAdminBids(): Promise<BidData[]> {
	const { data, error } = await supabase
		.from("bids")
		.select(
			"*, subcontractor:profiles!bids_subcontractor_id_fkey(full_name), job:jobs(title)",
		)
		.order("created_at", { ascending: false });
	if (error) throw error;
	return (data ?? []).map((b) => ({
		id: b.id,
		subcontractor_name: (b.subcontractor as any)?.full_name ?? "Unknown",
		job_title: (b.job as any)?.title ?? "Unknown",
		amount: b.amount,
		pricing_type: b.pricing_type,
		margin_percent: b.margin_percent ?? undefined,
		status: b.status,
		created_at: b.created_at,
	}));
}

async function fetchAdminSubcontractorApplications(): Promise<
	SubcontractorApplicationData[]
> {
	const { data, error } = await supabase
		.from("subcontractor_profiles")
		.select(
			"*, profile:profiles!subcontractor_profiles_profile_id_fkey(full_name, email, phone, company_name, abn, user_id)",
		)
		.order("created_at", { ascending: false });
	if (error) throw error;
	return (data ?? []).map((a) => ({
		id: a.id,
		profile_id: a.profile_id,
		full_name: (a.profile as any)?.full_name ?? "Unknown",
		email: (a.profile as any)?.email ?? "Unknown",
		phone: (a.profile as any)?.phone,
		company_name: (a.profile as any)?.company_name,
		abn: (a.profile as any)?.abn,
		trades: a.trades ?? [],
		service_areas: a.service_areas ?? [],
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
	}));
}

export function useAdminDashboard() {
	const router = useRouter();
	const { user, profile, loading: authLoading, signOut } = useAuth();
	const queryClient = useQueryClient();
	const sendEmailMutation = useSendEmail();

	const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
	const [rejectionReason, setRejectionReason] = useState<string>("");
	const [rejectingId, setRejectingId] = useState<string | null>(null);
	const [rejectingType, setRejectingType] = useState<
		"builder" | "subcontractor" | null
	>(null);

	const profilesQuery = useQuery({
		queryKey: adminKeys.profiles,
		queryFn: fetchAdminProfiles,
		enabled: isAdmin === true,
		staleTime: 60 * 1000,
	});

	const jobsQuery = useQuery({
		queryKey: adminKeys.jobs,
		queryFn: fetchAdminJobs,
		enabled: isAdmin === true,
		staleTime: 60 * 1000,
	});

	const bidsQuery = useQuery({
		queryKey: adminKeys.bids,
		queryFn: fetchAdminBids,
		enabled: isAdmin === true,
		staleTime: 60 * 1000,
	});

	const subAppsQuery = useQuery({
		queryKey: adminKeys.subcontractorApplications,
		queryFn: fetchAdminSubcontractorApplications,
		enabled: isAdmin === true,
		staleTime: 60 * 1000,
	});

	const profilesData = profilesQuery.data ?? [];
	const jobsData = jobsQuery.data ?? [];
	const bidsData = bidsQuery.data ?? [];
	const subAppsData = subAppsQuery.data ?? [];

	const users = useMemo((): UserData[] => {
		const approved = profilesData.filter((p: any) => {
			if (p.role === "builder") return true;
			if (p.role === "subcontractor") {
				const sub = p.subcontractor_profile as any;
				return sub?.application_status === "approved";
			}
			return false;
		});
		return approved.map((p: any) => ({
			id: p.id,
			full_name: p.full_name,
			email: p.email,
			role: p.role,
			company_name: p.company_name,
			phone: p.phone,
			created_at: p.created_at,
		}));
	}, [profilesData]);

	const builderApplications = useMemo((): BuilderApplicationData[] => {
		const builders = profilesData.filter((p: any) => p.role === "builder");
		return builders.map((b: any) => ({
			id: b.id,
			full_name: b.full_name,
			email: b.email,
			phone: b.phone,
			company_name: b.company_name,
			abn: b.abn,
			application_status: b.application_status ?? "pending",
			created_at: b.created_at,
			user_id: b.user_id,
		}));
	}, [profilesData]);

	const subcontractorApplications = subAppsData;

	const stats = useMemo((): AdminStats => {
		const builderApps = profilesData.filter((p: any) => p.role === "builder");
		const pendingSubApps =
			subAppsData.filter((a) => a.application_status === "pending").length ?? 0;
		const pendingBuilderApps =
			builderApps.filter((b: any) => b.application_status === "pending")
				.length ?? 0;
		const builders = profilesData.filter(
			(p: any) => p.role === "builder",
		).length;
		const subcontractors = profilesData.filter(
			(p: any) => p.role === "subcontractor",
		).length;
		const completedJobs = jobsData.filter(
			(j) => j.status === "completed",
		).length;
		const totalJobValue =
			bidsData
				.filter((b) => b.status === "accepted")
				.reduce((s, b) => s + getBidTotalAmount(b), 0) ?? 0;
		return {
			users: profilesData.length,
			jobs: jobsData.length,
			bids: bidsData.length,
			pendingSubApps,
			pendingBuilderApps,
			builders,
			subcontractors,
			completedJobs,
			totalJobValue,
		};
	}, [profilesData, jobsData, bidsData, subAppsData]);

	const loading =
		profilesQuery.isLoading ||
		jobsQuery.isLoading ||
		bidsQuery.isLoading ||
		subAppsQuery.isLoading;

	const checkAdminStatus = useCallback(async () => {
		if (!user) {
			setIsAdmin(false);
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
			return;
		}
		setIsAdmin(true);
	}, [user]);

	useEffect(() => {
		if (authLoading) return;
		if (!user) {
			setIsAdmin(false);
			return;
		}
		checkAdminStatus();
	}, [user, authLoading, checkAdminStatus]);

	const invalidateAll = useCallback(() => {
		queryClient.invalidateQueries({ queryKey: adminKeys.profiles });
		queryClient.invalidateQueries({ queryKey: adminKeys.jobs });
		queryClient.invalidateQueries({ queryKey: adminKeys.bids });
		queryClient.invalidateQueries({
			queryKey: adminKeys.subcontractorApplications,
		});
	}, [queryClient]);

	const updateJobStatusMutation = useMutation({
		mutationFn: async ({
			jobId,
			newStatus,
		}: {
			jobId: string;
			newStatus: "open" | "in_progress" | "completed" | "cancelled";
		}) => {
			const { error } = await supabase
				.from("jobs")
				.update({ status: newStatus })
				.eq("id", jobId);
			if (error) throw error;
		},
		onSuccess: () => {
			toast({
				title: "Status Updated",
				description: "Job status updated",
			});
			queryClient.invalidateQueries({ queryKey: adminKeys.jobs });
		},
		onError: (error: Error) => {
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		},
	});

	const updateJobStatus = useCallback(
		async (
			jobId: string,
			newStatus: "open" | "in_progress" | "completed" | "cancelled",
		) => {
			await updateJobStatusMutation.mutateAsync({ jobId, newStatus });
		},
		[updateJobStatusMutation],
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

				const { error: subProfileError } = await supabase
					.from("subcontractor_profiles")
					.update({
						application_status: "approved",
						reviewed_at: new Date().toISOString(),
						reviewed_by: user?.id,
					})
					.eq("id", app.id);

				if (subProfileError) throw subProfileError;

				const { error: profileError } = await supabase
					.from("profiles")
					.update({
						application_status: "approved",
						reviewed_at: new Date().toISOString(),
						reviewed_by: user?.id,
					})
					.eq("id", app.profile_id);

				if (profileError) throw profileError;

				const { data: verifyData, error: verifyError } = await supabase
					.from("profiles")
					.select("application_status")
					.eq("id", app.profile_id)
					.single();

				if (verifyError || verifyData?.application_status !== "approved")
					throw new Error("Failed to verify update");

				await supabase.from("notifications").insert({
					user_id: app.user_id,
					title: "Application Approved!",
					message:
						"Your subcontractor application has been approved. You can now log in and start bidding on jobs.",
					type: "success",
					link: "/login",
				});

				try {
					await sendEmailMutation.mutateAsync({
						type: "application_approved",
						email: app.email,
						name: app.full_name,
					});
				} catch (emailError) {
					logger.error("Failed to send approval email:", emailError);
				}

				toast({
					title: "Approved",
					description: `${app.full_name}'s application has been approved.`,
				});
				queryClient.invalidateQueries({
					queryKey: adminKeys.subcontractorApplications,
				});
				queryClient.invalidateQueries({ queryKey: adminKeys.profiles });
			} catch (error: unknown) {
				logger.error("Error approving subcontractor application:", error);
				toast({
					title: "Error",
					description:
						error instanceof Error
							? error.message
							: "Failed to approve application.",
					variant: "destructive",
				});
			}
		},
		[user?.id, sendEmailMutation, queryClient],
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
				await supabase
					.from("subcontractor_profiles")
					.update({
						application_status: "rejected",
						rejection_reason: rejectionReason,
						reviewed_at: new Date().toISOString(),
						reviewed_by: user?.id,
					})
					.eq("id", app.id);

				await supabase
					.from("profiles")
					.update({
						application_status: "rejected",
						reviewed_at: new Date().toISOString(),
						reviewed_by: user?.id,
					})
					.eq("id", app.profile_id);

				await supabase.from("notifications").insert({
					user_id: app.user_id,
					title: "Application Update",
					message: `Your application was not approved. Reason: ${rejectionReason}`,
					type: "error",
				});

				try {
					await sendEmailMutation.mutateAsync({
						type: "application_rejected",
						email: app.email,
						name: app.full_name,
					});
				} catch (emailError) {
					logger.error("Failed to send rejection email:", emailError);
				}

				toast({
					title: "Rejected",
					description: `${app.full_name}'s application has been rejected.`,
				});
				setRejectingId(null);
				setRejectingType(null);
				setRejectionReason("");
				queryClient.invalidateQueries({
					queryKey: adminKeys.subcontractorApplications,
				});
				queryClient.invalidateQueries({ queryKey: adminKeys.profiles });
			} catch (error: unknown) {
				toast({
					title: "Error",
					description: error instanceof Error ? error.message : "Failed",
					variant: "destructive",
				});
			}
		},
		[rejectionReason, user?.id, sendEmailMutation, queryClient],
	);

	const approveBuilderApplication = useCallback(
		async (app: BuilderApplicationData) => {
			try {
				const { error } = await supabase
					.from("profiles")
					.update({
						application_status: "approved",
						reviewed_at: new Date().toISOString(),
						reviewed_by: user?.id,
					})
					.eq("id", app.id)
					.select();

				if (error) throw error;

				const { data: verifyData, error: verifyError } = await supabase
					.from("profiles")
					.select("application_status, trial_started_at")
					.eq("id", app.id)
					.single();

				if (
					verifyError ||
					verifyData?.application_status !== "approved" ||
					!verifyData?.trial_started_at
				)
					throw new Error("Failed to verify update");

				await supabase.from("notifications").insert({
					user_id: app.user_id,
					title: "Application Approved!",
					message:
						"Your builder application has been approved. You can now log in and start posting jobs.",
					type: "success",
					link: "/login",
				});

				try {
					await sendEmailMutation.mutateAsync({
						type: "application_approved",
						email: app.email,
						name: app.full_name,
					});
				} catch (emailError) {
					logger.error("Failed to send approval email:", emailError);
				}

				toast({
					title: "Approved",
					description: `${app.full_name}'s builder application has been approved.`,
				});
				queryClient.invalidateQueries({ queryKey: adminKeys.profiles });
			} catch (error: unknown) {
				toast({
					title: "Error",
					description:
						error instanceof Error ? error.message : "Failed to approve.",
					variant: "destructive",
				});
			}
		},
		[user?.id, sendEmailMutation, queryClient],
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
				await supabase
					.from("profiles")
					.update({
						application_status: "rejected",
						reviewed_at: new Date().toISOString(),
						reviewed_by: user?.id,
					})
					.eq("id", app.id);

				await supabase.from("notifications").insert({
					user_id: app.user_id,
					title: "Application Update",
					message: `Your builder application was not approved. Reason: ${rejectionReason}`,
					type: "error",
				});

				try {
					await sendEmailMutation.mutateAsync({
						type: "application_rejected",
						email: app.email,
						name: app.full_name,
					});
				} catch (emailError) {
					logger.error("Failed to send rejection email:", emailError);
				}

				toast({
					title: "Rejected",
					description: `${app.full_name}'s builder application has been rejected.`,
				});
				setRejectingId(null);
				setRejectingType(null);
				setRejectionReason("");
				queryClient.invalidateQueries({ queryKey: adminKeys.profiles });
			} catch (error: unknown) {
				toast({
					title: "Error",
					description: error instanceof Error ? error.message : "Failed",
					variant: "destructive",
				});
			}
		},
		[rejectionReason, user?.id, sendEmailMutation, queryClient],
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
		jobs: jobsData,
		bids: bidsData,
		builderApplications,
		subcontractorApplications,
		rejectionReason,
		rejectingId,
		rejectingType,
		setRejectionReason,
		setRejectingId,
		setRejectingType,
		fetchAllData: invalidateAll,
		updateJobStatus,
		approveBuilderApplication,
		rejectBuilderApplication,
		approveSubcontractorApplication,
		rejectSubcontractorApplication,
		handleSignOut,
	};
}
