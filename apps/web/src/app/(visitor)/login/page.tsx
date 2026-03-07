"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, LogIn } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
import { syncSessionToCookies } from "@/lib/supabase/sync-session";

const loginSchema = z.object({
	email: z.string().email("Invalid email address"),
	password: z.string().min(1, "Password is required"),
});

type LoginFormData = z.infer<typeof loginSchema>;

export default function Login() {
	const [isLoading, setIsLoading] = useState(false);
	const router = useRouter();

	const form = useForm<LoginFormData>({
		resolver: zodResolver(loginSchema),
		defaultValues: {
			email: "",
			password: "",
		},
	});

	const onSubmit = async (data: LoginFormData) => {
		setIsLoading(true);

		try {
			const { data: authData, error: authError } =
				await supabase.auth.signInWithPassword({
					email: data.email,
					password: data.password,
				});

			if (authError) {
				if (authError.message.includes("Invalid login credentials")) {
					toast.error("Invalid credentials", {
						description: "Please check your email and password.",
					});
				} else if (
					authError.message.toLowerCase().includes("email not confirmed")
				) {
					toast.error("Email not confirmed", {
						description:
							"Please check your inbox and click the confirmation link we sent you.",
					});
				} else {
					throw authError;
				}
				return;
			}

			if (authData.user) {
				const { data: profileData } = await supabase
					.from("profiles")
					.select("id, role, application_status")
					.eq("user_id", authData.user.id)
					.single();

				// Check application status for subcontractors (prefer profiles.application_status)
				if (profileData?.role === "subcontractor") {
					let status: string | null =
						profileData.application_status ?? null;
					if (status == null) {
						const { data: subProfile } = await supabase
							.from("subcontractor_profiles")
							.select("application_status")
							.eq("profile_id", profileData.id)
							.maybeSingle();
						status = subProfile?.application_status ?? null;
					}

					if (status === "pending") {
						await supabase.auth.signOut();
						toast.error("Application Pending", {
							description:
								"Your application is still under review. We'll email you once approved.",
						});
						return;
					}

					if (status === "rejected") {
						await supabase.auth.signOut();
						toast.error("Application Not Approved", {
							description:
								"Unfortunately your application was not approved. Contact support for more info.",
						});
						return;
					}
				}

				// Check application status for builders (profiles.application_status)
				if (profileData?.role === "builder") {
					const status: string | null =
						profileData.application_status ?? null;

					if (status === "pending") {
						await supabase.auth.signOut();
						toast.error("Application Pending", {
							description:
								"Your application is still under review. We'll email you once approved.",
						});
						return;
					}

					if (status === "rejected") {
						await supabase.auth.signOut();
						toast.error("Application Not Approved", {
							description:
								"Unfortunately your application was not approved. Contact support for more info.",
						});
						return;
					}
				}

				toast.success("Welcome back!", {
					description: "You have been logged in successfully.",
				});

				// Sync session to cookies BEFORE redirecting so the server page
				// can read the session on the very first request after login.
				await syncSessionToCookies(authData.session);

				if (profileData?.role === "builder") {
					router.push("/builder/dashboard");
				} else if (profileData?.role === "subcontractor") {
					router.push("/subcontractor/dashboard" as any);
				} else {
					router.push("/");
				}
			}
		} catch (error: any) {
			logger.error("Login error:", error);
			toast.error("Login failed", {
				description: error.message || "An error occurred during login.",
			});
		} finally {
			setIsLoading(false);
		}
	};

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
						<div className="mb-6 flex items-center gap-3">
							<div className="rounded-lg bg-primary/10 p-2">
								<LogIn className="h-6 w-6 text-primary" />
							</div>
							<div>
								<h1 className="font-bold text-2xl text-foreground">
									Welcome Back
								</h1>
								<p className="text-muted-foreground text-sm">
									Log in to your account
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

								<div className="flex justify-end">
									<Link
										href="/forgot-password"
										className="text-primary text-sm hover:underline"
									>
										Forgot password?
									</Link>
								</div>

								<Button type="submit" className="w-full" disabled={isLoading}>
									{isLoading ? "Logging in..." : "Log In"}
								</Button>
							</form>
						</Form>

						<div className="mt-6 text-center text-sm">
							<span className="text-muted-foreground">
								Don't have an account?{" "}
							</span>
						</div>

						<div className="mt-4 grid grid-cols-2 gap-3">
							<Link href="/signup/builder">
								<Button variant="outline" className="w-full">
									Builder Signup
								</Button>
							</Link>
							<Link href="/signup/subcontractor">
								<Button variant="outline" className="w-full">
									Subbie Signup
								</Button>
							</Link>
						</div>
					</div>
				</div>
			</main>
		</div>
	);
}
