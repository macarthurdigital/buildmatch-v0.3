"use client";
import { Clock, HardHat } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import Sidebar from "@/app/(admin)/_components/sidebar/Sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

export default function SubcontractorLayoutClient({
	children,
}: {
	children: ReactNode;
}) {
	const { user, profile, loading, hasDualAccess, signOut } = useAuth();
	const router = useRouter();
	const [subcontractorApprovalStatus, setSubcontractorApprovalStatus] =
		useState<string | null>(null);
	const [checkingApproval, setCheckingApproval] = useState(false);

	// Check subcontractor approval status (only when profile id/role changes, not on every profile refetch e.g. tab return)
	const profileId = profile?.id;
	const profileRole = profile?.role;
	useEffect(() => {
		async function checkSubcontractorApproval() {
			if (!profile || profile.role !== "subcontractor") {
				setCheckingApproval(false);
				return;
			}

			// Use application_status from profile when available (single source of truth)
			if (profile.application_status != null && profile.application_status !== "") {
				setSubcontractorApprovalStatus(profile.application_status);
				setCheckingApproval(false);
				return;
			}

			setCheckingApproval(true);
			try {
				const { data, error } = await supabase
					.from("subcontractor_profiles")
					.select("application_status")
					.eq("profile_id", profile.id)
					.single();

				if (error) {
					logger.error("Error checking subcontractor approval:", error);
					setSubcontractorApprovalStatus(null);
				} else {
					setSubcontractorApprovalStatus(data?.application_status || null);
				}
			} catch (err) {
				logger.error("Error checking subcontractor approval:", err);
				setSubcontractorApprovalStatus(null);
			} finally {
				setCheckingApproval(false);
			}
		}

		if (profile && profile.role === "subcontractor") {
			checkSubcontractorApproval();
		} else {
			setCheckingApproval(false);
		}
	}, [profileId, profileRole]);

	// Redirect if not authenticated
	useEffect(() => {
		if (!loading && !user) {
			router.replace("/login");
		}
	}, [user, loading, router]);

	// Redirect if wrong role (unless dual access)
	useEffect(() => {
		if (
			!loading &&
			profile &&
			profile.role !== "subcontractor" &&
			!hasDualAccess
		) {
			const redirectPath =
				profile.role === "builder" ? "/builder/dashboard" : "/";
			router.replace(redirectPath);
		}
	}, [profile, loading, hasDualAccess, router]);

	// Full-screen loading only for initial auth load; don't block UI when re-checking approval (e.g. tab return)
	if (loading) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<div className="animate-pulse text-muted-foreground">Loading...</div>
			</div>
		);
	}

	// Not authenticated - redirect handled in useEffect, but show loading during redirect
	if (!user) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<div className="animate-pulse text-muted-foreground">
					Redirecting...
				</div>
			</div>
		);
	}

	// No profile - show loading
	if (!profile) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<div className="animate-pulse text-muted-foreground">
					Loading profile...
				</div>
			</div>
		);
	}

	// Wrong role - redirect handled in useEffect, but show loading during redirect
	if (profile.role !== "subcontractor" && !hasDualAccess) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<div className="animate-pulse text-muted-foreground">
					Redirecting...
				</div>
			</div>
		);
	}

	// Do not render dashboard until approval status is known (prevents flash)
	if (
		profile.role === "subcontractor" &&
		(checkingApproval || subcontractorApprovalStatus === null)
	) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<div className="animate-pulse text-muted-foreground">
					Checking access...
				</div>
			</div>
		);
	}

	// Check subcontractor approval status - pending
	if (
		profile.role === "subcontractor" &&
		subcontractorApprovalStatus === "pending"
	) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background p-4">
				<Card className="w-full max-w-md">
					<CardContent className="pt-6 text-center">
						<div className="mb-4 flex justify-center">
							<div className="rounded-full bg-primary/10 p-3">
								<Clock className="h-8 w-8 text-primary" />
							</div>
						</div>
						<div className="mb-2 flex items-center justify-center gap-2">
							<HardHat className="h-5 w-5 text-muted-foreground" />
							<h2 className="font-bold text-xl">Application Pending</h2>
						</div>
						<p className="mb-6 text-muted-foreground">
							Your subcontractor application is currently under review. We'll
							notify you via email once your account has been approved.
						</p>
						<div className="mb-6 rounded-lg bg-muted/50 p-3 text-muted-foreground text-sm">
							Typical review time: 1-2 business days
						</div>
						<div className="flex flex-col gap-2">
							<Button asChild className="w-full">
								<Link href="/">Return to Home</Link>
							</Button>
							<Button variant="ghost" onClick={signOut}>
								Sign Out
							</Button>
						</div>
					</CardContent>
				</Card>
			</div>
		);
	}

	// Check if subcontractor was rejected
	if (
		profile.role === "subcontractor" &&
		subcontractorApprovalStatus === "rejected"
	) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background p-4">
				<Card className="w-full max-w-md">
					<CardContent className="pt-6 text-center">
						<div className="mb-4 flex justify-center">
							<div className="rounded-full bg-destructive/10 p-3">
								<HardHat className="h-8 w-8 text-destructive" />
							</div>
						</div>
						<h2 className="mb-2 font-bold text-xl">Application Not Approved</h2>
						<p className="mb-6 text-muted-foreground">
							Unfortunately, your subcontractor application was not approved at
							this time. Please contact our support team if you have any
							questions.
						</p>
						<div className="flex flex-col gap-2">
							<Button asChild className="w-full">
								<Link href="/contact">Contact Support</Link>
							</Button>
							<Button variant="ghost" onClick={signOut}>
								Sign Out
							</Button>
						</div>
					</CardContent>
				</Card>
			</div>
		);
	}

	// All checks passed - render children with Sidebar shell
	return <Sidebar type="subcontractor">{children}</Sidebar>;
}
