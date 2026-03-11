"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle, KeyRound } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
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
import { logger } from "@/lib/logger";

const forgotPasswordSchema = z.object({
	email: z.string().email("Invalid email address"),
});

type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;

function ForgotPasswordContent() {
	const [isLoading, setIsLoading] = useState(false);
	const [emailSent, setEmailSent] = useState(false);
	const searchParams = useSearchParams();
	const isExpired = searchParams.get("expired") === "1";

	const form = useForm<ForgotPasswordFormData>({
		resolver: zodResolver(forgotPasswordSchema),
		defaultValues: {
			email: "",
		},
	});

	useEffect(() => {
		if (isExpired) {
			toast.error("Link expired", {
				description: "Request a new password reset link below.",
			});
		}
	}, [isExpired]);

	const onSubmit = async (data: ForgotPasswordFormData) => {
		setIsLoading(true);

		try {
			const res = await fetch("/api/auth/forgot-password", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ email: data.email }),
			});

			const json = await res.json().catch(() => ({}));

			if (!res.ok) {
				throw new Error(json?.error ?? "Failed to send reset email.");
			}

			setEmailSent(true);
			toast.success("Check your email", {
				description: "We sent you a password reset link.",
			});
		} catch (error: any) {
			logger.error("Password reset error:", error);
			toast.error("Error", {
				description: error.message || "Failed to send reset email.",
			});
		} finally {
			setIsLoading(false);
		}
	};

	if (emailSent) {
		return (
			<div className="flex min-h-screen flex-col bg-background">
				<main className="flex flex-1 items-center justify-center px-4 py-16">
					<div className="w-full max-w-md">
						<div className="rounded-xl border border-border bg-card p-8 text-center shadow-soft">
							<div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/20">
								<CheckCircle className="h-8 w-8 text-green-600" />
							</div>
							<h1 className="mb-3 font-bold text-2xl text-foreground">
								Check Your Email
							</h1>
							<p className="mb-6 text-muted-foreground">
								We've sent a password reset link to your email address. Click
								the link to create a new password.
							</p>
							<p className="mb-6 text-muted-foreground text-sm">
								Didn't receive the email? Check your spam folder or try again.
							</p>
							<div className="space-y-3">
								<Button
									variant="outline"
									className="w-full"
									onClick={() => setEmailSent(false)}
								>
									Try Another Email
								</Button>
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

	return (
		<div className="flex min-h-screen flex-col bg-background">
			<main className="flex flex-1 items-center justify-center px-4 py-16">
				<div className="w-full max-w-md">
					<Link
						href="/login"
						className="mb-8 inline-flex items-center text-muted-foreground transition-colors hover:text-foreground"
					>
						<ArrowLeft className="mr-2 h-4 w-4" />
						Back to login
					</Link>

					<div className="rounded-xl border border-border bg-card p-8 shadow-soft">
						{isExpired && (
							<div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
								<p className="font-medium text-sm">
									That link has expired. Request a new one below.
								</p>
							</div>
						)}
						<div className="mb-6 flex items-center gap-3">
							<div className="rounded-lg bg-primary/10 p-2">
								<KeyRound className="h-6 w-6 text-primary" />
							</div>
							<div>
								<h1 className="font-bold text-2xl text-foreground">
									Forgot Password
								</h1>
								<p className="text-muted-foreground text-sm">
									We'll send you a reset link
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
									name="email"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Email Address</FormLabel>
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

								<Button type="submit" className="w-full" disabled={isLoading}>
									{isLoading ? "Sending..." : "Send Reset Link"}
								</Button>
							</form>
						</Form>

						<div className="mt-6 text-center text-sm">
							<span className="text-muted-foreground">
								Remember your password?{" "}
							</span>
							<Link
								href="/login"
								className="font-medium text-primary hover:underline"
							>
								Log in
							</Link>
						</div>
					</div>
				</div>
			</main>
		</div>
	);
}

export default function ForgotPassword() {
	return (
		<Suspense fallback={null}>
			<ForgotPasswordContent />
		</Suspense>
	);
}
