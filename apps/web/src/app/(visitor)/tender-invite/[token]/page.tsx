"use client";

import { format } from "date-fns";
import { Building2, Calendar, Loader2, MapPin } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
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
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface TenderInvitePreview {
	id: string;
	title: string;
	deadline: string | null;
	suburb: string | null;
	state: string | null;
	ndaRequired: boolean;
	documentsVisibility: string;
	status: string;
	builderName: string | null;
	builderCompany: string | null;
}

interface TenderInviteResponse {
	valid: boolean;
	error?: string;
	tender?: TenderInvitePreview;
}

export default function TenderInvitePage() {
	const params = useParams<{ token: string }>();
	const token =
		typeof params.token === "string" ? params.token : (params.token?.[0] ?? "");
	const router = useRouter();
	const { loading, profile, session, signOut, refreshProfile } = useAuth();

	const [invite, setInvite] = useState<TenderInvitePreview | null>(null);
	const [inviteError, setInviteError] = useState<string | null>(null);
	const [inviteLoading, setInviteLoading] = useState(true);
	const [creatingAccount, setCreatingAccount] = useState(false);
	const [acceptingInvite, setAcceptingInvite] = useState(false);
	const [email, setEmail] = useState("");
	const [fullName, setFullName] = useState("");
	const [phone, setPhone] = useState("");
	const [password, setPassword] = useState("");
	const [confirmPassword, setConfirmPassword] = useState("");

	useEffect(() => {
		let cancelled = false;

		const fetchInvite = async () => {
			if (!token) {
				setInviteError("Invalid invite link");
				setInviteLoading(false);
				return;
			}

			setInviteLoading(true);
			try {
				const res = await fetch(
					`/api/tender-invite/${encodeURIComponent(token)}`,
				);
				const data = (await res
					.json()
					.catch(() => ({}))) as TenderInviteResponse;

				if (cancelled) return;

				if (!res.ok || data.valid === false || !data.tender) {
					setInviteError(data.error ?? "Invalid or expired invite link");
					setInvite(null);
					return;
				}

				setInvite(data.tender);
				setInviteError(null);
			} catch {
				if (!cancelled) {
					setInviteError("Failed to load invite");
					setInvite(null);
				}
			} finally {
				if (!cancelled) setInviteLoading(false);
			}
		};

		void fetchInvite();

		return () => {
			cancelled = true;
		};
	}, [token]);

	const handleAcceptInvite = async () => {
		if (!session?.access_token) {
			toast.error("Please log in first");
			return;
		}

		setAcceptingInvite(true);
		try {
			const res = await fetch("/api/tender-invite/accept", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${session.access_token}`,
				},
				body: JSON.stringify({ token }),
			});

			const data = await res.json().catch(() => ({}));
			if (!res.ok || !data?.success) {
				throw new Error(data?.error ?? "Failed to accept invite");
			}

			toast.success("Tender access granted");
			router.replace(`/subcontractor/tender/${data.tenderId}`);
		} catch (error) {
			toast.error("Unable to claim tender", {
				description:
					error instanceof Error ? error.message : "Failed to accept invite",
			});
		} finally {
			setAcceptingInvite(false);
		}
	};

	const handleCreateAccount = async (event: React.FormEvent) => {
		event.preventDefault();

		if (!token) {
			toast.error("Invalid invite link");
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

		setCreatingAccount(true);
		try {
			const res = await fetch("/api/tender-invite/claim", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					token,
					email,
					fullName,
					phone,
					password,
				}),
			});

			const data = await res.json().catch(() => ({}));
			if (!res.ok || !data?.success) {
				throw new Error(data?.error ?? "Failed to create account");
			}

			const { error: signInError } = await supabase.auth.signInWithPassword({
				email,
				password,
			});

			if (signInError) {
				throw signInError;
			}

			await refreshProfile();
			toast.success("Account created");
			router.replace(`/subcontractor/tender/${data.tenderId}`);
		} catch (error) {
			toast.error("Unable to continue", {
				description:
					error instanceof Error ? error.message : "Failed to create account",
			});
		} finally {
			setCreatingAccount(false);
		}
	};

	if (inviteLoading || loading) {
		return (
			<div className="flex min-h-screen items-center justify-center bg-background">
				<div className="flex items-center gap-2 text-muted-foreground">
					<Loader2 className="h-5 w-5 animate-spin" />
					Loading invite...
				</div>
			</div>
		);
	}

	if (!invite || inviteError) {
		return (
			<div className="min-h-screen bg-background px-4 py-16">
				<div className="mx-auto max-w-md">
					<Card>
						<CardHeader className="text-center">
							<CardTitle>Invalid or expired link</CardTitle>
							<CardDescription>
								{inviteError ?? "This tender invite is no longer available."}
							</CardDescription>
						</CardHeader>
						<CardContent>
							<Button className="w-full" variant="outline" asChild>
								<Link href="/login">Go to Login</Link>
							</Button>
						</CardContent>
					</Card>
				</div>
			</div>
		);
	}

	const builderLabel = invite.builderCompany || invite.builderName;
	const location = [invite.suburb, invite.state].filter(Boolean).join(", ");
	const isLoggedInSubcontractor = profile?.role === "subcontractor";
	const isLoggedInWrongRole = !!profile && profile.role !== "subcontractor";

	return (
		<div className="min-h-screen bg-background px-4 py-16">
			<div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1.1fr_0.9fr]">
				<Card>
					<CardHeader>
						<div className="mb-3 flex items-center gap-2">
							<Badge variant="secondary">Tender Invite</Badge>
							<Badge
								variant={invite.status === "open" ? "default" : "secondary"}
							>
								{invite.status}
							</Badge>
						</div>
						<CardTitle className="text-2xl">{invite.title}</CardTitle>
						<CardDescription>
							You&apos;ve been invited to view and respond to this tender in
							BuildMatch.
						</CardDescription>
					</CardHeader>
					<CardContent className="space-y-4 text-sm">
						{builderLabel && (
							<div className="flex items-start gap-3">
								<Building2 className="mt-0.5 h-4 w-4 text-muted-foreground" />
								<div>
									<p className="font-medium">Invited by</p>
									<p className="text-muted-foreground">{builderLabel}</p>
								</div>
							</div>
						)}
						{location && (
							<div className="flex items-start gap-3">
								<MapPin className="mt-0.5 h-4 w-4 text-muted-foreground" />
								<div>
									<p className="font-medium">Location</p>
									<p className="text-muted-foreground">{location}</p>
								</div>
							</div>
						)}
						{invite.deadline && (
							<div className="flex items-start gap-3">
								<Calendar className="mt-0.5 h-4 w-4 text-muted-foreground" />
								<div>
									<p className="font-medium">Deadline</p>
									<p className="text-muted-foreground">
										{format(new Date(invite.deadline), "dd MMM yyyy")}
									</p>
								</div>
							</div>
						)}
						<div className="flex flex-wrap gap-2 pt-2">
							{invite.ndaRequired && (
								<Badge variant="outline">NDA required</Badge>
							)}
							{invite.documentsVisibility === "after_interest" && (
								<Badge variant="outline">Documents unlock after response</Badge>
							)}
						</div>
					</CardContent>
				</Card>

				{isLoggedInSubcontractor ? (
					<Card>
						<CardHeader>
							<CardTitle>Continue as {profile.full_name}</CardTitle>
							<CardDescription>
								Claim this invite and go straight to the tender.
							</CardDescription>
						</CardHeader>
						<CardContent className="space-y-4">
							<Button
								className="w-full"
								onClick={handleAcceptInvite}
								disabled={acceptingInvite}
							>
								{acceptingInvite ? (
									<>
										<Loader2 className="mr-2 h-4 w-4 animate-spin" />
										Claiming invite...
									</>
								) : (
									"Accept Invite & View Tender"
								)}
							</Button>
						</CardContent>
					</Card>
				) : isLoggedInWrongRole ? (
					<Card>
						<CardHeader>
							<CardTitle>Wrong account type</CardTitle>
							<CardDescription>
								This tender invite can only be claimed by a subcontractor
								account.
							</CardDescription>
						</CardHeader>
						<CardContent className="space-y-3">
							<Button
								className="w-full"
								variant="outline"
								onClick={() => void signOut()}
							>
								Sign out
							</Button>
							<p className="text-center text-muted-foreground text-xs">
								After signing out, open this link again with a subcontractor
								account.
							</p>
						</CardContent>
					</Card>
				) : (
					<Card>
						<CardHeader>
							<CardTitle>Create your subcontractor account</CardTitle>
							<CardDescription>
								Claim this invite and go directly to the tender once your
								account is created.
							</CardDescription>
						</CardHeader>
						<CardContent>
							<form className="space-y-4" onSubmit={handleCreateAccount}>
								<div className="space-y-2">
									<Label htmlFor="email">Email</Label>
									<Input
										id="email"
										type="email"
										value={email}
										onChange={(event) => setEmail(event.target.value)}
										placeholder="you@email.com"
										required
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="fullName">Full name</Label>
									<Input
										id="fullName"
										value={fullName}
										onChange={(event) => setFullName(event.target.value)}
										placeholder="John Smith"
										required
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="phone">Phone</Label>
									<Input
										id="phone"
										type="tel"
										value={phone}
										onChange={(event) => setPhone(event.target.value)}
										placeholder="0400 000 000"
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="password">Password</Label>
									<Input
										id="password"
										type="password"
										value={password}
										onChange={(event) => setPassword(event.target.value)}
										placeholder="At least 8 characters"
										required
										minLength={8}
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="confirmPassword">Confirm password</Label>
									<Input
										id="confirmPassword"
										type="password"
										value={confirmPassword}
										onChange={(event) => setConfirmPassword(event.target.value)}
										placeholder="Re-enter your password"
										required
									/>
								</div>
								<Button
									className="w-full"
									type="submit"
									disabled={creatingAccount}
								>
									{creatingAccount ? (
										<>
											<Loader2 className="mr-2 h-4 w-4 animate-spin" />
											Creating account...
										</>
									) : (
										"Create Account & View Tender"
									)}
								</Button>
								<p className="text-center text-muted-foreground text-xs">
									Already have an account? Log in, then reopen this invite link
									to claim the tender.
								</p>
								<Button
									className="w-full"
									type="button"
									variant="outline"
									asChild
								>
									<Link href="/login">Go to Login</Link>
								</Button>
							</form>
						</CardContent>
					</Card>
				)}
			</div>
		</div>
	);
}
