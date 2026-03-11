"use client";

import { Building2, CheckCircle2, Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

function ClaimCompanyInviteContent() {
	const searchParams = useSearchParams();
	const router = useRouter();
	const token = searchParams.get("token");

	const [fullName, setFullName] = useState("");
	const [phone, setPhone] = useState("");
	const [password, setPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [success, setSuccess] = useState(false);
	const [createdEmail, setCreatedEmail] = useState("");

	useEffect(() => {
		if (!token) {
			toast.error("Invalid invite link", {
				description: "This invite link is missing required parameters.",
			});
		}
	}, [token]);

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();

		if (!token) {
			toast.error("Invalid invite link", {
				description: "This invite link is missing required parameters.",
			});
			return;
		}

		if (password !== confirmPassword) {
			toast.error("Passwords do not match", {
				description: "Please make sure your passwords match.",
			});
			return;
		}

		if (password.length < 8) {
			toast.error("Password too short", {
				description: "Password must be at least 8 characters.",
			});
			return;
		}

		setSubmitting(true);
		try {
			const res = await fetch("/api/auth/claim-company-invite", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					claimToken: token,
					fullName,
					password,
					phone: phone || undefined,
				}),
			});

			const data = await res.json().catch(() => ({}));
			if (!res.ok) throw new Error(data?.error || "Failed to create account");
			if (!data?.success)
				throw new Error(data?.error || "Failed to create account");

			setCreatedEmail(data.email);
			setSuccess(true);
			toast.success("Account created!", {
				description: "You can now log in with your new credentials.",
			});
		} catch (e: any) {
			toast.error("Error", {
				description: e.message || "Failed to create account",
			});
		} finally {
			setSubmitting(false);
		}
	};

	if (success) {
		return (
			<div className="flex min-h-screen flex-col bg-background">
				<main className="flex flex-1 items-center justify-center px-4 py-16">
					<Card className="w-full max-w-md">
						<CardHeader className="text-center">
							<div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
								<CheckCircle2 className="h-8 w-8 text-primary" />
							</div>
							<CardTitle>Account Created!</CardTitle>
							<CardDescription>
								Your account has been set up and you've been added to the
								company.
							</CardDescription>
						</CardHeader>
						<CardContent className="space-y-4">
							<div className="text-center text-muted-foreground text-sm">
								You can now log in with{" "}
								<span className="font-medium text-foreground">
									{createdEmail}
								</span>
							</div>
							<Button className="w-full" onClick={() => router.push("/login")}>
								Go to Login
							</Button>
						</CardContent>
					</Card>
				</main>
			</div>
		);
	}

	return (
		<div className="flex min-h-screen flex-col bg-background">
			<main className="flex flex-1 items-center justify-center px-4 py-16">
				<Card className="w-full max-w-md">
					<CardHeader className="text-center">
						<div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
							<Building2 className="h-6 w-6 text-primary" />
						</div>
						<CardTitle>Join Your Company</CardTitle>
						<CardDescription>
							You've been invited to join as a site manager. Create your account
							to get started.
						</CardDescription>
					</CardHeader>
					<CardContent>
						<form onSubmit={handleSubmit} className="space-y-4">
							<div className="space-y-2">
								<Label htmlFor="fullName">Full name *</Label>
								<Input
									id="fullName"
									value={fullName}
									onChange={(e) => setFullName(e.target.value)}
									placeholder="John Smith"
									required
								/>
							</div>

							<div className="space-y-2">
								<Label htmlFor="phone">Phone (optional)</Label>
								<Input
									id="phone"
									type="tel"
									value={phone}
									onChange={(e) => setPhone(e.target.value)}
									placeholder="0400 000 000"
								/>
							</div>

							<div className="space-y-2">
								<Label htmlFor="password">Password *</Label>
								<Input
									id="password"
									type="password"
									value={password}
									onChange={(e) => setPassword(e.target.value)}
									placeholder="At least 8 characters"
									required
									minLength={8}
								/>
							</div>

							<div className="space-y-2">
								<Label htmlFor="confirmPassword">Confirm password *</Label>
								<Input
									id="confirmPassword"
									type="password"
									value={confirmPassword}
									onChange={(e) => setConfirmPassword(e.target.value)}
									placeholder="Re-enter your password"
									required
								/>
							</div>

							<Button
								type="submit"
								className="w-full"
								disabled={submitting || !token}
							>
								{submitting ? (
									<>
										<Loader2 className="mr-2 h-4 w-4 animate-spin" />
										Creating account…
									</>
								) : (
									"Create Account & Join"
								)}
							</Button>

							<p className="text-center text-muted-foreground text-xs">
								Already have an account?{" "}
								<Button
									variant="link"
									className="h-auto p-0 text-xs"
									onClick={() => router.push("/login")}
								>
									Log in
								</Button>{" "}
								and use the invite code instead.
							</p>
						</form>
					</CardContent>
				</Card>
			</main>
		</div>
	);
}

export default function JoinCompanyPage() {
	return (
		<Suspense
			fallback={
				<div className="flex min-h-screen items-center justify-center bg-background">
					<div className="animate-pulse text-muted-foreground">Loading...</div>
				</div>
			}
		>
			<ClaimCompanyInviteContent />
		</Suspense>
	);
}
