"use client";
import { CheckCircle, Loader2, XCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type Status = "loading" | "confirmed" | "error";

const REDIRECT_SECONDS = 5;

export default function AuthCallback() {
	const [status, setStatus] = useState<Status>("loading");
	const [redirectIn, setRedirectIn] = useState(REDIRECT_SECONDS);
	const router = useRouter();

	useEffect(() => {
		// Supabase JS v2 automatically detects the session from the URL hash or
		// query params on page load. We listen for SIGNED_IN then sign out
		// immediately, since new users are pending admin approval.
		const {
			data: { subscription },
		} = supabase.auth.onAuthStateChange(async (event, session) => {
			if (event === "SIGNED_IN" && session) {
				await supabase.auth.signOut();
				setStatus("confirmed");
				toast.success("Email confirmed", {
					description:
						"Our team will review your application and email you once approved.",
				});
			}
		});

		// Fallback: if no auth event fires within 5s, show an error
		const timeout = setTimeout(() => {
			setStatus((current) => {
				if (current === "loading") {
					toast.error("Invalid or expired link", {
						description: "Please sign up again or contact support.",
					});
					return "error";
				}
				return current;
			});
		}, 5000);

		return () => {
			subscription.unsubscribe();
			clearTimeout(timeout);
		};
	}, []);

	// When confirmed, redirect to homepage after 5 seconds and show countdown
	useEffect(() => {
		if (status !== "confirmed") return;
		const redirectTimeout = setTimeout(() => {
			router.push("/");
		}, REDIRECT_SECONDS * 1000);
		const countdownInterval = setInterval(() => {
			setRedirectIn((prev) => Math.max(0, prev - 1));
		}, 1000);
		return () => {
			clearTimeout(redirectTimeout);
			clearInterval(countdownInterval);
		};
	}, [status, router]);

	if (status === "loading") {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<div className="flex flex-col items-center gap-3 text-muted-foreground">
					<Loader2 className="h-8 w-8 animate-spin" />
					<p>Confirming your email…</p>
				</div>
			</div>
		);
	}

	if (status === "confirmed") {
		return (
			<div className="flex min-h-screen flex-col bg-background">
				<main className="flex flex-1 items-center justify-center px-4 py-16">
					<div className="w-full max-w-lg">
						<div className="rounded-xl border border-border bg-card p-8 text-center shadow-soft">
							<div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/20">
								<CheckCircle className="h-8 w-8 text-green-600" />
							</div>
							<h1 className="mb-3 font-bold text-2xl text-foreground">
								Email Confirmed!
							</h1>
							<p className="mb-6 text-muted-foreground">
								Your email address has been verified. Our team will review your
								application and get back to you within 2–3 business days.
							</p>
							<div className="mb-6 rounded-lg bg-muted/50 p-4 text-muted-foreground text-sm">
								<p className="mb-1 font-medium text-foreground">
									What happens next?
								</p>
								<ul className="space-y-1 text-left">
									<li>• We'll verify your credentials and experience</li>
									<li>• You'll receive an email once approved</li>
									<li>• Then you can log in and get started</li>
								</ul>
							</div>
							<p className="mb-4 text-muted-foreground text-sm">
								Redirecting to home in {redirectIn} second
								{redirectIn !== 1 ? "s" : ""}…
							</p>
							<Link href="/">
								<Button className="w-full">Return Home</Button>
							</Link>
						</div>
					</div>
				</main>
			</div>
		);
	}

	return (
		<div className="flex min-h-screen flex-col bg-background">
			<main className="flex flex-1 items-center justify-center px-4 py-16">
				<div className="w-full max-w-md">
					<div className="rounded-xl border border-border bg-card p-8 text-center shadow-soft">
						<div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/20">
							<XCircle className="h-8 w-8 text-red-500" />
						</div>
						<h1 className="mb-3 font-bold text-2xl text-foreground">
							Invalid or Expired Link
						</h1>
						<p className="mb-6 text-muted-foreground">
							This confirmation link is invalid or has already been used. Please
							sign up again or contact support if you need help.
						</p>
						<div className="space-y-3">
							<Link href="/signup/subcontractor">
								<Button className="w-full">Sign Up as Subcontractor</Button>
							</Link>
							<Link href="/signup/builder">
								<Button variant="outline" className="w-full">
									Sign Up as Builder
								</Button>
							</Link>
							<Link href="/login">
								<Button variant="ghost" className="w-full">
									Back to Login
								</Button>
							</Link>
						</div>
					</div>
				</div>
			</main>
		</div>
	);
}
