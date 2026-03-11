"use client";
import { ArrowRight, Building2, Check, Gift, HardHat } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";

function GetStartedContent() {
	const searchParams = useSearchParams();
	const referralCode = searchParams.get("ref");

	return (
		<main className="min-h-screen bg-background">
			<section className="relative bg-gradient-hero pt-32 pb-20">
				<div className="container relative z-10 mx-auto px-4">
					<div className="mx-auto max-w-3xl text-center">
						<h1 className="mb-6 font-extrabold text-4xl text-primary-foreground md:text-5xl lg:text-6xl dark:text-primary">
							Get Started with <span className="text-gradient">BuildMatch</span>
						</h1>
						<p className="mx-auto max-w-2xl text-lg text-primary-foreground/80 dark:text-primary/80">
							Join thousands of builders and subcontractors already using
							BuildMatch to streamline their projects.
						</p>
					</div>
				</div>
			</section>

			<section className="-mt-10 py-24">
				<div className="container mx-auto px-4">
					{referralCode && (
						<div className="mx-auto mb-8 max-w-4xl">
							<div className="flex items-center justify-center gap-3 rounded-lg border border-primary/20 bg-primary/10 p-4">
								<Gift className="h-5 w-5 text-primary" />
								<p className="font-medium text-foreground text-sm">
									Referral code{" "}
									<span className="rounded bg-background px-2 py-1 font-mono">
										{referralCode}
									</span>{" "}
									applied! When you complete your first job, your referrer gets
									50% off their next commission (subcontractor referral) or 1
									month Premium (builder referral).
								</p>
							</div>
						</div>
					)}
					<div className="mx-auto grid max-w-4xl gap-8 md:grid-cols-2">
						<Card className="relative overflow-hidden border-2 transition-colors hover:border-primary">
							<CardHeader className="pb-4">
								<div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10">
									<Building2 className="h-7 w-7 text-primary" />
								</div>
								<CardTitle className="text-2xl">I'm a Builder</CardTitle>
								<CardDescription>
									Post jobs and find qualified subcontractors for your projects
								</CardDescription>
							</CardHeader>
							<CardContent className="space-y-4">
								<ul className="space-y-3">
									{[
										"Post unlimited jobs",
										"Receive competitive bids",
										"Verified subcontractors",
										"Project management tools",
										"Secure payment processing",
									].map((feature) => (
										<li key={feature} className="flex items-center gap-3">
											<Check className="h-5 w-5 shrink-0 text-primary" />
											<span className="text-muted-foreground text-sm">
												{feature}
											</span>
										</li>
									))}
								</ul>
								<Button
									asChild
									variant="success"
									className="mt-6 w-full"
									size="lg"
								>
									<Link
										href={
											`/signup/builder${referralCode ? `?ref=${referralCode}` : ""}` as any
										}
									>
										Sign Up as Builder <ArrowRight className="ml-2 h-4 w-4" />
									</Link>
								</Button>
							</CardContent>
						</Card>

						<Card className="relative overflow-hidden border-2 transition-colors hover:border-accent">
							<CardHeader className="pb-4">
								<div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-accent/10">
									<HardHat className="h-7 w-7 text-accent" />
								</div>
								<CardTitle className="text-2xl">I'm a Subcontractor</CardTitle>
								<CardDescription>
									Find jobs and grow your business with quality projects
								</CardDescription>
							</CardHeader>
							<CardContent className="space-y-4">
								<ul className="space-y-3">
									{[
										"Browse available jobs",
										"Submit competitive bids",
										"Build your reputation",
										"Portable work history",
										"Get paid securely",
									].map((feature) => (
										<li key={feature} className="flex items-center gap-3">
											<Check className="h-5 w-5 shrink-0 text-accent" />
											<span className="text-muted-foreground text-sm">
												{feature}
											</span>
										</li>
									))}
								</ul>
								<Button
									asChild
									variant="accent"
									className="mt-6 w-full"
									size="lg"
								>
									<Link
										href={
											`/signup/subcontractor${referralCode ? `?ref=${referralCode}` : ""}` as any
										}
									>
										Sign Up as Subcontractor{" "}
										<ArrowRight className="ml-2 h-4 w-4" />
									</Link>
								</Button>
							</CardContent>
						</Card>
					</div>

					<div className="mt-12 text-center">
						<p className="text-muted-foreground">
							Already have an account?{" "}
							<Link
								href="/login"
								className="font-medium text-primary hover:underline"
							>
								Log in here
							</Link>
						</p>
					</div>
				</div>
			</section>
		</main>
	);
}

export default function GetStarted() {
	return (
		<Suspense
			fallback={
				<main className="flex min-h-screen items-center justify-center bg-background">
					<div className="animate-pulse text-muted-foreground">Loading...</div>
				</main>
			}
		>
			<GetStartedContent />
		</Suspense>
	);
}
