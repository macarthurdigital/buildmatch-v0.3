"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle, KeyRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";

const resetPasswordSchema = z
	.object({
		password: z.string().min(8, "Password must be at least 8 characters"),
		confirmPassword: z.string(),
	})
	.refine((data) => data.password === data.confirmPassword, {
		message: "Passwords don't match",
		path: ["confirmPassword"],
	});

type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;

export default function ResetPassword() {
	const [isLoading, setIsLoading] = useState(false);
	const [isSuccess, setIsSuccess] = useState(false);
	const [isValidSession, setIsValidSession] = useState(false);
	const [sessionCheckComplete, setSessionCheckComplete] = useState(false);
	const router = useRouter();
	const hasShownInvalidLinkToast = useRef(false);

	const form = useForm<ResetPasswordFormData>({
		resolver: zodResolver(resetPasswordSchema),
		defaultValues: {
			password: "",
			confirmPassword: "",
		},
	});

	useEffect(() => {
		// Check if user arrived via password reset link
		supabase.auth.onAuthStateChange((event, session) => {
			if (event === "PASSWORD_RECOVERY") {
				setIsValidSession(true);
			} else if (session) {
				setIsValidSession(true);
			}
		});

		// Also check current session
		supabase.auth.getSession().then(({ data: { session } }) => {
			setIsValidSession(!!session);
			setSessionCheckComplete(true);
		});
	}, []);

	useEffect(() => {
		if (
			sessionCheckComplete &&
			!isValidSession &&
			!hasShownInvalidLinkToast.current
		) {
			hasShownInvalidLinkToast.current = true;
			toast.error("Invalid or expired link", {
				description: "Request a new password reset link.",
			});
		}
	}, [sessionCheckComplete, isValidSession]);

	const onSubmit = async (data: ResetPasswordFormData) => {
		setIsLoading(true);

		try {
			const { error } = await supabase.auth.updateUser({
				password: data.password,
			});

			if (error) {
				throw error;
			}

			// Fire-and-forget: send password-updated confirmation email
			const {
				data: { session },
			} = await supabase.auth.getSession();
			if (session?.access_token) {
				fetch("/api/auth/password-changed", {
					method: "POST",
					headers: { Authorization: `Bearer ${session.access_token}` },
				}).catch((err) =>
					logger.error("Password-changed email request failed:", err),
				);
			}

			setIsSuccess(true);
			toast.success("Password updated", {
				description: "Your password has been reset successfully.",
			});

			// Redirect after a short delay
			setTimeout(() => {
				router.push("/login");
			}, 3000);
		} catch (error: any) {
			logger.error("Password update error:", error);
			toast.error("Error", {
				description: error.message || "Failed to update password.",
			});
		} finally {
			setIsLoading(false);
		}
	};

	if (isSuccess) {
		return (
			<div className="flex min-h-screen flex-col bg-background">
				<main className="flex flex-1 items-center justify-center px-4 py-16">
					<div className="w-full max-w-md">
						<div className="rounded-xl border border-border bg-card p-8 text-center shadow-soft">
							<div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/20">
								<CheckCircle className="h-8 w-8 text-green-600" />
							</div>
							<h1 className="mb-3 font-bold text-2xl text-foreground">
								Password Reset!
							</h1>
							<p className="mb-6 text-muted-foreground">
								Your password has been updated successfully. Redirecting you to
								login...
							</p>
							<Link href="/login">
								<Button className="w-full">Go to Login</Button>
							</Link>
						</div>
					</div>
				</main>
			</div>
		);
	}

	if (!isValidSession) {
		return (
			<div className="flex min-h-screen flex-col bg-background">
				<main className="flex flex-1 items-center justify-center px-4 py-16">
					<div className="w-full max-w-md">
						<div className="rounded-xl border border-border bg-card p-8 text-center shadow-soft">
							<div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-yellow-100 dark:bg-yellow-900/20">
								<KeyRound className="h-8 w-8 text-yellow-600" />
							</div>
							<h1 className="mb-3 font-bold text-2xl text-foreground">
								Invalid or Expired Link
							</h1>
							<p className="mb-6 text-muted-foreground">
								This password reset link is invalid or has expired. Please
								request a new one.
							</p>
							<Link href="/forgot-password">
								<Button className="w-full">Request New Link</Button>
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
					<div className="rounded-xl border border-border bg-card p-8 shadow-soft">
						<div className="mb-6 flex items-center gap-3">
							<div className="rounded-lg bg-primary/10 p-2">
								<KeyRound className="h-6 w-6 text-primary" />
							</div>
							<div>
								<h1 className="font-bold text-2xl text-foreground">
									Set New Password
								</h1>
								<p className="text-muted-foreground text-sm">
									Choose a strong password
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
									name="password"
									render={({ field }) => (
										<FormItem>
											<FormLabel>New Password</FormLabel>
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
											<FormLabel>Confirm New Password</FormLabel>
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
									{isLoading ? "Updating..." : "Update Password"}
								</Button>
							</form>
						</Form>
					</div>
				</div>
			</main>
		</div>
	);
}
