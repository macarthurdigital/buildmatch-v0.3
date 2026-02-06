"use client";

import { CreditCard, ExternalLink, Loader2, CheckCircle2, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { toast } from "@/hooks/use-toast";

interface StripeAccountStatus {
	exists: boolean;
	stripe_account_id?: string;
	onboarding_status: "pending" | "in_progress" | "complete" | "rejected" | null;
	charges_enabled?: boolean;
	payouts_enabled?: boolean;
	details_submitted?: boolean;
	email?: string | null;
	country?: string | null;
	error?: string;
}

export default function SubcontractorStripeOnboarding() {
	const [loading, setLoading] = useState(true);
	const [creating, setCreating] = useState(false);
	const [status, setStatus] = useState<StripeAccountStatus | null>(null);

	const fetchStatus = async () => {
		setLoading(true);
		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();

			if (!session?.access_token) {
				throw new Error("Not authenticated");
			}

			const response = await fetch("/api/stripe/connect/account-status", {
				headers: {
					Authorization: `Bearer ${session.access_token}`,
				},
			});

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.error || "Failed to fetch status");
			}

			const data = await response.json();
			setStatus(data);
		} catch (error: any) {
			logger.error("Error fetching Stripe account status:", error);
			toast({
				title: "Error",
				description: error.message || "Failed to load Stripe account status",
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		fetchStatus();
	}, []);

	const handleCreateAccount = async () => {
		setCreating(true);
		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();

			if (!session?.access_token) {
				throw new Error("Not authenticated");
			}

			const response = await fetch("/api/stripe/connect/create-account", {
				method: "POST",
				headers: {
					Authorization: `Bearer ${session.access_token}`,
				},
			});

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.error || "Failed to create account");
			}

			toast({
				title: "Account Created",
				description: "Stripe account created successfully. Please complete onboarding.",
			});

			await fetchStatus();
		} catch (error: any) {
			logger.error("Error creating Stripe account:", error);
			toast({
				title: "Error",
				description: error.message || "Failed to create Stripe account",
				variant: "destructive",
			});
		} finally {
			setCreating(false);
		}
	};

	const handleStartOnboarding = async () => {
		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();

			if (!session?.access_token) {
				throw new Error("Not authenticated");
			}

			const response = await fetch(
				"/api/stripe/connect/create-onboarding-link",
				{
					method: "POST",
					headers: {
						Authorization: `Bearer ${session.access_token}`,
					},
				},
			);

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.error || "Failed to create onboarding link");
			}

			const data = await response.json();
			if (data.url) {
				window.location.href = data.url;
			}
		} catch (error: any) {
			logger.error("Error creating onboarding link:", error);
			toast({
				title: "Error",
				description: error.message || "Failed to start onboarding",
				variant: "destructive",
			});
		}
	};

	const getStatusBadge = () => {
		if (!status?.exists) {
			return (
				<Badge variant="secondary" className="gap-1">
					<XCircle className="h-3 w-3" />
					Not Started
				</Badge>
			);
		}

		switch (status.onboarding_status) {
			case "complete":
				return (
					<Badge variant="default" className="gap-1 bg-green-600">
						<CheckCircle2 className="h-3 w-3" />
						Complete
					</Badge>
				);
			case "in_progress":
				return (
					<Badge variant="default" className="gap-1 bg-yellow-600">
						<Loader2 className="h-3 w-3 animate-spin" />
						In Progress
					</Badge>
				);
			case "rejected":
				return (
					<Badge variant="destructive" className="gap-1">
						<XCircle className="h-3 w-3" />
						Rejected
					</Badge>
				);
			default:
				return (
					<Badge variant="secondary" className="gap-1">
						Pending
					</Badge>
				);
		}
	};

	if (loading) {
		return (
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<CreditCard className="h-5 w-5" />
						Payment Setup
					</CardTitle>
					<CardDescription>
						Set up your Stripe account to receive payments
					</CardDescription>
				</CardHeader>
				<CardContent>
					<div className="flex items-center justify-center py-8">
						<Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
					</div>
				</CardContent>
			</Card>
		);
	}

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<CreditCard className="h-5 w-5" />
					Payment Setup
				</CardTitle>
				<CardDescription>
					Set up your Stripe account to receive payments from builders
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				<div className="flex items-center justify-between">
					<div>
						<p className="text-sm font-medium">Stripe Account Status</p>
						<p className="text-xs text-muted-foreground">
							{status?.exists
								? "Your Stripe Express account is set up"
								: "No Stripe account found"}
						</p>
					</div>
					{getStatusBadge()}
				</div>

				{status?.exists && status.onboarding_status === "complete" && (
					<div className="rounded-lg bg-green-50 p-4 dark:bg-green-950">
						<div className="flex items-start gap-3">
							<CheckCircle2 className="h-5 w-5 text-green-600" />
							<div className="flex-1">
								<p className="text-sm font-medium text-green-900 dark:text-green-100">
									Account Ready
								</p>
								<p className="mt-1 text-xs text-green-700 dark:text-green-300">
									Your Stripe account is fully set up. You can now receive
									payments from builders.
									{status.charges_enabled && status.payouts_enabled && (
										<span className="block mt-1">
											Charges and payouts are enabled.
										</span>
									)}
								</p>
							</div>
						</div>
					</div>
				)}

				{status?.exists &&
					status.onboarding_status !== "complete" &&
					status.onboarding_status !== null && (
						<div className="rounded-lg bg-yellow-50 p-4 dark:bg-yellow-950">
							<div className="flex items-start gap-3">
								<Loader2 className="h-5 w-5 text-yellow-600 animate-spin" />
								<div className="flex-1">
									<p className="text-sm font-medium text-yellow-900 dark:text-yellow-100">
										Onboarding In Progress
									</p>
									<p className="mt-1 text-xs text-yellow-700 dark:text-yellow-300">
										Please complete your Stripe onboarding to start receiving
										payments.
									</p>
								</div>
							</div>
						</div>
					)}

				{!status?.exists && (
					<div className="rounded-lg bg-blue-50 p-4 dark:bg-blue-950">
						<div className="flex items-start gap-3">
							<CreditCard className="h-5 w-5 text-blue-600" />
							<div className="flex-1">
								<p className="text-sm font-medium text-blue-900 dark:text-blue-100">
									Get Started
								</p>
								<p className="mt-1 text-xs text-blue-700 dark:text-blue-300">
									Create a Stripe Express account to receive payments. You'll
									need to provide business details, bank information, and tax
									details.
								</p>
							</div>
						</div>
					</div>
				)}

				<div className="flex gap-2">
					{!status?.exists && (
						<Button
							onClick={handleCreateAccount}
							disabled={creating}
							className="gap-2"
						>
							{creating ? (
								<>
									<Loader2 className="h-4 w-4 animate-spin" />
									Creating...
								</>
							) : (
								<>
									<CreditCard className="h-4 w-4" />
									Create Stripe Account
								</>
							)}
						</Button>
					)}

					{status?.exists &&
						status.onboarding_status !== "complete" &&
						status.onboarding_status !== null && (
							<Button
								onClick={handleStartOnboarding}
								className="gap-2"
							>
								<ExternalLink className="h-4 w-4" />
								Continue Onboarding
							</Button>
						)}

					{status?.exists && status.onboarding_status === "complete" && (
						<Button
							onClick={handleStartOnboarding}
							variant="outline"
							className="gap-2"
						>
							<ExternalLink className="h-4 w-4" />
							Manage Account
						</Button>
					)}
				</div>

				{status?.exists && (
					<div className="pt-4 border-t">
						<p className="text-xs text-muted-foreground">
							Account ID: {status.stripe_account_id}
						</p>
						{status.email && (
							<p className="text-xs text-muted-foreground">
								Email: {status.email}
							</p>
						)}
					</div>
				)}
			</CardContent>
		</Card>
	);
}
