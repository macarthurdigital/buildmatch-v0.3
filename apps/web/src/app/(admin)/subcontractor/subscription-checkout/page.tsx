"use client";

import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

const PLAN = "premium" as const;

export default function SubcontractorSubscriptionCheckout() {
	const searchParams = useSearchParams();
	const [redirecting, setRedirecting] = useState(false);
	const [checkoutError, setCheckoutError] = useState<string | null>(null);
	const started = useRef(false);

	const canceled = searchParams.get("canceled") === "true";
	const planParam = searchParams.get("plan") || PLAN;

	const startCheckout = useCallback(async () => {
		if (planParam !== "premium") return;
		const {
			data: { session },
		} = await supabase.auth.getSession();
		if (!session?.access_token) {
			setCheckoutError("Please sign in to continue.");
			return;
		}
		setRedirecting(true);
		setCheckoutError(null);
		try {
			const res = await fetch(
				"/api/stripe/subscriptions/subcontractor-checkout-session",
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						Authorization: `Bearer ${session.access_token}`,
					},
					body: JSON.stringify({ plan: "premium" }),
				},
			);
			const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
			if (!res.ok) {
				setCheckoutError(data.error ?? "Could not start checkout.");
				setRedirecting(false);
				return;
			}
			if (data.url) {
				window.location.href = data.url;
			} else {
				setRedirecting(false);
			}
		} catch {
			setCheckoutError("Something went wrong. Please try again.");
			setRedirecting(false);
		}
	}, [planParam]);

	useEffect(() => {
		if (canceled || started.current) return;
		if (planParam !== "premium") return;
		started.current = true;
		setRedirecting(true);
		startCheckout();
	}, [canceled, planParam, startCheckout]);

	if (canceled) {
		return (
			<div className="mx-auto max-w-lg space-y-6 py-12">
				<Button variant="ghost" asChild className="mb-4">
					<Link href="/subcontractor/premium">
						<ArrowLeft className="mr-2 h-4 w-4" />
						Back to Premium
					</Link>
				</Button>
				<Card>
					<CardHeader>
						<CardTitle>Checkout canceled</CardTitle>
						<CardDescription>
							You canceled the checkout. No charge was made. You can try again
							whenever you’re ready.
						</CardDescription>
					</CardHeader>
					<CardContent>
						<Button asChild variant="accent" size="lg" className="w-full">
							<Link href="/subcontractor/premium">Back to Premium</Link>
						</Button>
					</CardContent>
				</Card>
			</div>
		);
	}

	if (redirecting) {
		return (
			<div className="mx-auto max-w-lg space-y-6 py-12">
				<Card className="border-accent/50 bg-accent/5">
					<CardContent className="flex flex-col items-center justify-center gap-3 py-12">
						<Loader2 className="h-10 w-10 animate-spin text-accent" />
						<p className="font-medium text-foreground">
							Redirecting to checkout…
						</p>
						<p className="text-muted-foreground text-sm">
							Complete payment on Stripe to activate your plan.
						</p>
					</CardContent>
				</Card>
			</div>
		);
	}

	if (checkoutError) {
		return (
			<div className="mx-auto max-w-lg space-y-6 py-12">
				<Button variant="ghost" asChild className="mb-4">
					<Link href="/subcontractor/premium">
						<ArrowLeft className="mr-2 h-4 w-4" />
						Back to Premium
					</Link>
				</Button>
				<Card>
					<CardHeader>
						<CardTitle>Checkout could not be started</CardTitle>
						<CardDescription>{checkoutError}</CardDescription>
					</CardHeader>
					<CardContent>
						<Button
							variant="accent"
							size="lg"
							className="w-full"
							onClick={() => {
								started.current = false;
								startCheckout();
							}}
						>
							Try again
						</Button>
					</CardContent>
				</Card>
			</div>
		);
	}

	// Still loading / about to redirect
	return (
		<div className="mx-auto max-w-lg space-y-6 py-12">
			<Card className="border-accent/50 bg-accent/5">
				<CardContent className="flex flex-col items-center justify-center gap-3 py-12">
					<Loader2 className="h-10 w-10 animate-spin text-accent" />
					<p className="font-medium text-foreground">
						Redirecting to checkout…
					</p>
					<p className="text-muted-foreground text-sm">
						Complete payment on Stripe to activate your plan.
					</p>
				</CardContent>
			</Card>
		</div>
	);
}
