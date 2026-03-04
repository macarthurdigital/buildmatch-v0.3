"use client";
import { Building2, Clock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import Sidebar from "@/app/(admin)/_components/sidebar/Sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

export default function BuilderLayout({ children }: { children: ReactNode }) {
	const { user, profile, loading, hasDualAccess, signOut } = useAuth();
	const router = useRouter();
	const [builderApprovalStatus, setBuilderApprovalStatus] = useState<
		string | null
	>(null);
	const [checkingApproval, setCheckingApproval] = useState(false);

	// Check builder approval status (only when profile id/role changes, not on every profile refetch e.g. tab return)
	const profileId = profile?.id;
	const profileRole = profile?.role;
	useEffect(() => {
		async function checkBuilderApproval() {
			if (!profile || profile.role !== "builder") {
				setCheckingApproval(false);
				return;
			}

			setCheckingApproval(true);
			try {
				const { data, error } = await supabase
					.from("profiles")
					.select("application_status")
					.eq("id", profile.id)
					.single();

				if (error) {
					logger.error("Error checking builder approval:", error);
					setBuilderApprovalStatus(null);
				} else {
					setBuilderApprovalStatus(data?.application_status || null);
				}
			} catch (err) {
				logger.error("Error checking builder approval:", err);
				setBuilderApprovalStatus(null);
			} finally {
				setCheckingApproval(false);
			}
		}

		if (profile && profile.role === "builder") {
			checkBuilderApproval();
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
		if (!loading && profile && profile.role !== "builder" && !hasDualAccess) {
			const redirectPath =
				profile.role === "subcontractor" ? "/subcontractor/dashboard" : "/";
			router.replace(redirectPath as any);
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
	if (profile.role !== "builder" && !hasDualAccess) {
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
		profile.role === "builder" &&
		(checkingApproval || builderApprovalStatus === null)
	) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<div className="animate-pulse text-muted-foreground">
					Checking access...
				</div>
			</div>
		);
	}

	// Check builder approval status - pending
	if (profile.role === "builder" && builderApprovalStatus === "pending") {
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
							<Building2 className="h-5 w-5 text-muted-foreground" />
							<h2 className="font-bold text-xl">Application Pending</h2>
						</div>
						<p className="mb-6 text-muted-foreground">
							Your builder application is currently under review. We'll notify
							you via email once your account has been approved.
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

	// Check if builder was rejected
	if (profile.role === "builder" && builderApprovalStatus === "rejected") {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background p-4">
				<Card className="w-full max-w-md">
					<CardContent className="pt-6 text-center">
						<div className="mb-4 flex justify-center">
							<div className="rounded-full bg-destructive/10 p-3">
								<Building2 className="h-8 w-8 text-destructive" />
							</div>
						</div>
						<h2 className="mb-2 font-bold text-xl">Application Not Approved</h2>
						<p className="mb-6 text-muted-foreground">
							Unfortunately, your builder application was not approved at this
							time. Please contact our support team if you have any questions.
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
	return(
	<>
		<Sidebar type="builder">{children}</Sidebar>
	</>
	)	
}
