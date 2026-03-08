"use client";

import {
	Building,
	Save,
	User,
	FileText,
	Receipt,
	CreditCard,
	Crown,
	Eye,
} from "lucide-react";
import { useEffect, useState } from "react";
import PageHeader from "@/components/portal/PageHeader";
import ProfileRatingBadge from "@/components/reviews/ProfileRatingBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import PaymentMethodList from "@/components/stripe/PaymentMethodList";
import CompanyDocumentsUploader from "@/components/profile/CompanyDocumentsUploader";
import ProfileLogoUpload from "@/components/profile/ProfileLogoUpload";
import BuilderPremiumContent from "@/components/profile/BuilderPremiumContent";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useSiteManager } from "@/hooks/useSiteManager";
import { useProfileRating } from "@/hooks/useProfileRating";
import { supabase } from "@/integrations/supabase/client";

type OwnerProfileDisplay = {
	full_name: string;
	email: string;
	phone: string | null;
	company_name: string | null;
	abn: string | null;
	bio: string | null;
};

export default function BuilderProfilePage() {
	const { profile, user, refreshProfile } = useAuth();
	const { isSiteManager, ownerProfileId } = useSiteManager();
	const displayProfileId =
		isSiteManager && ownerProfileId ? ownerProfileId : profile?.id ?? undefined;
	const profileRating = useProfileRating(displayProfileId);
	const [saving, setSaving] = useState(false);

	const [fullName, setFullName] = useState("");
	const [phone, setPhone] = useState("");
	const [companyName, setCompanyName] = useState("");
	const [abn, setAbn] = useState("");
	const [bio, setBio] = useState("");
	const [companyDocuments, setCompanyDocuments] = useState<string[]>([]);
	const [isGstRegistered, setIsGstRegistered] = useState(false);
	const [paymentBsb, setPaymentBsb] = useState("");
	const [paymentAccountNumber, setPaymentAccountNumber] = useState("");
	const [paymentAccountName, setPaymentAccountName] = useState("");
	const [paymentInstructions, setPaymentInstructions] = useState("");
	const [companyLogoUrl, setCompanyLogoUrl] = useState("");
	const [uploadingLogo, setUploadingLogo] = useState(false);
	const [ownerProfile, setOwnerProfile] = useState<OwnerProfileDisplay | null>(null);

	const fetchOwnerProfile = async () => {
		if (!ownerProfileId) return;
		const { data } = await supabase
			.from("profiles")
			.select(
				"full_name, email, phone, company_name, abn, bio, company_documents, is_gst_registered, company_logo_url",
			)
			.eq("id", ownerProfileId)
			.single();

		if (data) {
			const row = data as unknown as Record<string, unknown>;
			setOwnerProfile({
				full_name: (row.full_name as string) ?? "",
				email: (row.email as string) ?? "",
				phone: (row.phone as string) ?? null,
				company_name: (row.company_name as string) ?? null,
				abn: (row.abn as string) ?? null,
				bio: (row.bio as string) ?? null,
			});
			setFullName((row.full_name as string) ?? "");
			setPhone((row.phone as string) ?? "");
			setCompanyName((row.company_name as string) ?? "");
			setAbn((row.abn as string) ?? "");
			setBio((row.bio as string) ?? "");
			setCompanyDocuments((row.company_documents as string[]) ?? []);
			setIsGstRegistered((row.is_gst_registered as boolean) ?? false);
			setCompanyLogoUrl((row.company_logo_url as string) ?? "");
		}
	};

	const fetchProfileDetails = async () => {
		if (!profile?.id) return;
		const { data } = await supabase
			.from("profiles")
			.select(
				"bio, company_documents, is_gst_registered, payment_bsb, payment_account_number, payment_account_name, payment_instructions, company_logo_url",
			)
			.eq("id", profile.id)
			.single();

		if (data) {
			const row = data as unknown as Record<string, unknown>;
			setBio((row.bio as string) ?? "");
			setCompanyDocuments((row.company_documents as string[]) ?? []);
			setIsGstRegistered((row.is_gst_registered as boolean) ?? false);
			setPaymentBsb((row.payment_bsb as string) ?? "");
			setPaymentAccountNumber((row.payment_account_number as string) ?? "");
			setPaymentAccountName((row.payment_account_name as string) ?? "");
			setPaymentInstructions((row.payment_instructions as string) ?? "");
			setCompanyLogoUrl((row.company_logo_url as string) ?? "");
		}
	};

	useEffect(() => {
		if (isSiteManager && ownerProfileId) {
			fetchOwnerProfile();
		} else if (profile) {
			setFullName(profile.full_name ?? "");
			setPhone(profile.phone ?? "");
			setCompanyName(profile.company_name ?? "");
			setAbn(profile.abn ?? "");
			fetchProfileDetails();
		}
	}, [profile, isSiteManager, ownerProfileId]);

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
					bio: bio || null,
					company_documents: companyDocuments,
					is_gst_registered: isGstRegistered,
					payment_bsb: paymentBsb || null,
					payment_account_number: paymentAccountNumber || null,
					payment_account_name: paymentAccountName || null,
					payment_instructions: paymentInstructions || null,
					company_logo_url: companyLogoUrl || null,
				} as Record<string, unknown>)
				.eq("id", profile.id);

			if (error) throw error;

			await refreshProfile();
			toast({ title: "Success", description: "Your profile has been updated" });
		} catch (err: unknown) {
			toast({
				title: "Error",
				description: err instanceof Error ? err.message : "An unknown error occurred",
				variant: "destructive",
			});
		} finally {
			setSaving(false);
		}
	};

	return (
		<div className="space-y-6">
			<PageHeader
				title={isSiteManager ? "Company Profile" : "My Profile"}
				description={
					isSiteManager ? (
						<span className="flex items-center gap-1">
							<Eye className="h-4 w-4" />
							Logged in as{" "}
							<span className="font-medium text-foreground">
								{profile?.full_name ?? "you"}
							</span>{" "}
							— viewing company profile
						</span>
					) : (
						"Manage your account details"
					)
				}
				actions={
					<div className="flex items-center gap-4">
						{!profileRating.loading && displayProfileId && (
							<ProfileRatingBadge
								avgRating={profileRating.avgRating}
								totalReviews={profileRating.totalReviews}
								size="md"
								profileId={displayProfileId}
								profileName={fullName}
							/>
						)}
					</div>
				}
			/>

			<Tabs defaultValue="profile" className="space-y-6">
				<TabsList>
					<TabsTrigger value="profile">
						<User className="h-4 w-4 mr-2" />
						Profile
					</TabsTrigger>
					<TabsTrigger value="subscription">
						<Crown className="h-4 w-4 mr-2" />
						Subscription
					</TabsTrigger>
				</TabsList>

				<TabsContent value="profile" className="space-y-6">
					{!isSiteManager && (
						<div className="flex justify-end">
							<Button onClick={handleSave} disabled={saving} className="gap-2">
								<Save className="h-4 w-4" />
								{saving ? "Saving..." : "Save Changes"}
							</Button>
						</div>
					)}

					<div className="grid lg:grid-cols-2 gap-6">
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
										disabled={isSiteManager}
										className={isSiteManager ? "bg-muted" : ""}
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="email">Email</Label>
									<Input
										id="email"
										value={
											isSiteManager
												? (ownerProfile?.email ?? "")
												: (profile?.email ?? "")
										}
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
										disabled={isSiteManager}
										className={isSiteManager ? "bg-muted" : ""}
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
								<ProfileLogoUpload
									value={companyLogoUrl}
									onChange={setCompanyLogoUrl}
									uploading={uploadingLogo}
									onUploadingChange={setUploadingLogo}
									userId={user?.id ?? ""}
									profileId={profile?.id}
									onPersistSuccess={refreshProfile}
									label="Company Logo"
									description={
										!isSiteManager
											? "This logo will appear on your client invoices and as your avatar"
											: undefined
									}
									disabled={isSiteManager}
								/>
								<div className="space-y-2">
									<Label htmlFor="company">Company Name</Label>
									<Input
										id="company"
										value={companyName}
										onChange={(e) => setCompanyName(e.target.value)}
										disabled={isSiteManager}
										className={isSiteManager ? "bg-muted" : ""}
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="abn">ABN</Label>
									<Input
										id="abn"
										value={abn}
										onChange={(e) => setAbn(e.target.value)}
										placeholder="XX XXX XXX XXX"
										disabled={isSiteManager}
										className={isSiteManager ? "bg-muted" : ""}
									/>
								</div>

								<div className="pt-4 border-t">
									<div className="flex items-center justify-between">
										<div className="space-y-0.5">
											<Label htmlFor="gst-toggle" className="flex items-center gap-2">
												<Receipt className="h-4 w-4" />
												GST Registered
											</Label>
											{!isSiteManager && (
												<p className="text-xs text-muted-foreground">
													Enable this to add 10% GST to your client invoices
												</p>
											)}
										</div>
										<div className="flex items-center gap-3">
											{isGstRegistered && (
												<Badge
													variant="outline"
													className="bg-green-100 text-green-700 border-green-300 dark:bg-green-900/30 dark:text-green-400 dark:border-green-700"
												>
													Registered
												</Badge>
											)}
											<Switch
												id="gst-toggle"
												checked={isGstRegistered}
												onCheckedChange={setIsGstRegistered}
												disabled={isSiteManager}
											/>
										</div>
									</div>
								</div>
							</CardContent>
						</Card>
					</div>

					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2">
								<FileText className="h-5 w-5" /> Company Background
							</CardTitle>
						</CardHeader>
						<CardContent className="space-y-4">
							<div className="space-y-2">
								<Label htmlFor="bio">About Your Company</Label>
								<Textarea
									id="bio"
									value={bio}
									onChange={(e) => setBio(e.target.value)}
									placeholder="Tell subcontractors about your company, your experience, the types of projects you work on, and what makes you a great builder to work with..."
									rows={5}
									className="resize-none"
									disabled={isSiteManager}
								/>
								{!isSiteManager && (
									<p className="text-xs text-muted-foreground">
										This information will be visible to subcontractors when they view your profile.
									</p>
								)}
							</div>

							{!isSiteManager && user && (
								<div className="space-y-2">
									<Label>Company Photos & Documents</Label>
									<p className="text-xs text-muted-foreground mb-2">
										Upload photos of past projects, certifications, licenses, or
										any other documents that showcase your company.
									</p>
									<CompanyDocumentsUploader
										userId={user.id}
										documents={companyDocuments}
										onDocumentsChange={setCompanyDocuments}
										maxDocuments={10}
									/>
								</div>
							)}
						</CardContent>
					</Card>

					{!isSiteManager && (
						<Card>
							<CardHeader>
								<CardTitle className="flex items-center gap-2">
									<CreditCard className="h-5 w-5" /> Payment Details
								</CardTitle>
								<CardDescription>
									These details will appear on your client invoices so clients know where to pay
								</CardDescription>
							</CardHeader>
							<CardContent className="space-y-4">
								<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
									<div className="space-y-2">
										<Label htmlFor="paymentAccountName">Account Name</Label>
										<Input
											id="paymentAccountName"
											value={paymentAccountName}
											onChange={(e) => setPaymentAccountName(e.target.value)}
											placeholder="e.g., Smith Building Pty Ltd"
										/>
									</div>
									<div className="space-y-2">
										<Label htmlFor="paymentBsb">BSB</Label>
										<Input
											id="paymentBsb"
											value={paymentBsb}
											onChange={(e) => setPaymentBsb(e.target.value)}
											placeholder="XXX-XXX"
										/>
									</div>
									<div className="space-y-2">
										<Label htmlFor="paymentAccountNumber">Account Number</Label>
										<Input
											id="paymentAccountNumber"
											value={paymentAccountNumber}
											onChange={(e) => setPaymentAccountNumber(e.target.value)}
											placeholder="XXXXXXXX"
										/>
									</div>
								</div>
								<div className="space-y-2">
									<Label htmlFor="paymentInstructions">
										Additional Payment Instructions
									</Label>
									<Textarea
										id="paymentInstructions"
										value={paymentInstructions}
										onChange={(e) => setPaymentInstructions(e.target.value)}
										placeholder="e.g., PayID: accounts@smithbuilding.com.au, payment terms, etc."
										rows={2}
										className="resize-none"
									/>
									<p className="text-xs text-muted-foreground">
										Include PayID, payment terms, or any other instructions for your clients
									</p>
								</div>
							</CardContent>
						</Card>
					)}
				</TabsContent>

				<TabsContent value="subscription">
					<BuilderPremiumContent />
				</TabsContent>
			</Tabs>

			{/* Payment Methods for Milestone Payments */}
			<PaymentMethodList />
		</div>
	);
}
