"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Building2, CheckCircle, Clock } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

const signupSchema = z
	.object({
		email: z.string().email("Invalid email address"),
		password: z.string().min(8, "Password must be at least 8 characters"),
		confirmPassword: z.string(),
		fullName: z.string().min(2, "Full name is required"),
		companyName: z.string().min(2, "Company name is required"),
		abn: z
			.string()
			.min(11, "ABN must be 11 digits")
			.max(14, "Invalid ABN format"),
		builderLicenseNumber: z
			.string()
			.min(2, "Builder license number is required"),
	})
	.refine((data) => data.password === data.confirmPassword, {
		message: "Passwords don't match",
		path: ["confirmPassword"],
	});

type SignupFormData = z.infer<typeof signupSchema>;

function BuilderSignupContent() {
	const [isLoading, setIsLoading] = useState(false);
	const [applicationSubmitted, setApplicationSubmitted] = useState(false);
	const router = useRouter();
	const { toast } = useToast();
	const searchParams = useSearchParams();
	const referralCode = searchParams.get("ref");

	const form = useForm<SignupFormData>({
		resolver: zodResolver(signupSchema),
		defaultValues: {
			email: "",
			password: "",
			confirmPassword: "",
			fullName: "",
			companyName: "",
			abn: "",
			builderLicenseNumber: "",
		},
	});

	const onSubmit = async (data: SignupFormData) => {
		setIsLoading(true);

		try {
			// Use environment variable for production, fallback to window.location.origin for dev
			// Priority: NEXT_PUBLIC_SITE_URL > NEXT_PUBLIC_VERCEL_URL > window.location.origin
			const siteUrl =
				process.env.NEXT_PUBLIC_SITE_URL ||
				(process.env.NEXT_PUBLIC_VERCEL_URL
					? `https://${process.env.NEXT_PUBLIC_VERCEL_URL}`
					: window.location.origin);
			const redirectUrl = `${siteUrl}/`;

			const { data: authData, error: authError } = await supabase.auth.signUp({
				email: data.email,
				password: data.password,
				options: {
					emailRedirectTo: redirectUrl,
				},
			});

			if (authError) {
				if (authError.message.includes("already registered")) {
					toast({
						title: "Account exists",
						description:
							"This email is already registered. Please log in instead.",
						variant: "destructive",
					});
				} else {
					throw authError;
				}
				return;
			}

		if (authData.user) {
			// Use the Next.js API to create profile (bypasses RLS via service role)
			// This works even if session is null (email confirmation required)
			const { createProfile } = await import("@/lib/profile");
			await createProfile({
				userId: authData.user.id,
				role: "builder",
				fullName: data.fullName,
				email: data.email,
				companyName: data.companyName,
				abn: data.abn || undefined,
				builderLicenseNumber: data.builderLicenseNumber,
				referredBy: referralCode || undefined,
				applicationStatus: "pending",
				accessToken: authData.session?.access_token ?? undefined, // Pass token if available
			});

			try {
				const notifyRes = await fetch("/api/notify-admin-application", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						email: data.email,
						name: data.fullName,
						role: "builder",
					}),
				});
				if (!notifyRes.ok) {
					const err = await notifyRes.json().catch(() => ({}));
					logger.error("Failed to send admin notification:", err);
				}
			} catch (emailError) {
				logger.error("Failed to send admin notification:", emailError);
			}

			// Sign out immediately - they need admin approval first
			await supabase.auth.signOut();

			toast({
				title: "Application Submitted!",
				description:
					"Your builder application is under review. We'll notify you once approved.",
			});

			// Set success state and redirect to success view
			setApplicationSubmitted(true);
			router.push("/signup/builder?success=1");
		}
		} catch (error: any) {
			logger.error("Signup error:", error);
			toast({
				title: "Signup failed",
				description: error.message || "An error occurred during signup.",
				variant: "destructive",
			});
		} finally {
			setIsLoading(false);
		}
	};

	// Check for success in both state and URL (for refresh support)
	const isSuccess = applicationSubmitted || searchParams.get("success") === "1";

	if (isSuccess) {
		return (
			<div className="flex min-h-screen flex-col bg-background">
				<main className="flex flex-1 items-center justify-center px-4 py-16">
					<div className="w-full max-w-md text-center">
						<div className="rounded-xl border border-border bg-card p-8 shadow-soft">
							<div className="mb-6 flex justify-center">
								<div className="rounded-full bg-primary/10 p-4">
									<CheckCircle className="h-12 w-12 text-primary" />
								</div>
							</div>
							<h1 className="mb-3 font-bold text-2xl text-foreground">
								Application Submitted!
							</h1>
							<p className="mb-6 text-muted-foreground">
								Thank you for applying to join BuildMatch as a builder. Our team
								will review your application and get back to you within 1-2
								business days.
							</p>
							<div className="mb-6 rounded-lg bg-muted/50 p-4">
								<div className="flex items-center justify-center gap-2 text-muted-foreground text-sm">
									<Clock className="h-4 w-4" />
									<span>Typical review time: 1-2 business days</span>
								</div>
							</div>
							<Link href="/">
								<Button className="w-full">Return to Home</Button>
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
					<Link
						href="/"
						className="mb-8 inline-flex items-center text-muted-foreground transition-colors hover:text-foreground"
					>
						<ArrowLeft className="mr-2 h-4 w-4" />
						Back to home
					</Link>

					<div className="rounded-xl border border-border bg-card p-8 shadow-soft">
						{/* Vetted & Referred notice */}
						<div className="mb-6 rounded-lg border border-accent/20 bg-accent/10 p-4">
							<div className="mb-2 flex items-center gap-2">
								<span className="rounded-full bg-accent px-2 py-0.5 font-semibold text-accent-foreground text-xs uppercase">
									Vetted & Referred Only
								</span>
							</div>
							<p className="text-muted-foreground text-sm">
								BuildMatch is an exclusive network for quality builders. All
								applications are vetted by industry professionals — we only
								accept builders with proven track records or referrals from top
								members on the platform.
							</p>
						</div>

						<div className="mb-6 flex items-center gap-3">
							<div className="rounded-lg bg-primary/10 p-2">
								<Building2 className="h-6 w-6 text-primary" />
							</div>
							<div>
								<h1 className="font-bold text-2xl text-foreground">
									Builder Application
								</h1>
								<p className="text-muted-foreground text-sm">
									Apply to join BuildMatch
								</p>
							</div>
						</div>

						<Form {...form}>
							<form
								onSubmit={form.handleSubmit(onSubmit)}
								className="space-y-4"
							>
								<FormField
									control={form.control}
									name="fullName"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Full Name</FormLabel>
											<FormControl>
												<Input placeholder="John Smith" {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>

								<FormField
									control={form.control}
									name="companyName"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Company Name</FormLabel>
											<FormControl>
												<Input
													placeholder="Smith Constructions Pty Ltd"
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>

								<FormField
									control={form.control}
									name="email"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Email</FormLabel>
											<FormControl>
												<Input
													type="email"
													placeholder="you@company.com"
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>

								<FormField
									control={form.control}
									name="abn"
									render={({ field }) => (
										<FormItem>
											<FormLabel>ABN *</FormLabel>
											<FormControl>
												<Input placeholder="XX XXX XXX XXX" {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>

								<FormField
									control={form.control}
									name="builderLicenseNumber"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Builder License Number *</FormLabel>
											<FormControl>
												<Input placeholder="e.g. 123456C" {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>

								<FormField
									control={form.control}
									name="password"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Password</FormLabel>
											<FormControl>
												<Input
													type="password"
													placeholder="••••••••"
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>

								<FormField
									control={form.control}
									name="confirmPassword"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Confirm Password</FormLabel>
											<FormControl>
												<Input
													type="password"
													placeholder="••••••••"
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>

								<Button type="submit" className="w-full" disabled={isLoading}>
									{isLoading
										? "Submitting application..."
										: "Submit Application"}
								</Button>
							</form>
						</Form>

						<div className="mt-6 text-center text-sm">
							<span className="text-muted-foreground">
								Already have an account?{" "}
							</span>
							<Link
								href="/login"
								className="font-medium text-primary hover:underline"
							>
								Log in
							</Link>
						</div>

						<div className="mt-4 text-center text-sm">
							<span className="text-muted-foreground">
								Are you a subcontractor?{" "}
							</span>
							<Link
								href="/signup/subcontractor"
								className="font-medium text-primary hover:underline"
							>
								Sign up as subcontractor
							</Link>
						</div>
					</div>
				</div>
			</main>
		</div>
	);
}

export default function BuilderSignup() {
	return (
		<Suspense
			fallback={
				<div className="flex min-h-screen items-center justify-center bg-background">
					<div className="animate-pulse text-muted-foreground">
						Loading signup form...
					</div>
				</div>
			}
		>
			<BuilderSignupContent />
		</Suspense>
	);
}
