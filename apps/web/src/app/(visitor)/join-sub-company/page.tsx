"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Building2, CheckCircle2, Loader2 } from "lucide-react";

function JoinSubCompanyContent() {
	const searchParams = useSearchParams();
	const router = useRouter();
	const token = searchParams.get("token");

	const [loading, setLoading] = useState(!!token);
	const [inviteDetails, setInviteDetails] = useState<{
		valid: boolean;
		invitedEmail?: string;
		companyName?: string | null;
		role?: string;
		error?: string;
	} | null>(null);

	const [fullName, setFullName] = useState("");
	const [phone, setPhone] = useState("");
	const [password, setPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [success, setSuccess] = useState(false);
	const [createdEmail, setCreatedEmail] = useState("");
	const hasShownInvalidInviteToast = useRef(false);

	useEffect(() => {
		if (!token) {
			setInviteDetails({ valid: false, error: "Missing invite link" });
			setLoading(false);
			return;
		}
		let cancelled = false;
		(async () => {
			try {
				const res = await fetch(`/api/sub-company/claim-invite/${encodeURIComponent(token)}`);
				const data = await res.json().catch(() => ({}));
				if (cancelled) return;
				if (!res.ok) {
					setInviteDetails({
						valid: false,
						error: data?.error ?? "Invalid or expired invite link",
					});
					return;
				}
				setInviteDetails({
					valid: data.valid === true,
					invitedEmail: data.invitedEmail,
					companyName: data.companyName,
					role: data.role,
					error: data.valid === false ? data.error : undefined,
				});
			} catch {
				if (!cancelled) setInviteDetails({ valid: false, error: "Failed to load invite" });
			} finally {
				if (!cancelled) setLoading(false);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [token]);

	useEffect(() => {
		if (
			!loading &&
			inviteDetails &&
			!inviteDetails.valid &&
			inviteDetails.error &&
			!hasShownInvalidInviteToast.current
		) {
			hasShownInvalidInviteToast.current = true;
			toast.error("Invalid or expired invite link", {
				description: inviteDetails.error,
			});
		}
	}, [loading, inviteDetails]);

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
			const res = await fetch("/api/sub-company/claim-invite", {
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
			if (!res.ok) throw new Error(data?.error ?? "Failed to create account");
			setCreatedEmail(data.email ?? inviteDetails?.invitedEmail ?? "");
			setSuccess(true);
			toast.success("Account created!", {
				description: "You can now log in with your new credentials.",
			});
		} catch (e) {
			toast.error("Error", {
				description: e instanceof Error ? e.message : "Failed to create account",
			});
		} finally {
			setSubmitting(false);
		}
	};

	if (loading) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<div className="flex items-center gap-2 text-muted-foreground">
					<Loader2 className="h-5 w-5 animate-spin" />
					Loading invite…
				</div>
			</div>
		);
	}

	if (!inviteDetails?.valid && inviteDetails?.error) {
		return (
			<div className="min-h-screen flex flex-col bg-background">
				<main className="flex-1 flex items-center justify-center px-4 py-16">
					<Card className="max-w-md w-full">
						<CardHeader className="text-center">
							<CardTitle>Invalid or expired link</CardTitle>
							<CardDescription>{inviteDetails.error}</CardDescription>
						</CardHeader>
						<CardContent>
							<Button
								className="w-full"
								variant="outline"
								onClick={() => router.push("/login")}
							>
								Go to Login
							</Button>
						</CardContent>
					</Card>
				</main>
			</div>
		);
	}

	if (success) {
		return (
			<div className="min-h-screen flex flex-col bg-background">
				<main className="flex-1 flex items-center justify-center px-4 py-16">
					<Card className="max-w-md w-full">
						<CardHeader className="text-center">
							<div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
								<CheckCircle2 className="w-8 h-8 text-primary" />
							</div>
							<CardTitle>Account Created!</CardTitle>
							<CardDescription>
								Your account has been set up and you&apos;ve been added to the
								company.
							</CardDescription>
						</CardHeader>
						<CardContent className="space-y-4">
							<div className="text-center text-sm text-muted-foreground">
								You can now log in with{" "}
								<span className="font-medium text-foreground">
									{createdEmail}
								</span>
							</div>
							<Button
								className="w-full"
								onClick={() => router.push("/login")}
							>
								Go to Login
							</Button>
						</CardContent>
					</Card>
				</main>
			</div>
		);
	}

	return (
		<div className="min-h-screen flex flex-col bg-background">
			<main className="flex-1 flex items-center justify-center px-4 py-16">
				<Card className="max-w-md w-full">
					<CardHeader className="text-center">
						<div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
							<Building2 className="w-6 h-6 text-primary" />
						</div>
						<CardTitle>Join Your Team</CardTitle>
						<CardDescription>
							You&apos;ve been invited to join{" "}
							{inviteDetails?.companyName ? (
								<span className="font-medium text-foreground">
									{inviteDetails.companyName}
								</span>
							) : (
								"a company"
							)}
							. Create your account to get started.
						</CardDescription>
						{inviteDetails?.invitedEmail && (
							<p className="text-sm text-muted-foreground">
								Your email:{" "}
								<span className="font-medium text-foreground">
									{inviteDetails.invitedEmail}
								</span>
							</p>
						)}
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
										<Loader2 className="w-4 h-4 mr-2 animate-spin" />
										Creating account…
									</>
								) : (
									"Create Account & Join"
								)}
							</Button>

							<p className="text-xs text-center text-muted-foreground">
								Already have an account?{" "}
								<Button
									variant="link"
									className="p-0 h-auto text-xs"
									type="button"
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

export default function JoinSubCompanyPage() {
	return (
		<Suspense
			fallback={
				<div className="flex min-h-screen items-center justify-center bg-background">
					<div className="animate-pulse text-muted-foreground">
						Loading…
					</div>
				</div>
			}
		>
			<JoinSubCompanyContent />
		</Suspense>
	);
}
