"use client";
import { Building, Save, User } from "lucide-react";
import { useEffect, useState } from "react";
import PageHeader from "@/components/portal/PageHeader";
import PortalLayout from "@/components/portal/PortalLayout";
import ProfileRatingBadge from "@/components/reviews/ProfileRatingBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import PaymentMethodList from "@/components/stripe/PaymentMethodList";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useProfileRating } from "@/hooks/useProfileRating";
import { supabase } from "@/integrations/supabase/client";

export default function BuilderProfilePage() {
	const { profile, refreshProfile } = useAuth();
	const profileRating = useProfileRating(profile?.id);
	const [saving, setSaving] = useState(false);

	const [fullName, setFullName] = useState("");
	const [phone, setPhone] = useState("");
	const [companyName, setCompanyName] = useState("");
	const [abn, setAbn] = useState("");

	useEffect(() => {
		if (profile) {
			setFullName(profile.full_name);
			setPhone(profile.phone || "");
			setCompanyName(profile.company_name || "");
			setAbn(profile.abn || "");
		}
	}, [profile]);

	const handleSave = async () => {
		if (!profile) return;
		setSaving(true);

		try {
			const { error } = await supabase
				.from("profiles")
				.update({
					full_name: fullName,
					phone: phone || null,
					company_name: companyName || null,
					abn: abn || null,
				})
				.eq("id", profile.id);

			if (error) throw error;

			await refreshProfile();
			toast({ title: "Success", description: "Your profile has been updated" });
		} catch (error: unknown) {
			if (error instanceof Error) {
				toast({
					title: "Error",
					description: error.message,
					variant: "destructive",
				});
			} else {
				toast({
					title: "Error",
					description: "An unknown error occurred",
					variant: "destructive",
				});
			}
		} finally {
			setSaving(false);
		}
	};

	return (
		<PortalLayout type="builder">
			<div className="space-y-6">
				<PageHeader
					title="My Profile"
					description="Manage your account details"
					actions={
						<div className="flex items-center gap-4">
							{!profileRating.loading && profile && (
								<ProfileRatingBadge
									avgRating={profileRating.avgRating}
									totalReviews={profileRating.totalReviews}
									size="md"
									profileId={profile.id}
									profileName={profile.full_name}
								/>
							)}
							<Button onClick={handleSave} disabled={saving} className="gap-2">
								<Save className="h-4 w-4" />
								{saving ? "Saving..." : "Save Changes"}
							</Button>
						</div>
					}
				/>

				<div className="grid gap-6 lg:grid-cols-2">
					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2">
								<User className="h-5 w-5" /> Personal Information
							</CardTitle>
						</CardHeader>
						<CardContent className="space-y-4">
							<div className="space-y-2">
								<Label htmlFor="fullName">Full Name</Label>
								<Input
									id="fullName"
									value={fullName}
									onChange={(e) => setFullName(e.target.value)}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="email">Email</Label>
								<Input
									id="email"
									value={profile?.email || ""}
									disabled
									className="bg-muted"
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="phone">Phone</Label>
								<Input
									id="phone"
									value={phone}
									onChange={(e) => setPhone(e.target.value)}
									placeholder="0400 000 000"
								/>
							</div>
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2">
								<Building className="h-5 w-5" /> Company Details
							</CardTitle>
						</CardHeader>
						<CardContent className="space-y-4">
							<div className="space-y-2">
								<Label htmlFor="company">Company Name</Label>
								<Input
									id="company"
									value={companyName}
									onChange={(e) => setCompanyName(e.target.value)}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="abn">ABN</Label>
								<Input
									id="abn"
									value={abn}
									onChange={(e) => setAbn(e.target.value)}
									placeholder="XX XXX XXX XXX"
								/>
							</div>
						</CardContent>
					</Card>
				</div>

				{/* Payment Methods for Milestone Payments */}
				<PaymentMethodList />
			</div>
		</PortalLayout>
	);
}
