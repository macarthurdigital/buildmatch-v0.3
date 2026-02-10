"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, HardHat } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { useSendEmail } from "@/hooks/useEmail";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { TRADE_TYPE_LABELS, type TradeType } from "@/lib/types";

const signupSchema = z
	.object({
		email: z.string().email("Invalid email address"),
		password: z.string().min(8, "Password must be at least 8 characters"),
		confirmPassword: z.string(),
		fullName: z.string().min(2, "Full name is required"),
		companyName: z.string().min(2, "Business name is required"),
		phone: z.string().optional(),
		abn: z
			.string()
			.min(11, "ABN must be 11 digits")
			.max(14, "Invalid ABN format"),
		trades: z.array(z.string()).min(1, "Select at least one trade"),
		yearsExperience: z.string().min(1, "Years of experience is required"),
	})
	.refine((data) => data.password === data.confirmPassword, {
		message: "Passwords don't match",
		path: ["confirmPassword"],
	});

type SignupFormData = z.infer<typeof signupSchema>;

function SubcontractorSignupContent() {
	const [isLoading, setIsLoading] = useState(false);
	const [applicationSubmitted, setApplicationSubmitted] = useState(false);
	const router = useRouter();
	const sendEmailMutation = useSendEmail();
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
			phone: "",
			abn: "",
			trades: [],
			yearsExperience: "",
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
				role: "subcontractor",
				fullName: data.fullName,
				email: data.email,
				phone: data.phone || undefined,
				companyName: data.companyName || undefined,
				abn: data.abn || undefined,
				referredBy: referralCode || undefined,
				applicationStatus: "pending",
				accessToken: authData.session?.access_token ?? undefined, // Pass token if available
				trades: data.trades as TradeType[], // Pass trades for subcontractor_profiles
				yearsExperience: Number.parseInt(data.yearsExperience), // Pass years_experience
			});

			try {
				const notifyRes = await fetch("/api/notify-admin-application", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						email: data.email,
						name: data.fullName,
						role: "subcontractor",
					}),
				});
				if (!notifyRes.ok) {
					const err = await notifyRes.json().catch(() => ({}));
					logger.error("Failed to send admin notification:", err);
				}
			} catch (emailError) {
				logger.error("Failed to send admin notification:", emailError);
			}

			// Send welcome email (only if we have a session - email confirmation might not provide one)
			if (authData.session?.access_token) {
				try {
					await sendEmailMutation.mutateAsync({
						type: "welcome",
						email: data.email,
						name: data.fullName,
					});
				} catch (emailError) {
					logger.error("Failed to send welcome email:", emailError);
					// Don't fail signup if email fails
				}
			} else {
				logger.warn(
					"Skipping welcome email - no session available (email confirmation required)",
				);
			}

			// Sign out immediately - they can't access the platform until approved
			await supabase.auth.signOut();

			// Set success state and redirect to success view
			setApplicationSubmitted(true);
			router.push("/signup/subcontractor?success=1");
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

	const tradeOptions = Object.entries(TRADE_TYPE_LABELS) as [
		TradeType,
		string,
	][];

	// Check for success in both state and URL (for refresh support)
	const isSuccess = applicationSubmitted || searchParams.get("success") === "1";

	if (isSuccess) {
		return (
			<div className="flex min-h-screen flex-col bg-background">
				<main className="flex flex-1 items-center justify-center px-4 py-16">
					<div className="w-full max-w-lg">
						<div className="rounded-xl border border-border bg-card p-8 text-center shadow-soft">
							<div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-accent/10">
								<HardHat className="h-8 w-8 text-accent" />
							</div>
							<h1 className="mb-3 font-bold text-2xl text-foreground">
								Application Submitted!
							</h1>
							<p className="mb-6 text-muted-foreground">
								Thanks for applying to join BuildMatch. Our team will review
								your application and get back to you within 2-3 business days.
							</p>
							<div className="mb-6 rounded-lg bg-muted/50 p-4 text-muted-foreground text-sm">
								<p className="mb-1 font-medium text-foreground">
									What happens next?
								</p>
								<ul className="space-y-1 text-left">
									<li>• We'll verify your credentials and experience</li>
									<li>• You'll receive an email once approved</li>
									<li>• Then you can log in and start bidding on jobs</li>
								</ul>
							</div>
							<Link href="/">
								<Button variant="outline" className="w-full">
									Return Home
								</Button>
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
				<div className="w-full max-w-lg">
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
								BuildMatch is an exclusive network for quality subcontractors.
								All applications are vetted by industry professionals — we only
								accept trades with proven track records or referrals from top
								members on the platform.
							</p>
						</div>

						<div className="mb-6 flex items-center gap-3">
							<div className="rounded-lg bg-primary/10 p-2">
								<HardHat className="h-6 w-6 text-primary" />
							</div>
							<div>
								<h1 className="font-bold text-2xl text-foreground">
									Apply to Join
								</h1>
								<p className="text-muted-foreground text-sm">
									Submit your application to BuildMatch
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
													placeholder="Smith Electrical Pty Ltd"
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
													placeholder="you@email.com"
													{...field}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>

								<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
									<FormField
										control={form.control}
										name="phone"
										render={({ field }) => (
											<FormItem>
												<FormLabel>Phone (optional)</FormLabel>
												<FormControl>
													<Input placeholder="04XX XXX XXX" {...field} />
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
								</div>

								<FormField
									control={form.control}
									name="trades"
									render={() => (
										<FormItem>
											<FormLabel>Select Your Trades</FormLabel>
											<div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
												{tradeOptions.map(([value, label]) => (
													<FormField
														key={value}
														control={form.control}
														name="trades"
														render={({ field }) => (
															<FormItem className="flex min-w-0 items-center space-x-2 space-y-0">
																<FormControl>
																	<Checkbox
																		checked={field.value?.includes(value)}
																		onCheckedChange={(checked) => {
																			const currentValue = field.value || [];
																			if (checked) {
																				field.onChange([
																					...currentValue,
																					value,
																				]);
																			} else {
																				field.onChange(
																					currentValue.filter(
																						(v) => v !== value,
																					),
																				);
																			}
																		}}
																	/>
																</FormControl>
																<FormLabel className="cursor-pointer truncate font-normal text-xs sm:text-sm">
																	{label}
																</FormLabel>
															</FormItem>
														)}
													/>
												))}
											</div>
											<FormMessage />
										</FormItem>
									)}
								/>

								<FormField
									control={form.control}
									name="yearsExperience"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Years Experience *</FormLabel>
											<FormControl>
												<Input type="number" placeholder="10" {...field} />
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
										: "Apply to Join BuildMatch"}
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
							<span className="text-muted-foreground">Are you a builder? </span>
							<Link
								href="/signup/builder"
								className="font-medium text-primary hover:underline"
							>
								Sign up as builder
							</Link>
						</div>
					</div>
				</div>
			</main>
		</div>
	);
}

export default function SubcontractorSignup() {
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
			<SubcontractorSignupContent />
		</Suspense>
	);
}
