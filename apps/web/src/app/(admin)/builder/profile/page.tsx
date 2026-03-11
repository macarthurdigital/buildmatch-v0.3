"use client";
import {
	Building,
	CreditCard,
	Crown,
	Eye,
	FileText,
	ImageIcon,
	Receipt,
	Save,
	Upload,
	User,
	X,
} from "lucide-react";
import { useEffect, useState } from "react";
import BuilderPremiumContent from "@/components/profile/BuilderPremiumContent";
import CompanyDocumentsUploader from "@/components/profile/CompanyDocumentsUploader";
import ProfileRatingBadge from "@/components/reviews/ProfileRatingBadge";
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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useProfileRating } from "@/hooks/useProfileRating";
import { useSiteManager } from "@/hooks/useSiteManager";
import { supabase } from "@/integrations/supabase/client";
import { validateFile } from "@/lib/fileValidation";

export default function BuilderProfilePage() {
	const { profile, user, refreshProfile } = useAuth();
	const { isSiteManager, ownerProfileId } = useSiteManager();

	const displayProfileId =
		isSiteManager && ownerProfileId ? ownerProfileId : profile?.id;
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
	const [ownerProfile, setOwnerProfile] = useState<{
		full_name: string;
		email: string;
		phone: string | null;
		company_name: string | null;
		abn: string | null;
		bio: string | null;
	} | null>(null);

	useEffect(() => {
		if (isSiteManager && ownerProfileId) {
			fetchOwnerProfile();
		} else if (profile) {
			setFullName(profile.full_name);
			setPhone(profile.phone || "");
			setCompanyName(profile.company_name || "");
			setAbn(profile.abn || "");
			setBio(profile.bio || "");
			fetchProfileDetails();
		}
	}, [profile, isSiteManager, ownerProfileId]);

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
			setOwnerProfile(data as typeof ownerProfile);
			setFullName(data.full_name);
			setPhone(data.phone || "");
			setCompanyName(data.company_name || "");
			setAbn(data.abn || "");
			setBio(data.bio || "");
			setCompanyDocuments(
				(data as { company_documents?: string[] }).company_documents || [],
			);
			setIsGstRegistered(
				(data as { is_gst_registered?: boolean }).is_gst_registered || false,
			);
			setCompanyLogoUrl(
				(data as { company_logo_url?: string }).company_logo_url || "",
			);
		}
	};

	const fetchProfileDetails = async () => {
		if (!profile?.id) return;
		const { data } = await supabase
			.from("profiles")
			.select(
				"company_documents, is_gst_registered, payment_bsb, payment_account_number, payment_account_name, payment_instructions, company_logo_url",
			)
			.eq("id", profile.id)
			.single();

		if (data) {
			setCompanyDocuments(data.company_documents || []);
			setIsGstRegistered(data.is_gst_registered || false);
			setPaymentBsb((data as { payment_bsb?: string }).payment_bsb || "");
			setPaymentAccountNumber(
				(data as { payment_account_number?: string }).payment_account_number ||
					"",
			);
			setPaymentAccountName(
				(data as { payment_account_name?: string }).payment_account_name || "",
			);
			setPaymentInstructions(
				(data as { payment_instructions?: string }).payment_instructions || "",
			);
			setCompanyLogoUrl(
				(data as { company_logo_url?: string }).company_logo_url || "",
			);
		}
	};

	const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file || !user) return;

		const validation = validateFile(file, "images");
		if (!validation.valid) {
			toast({
				title: "Error",
				description: validation.error || "Invalid file",
				variant: "destructive",
			});
			return;
		}

		setUploadingLogo(true);
		try {
			const fileExt = file.name.split(".").pop();
			const filePath = `${user.id}/company-logo.${fileExt}`;

			const { error: uploadError } = await supabase.storage
				.from("builder-company-docs")
				.upload(filePath, file, { upsert: true });

			if (uploadError) throw uploadError;

			const { data: urlData } = supabase.storage
				.from("builder-company-docs")
				.getPublicUrl(filePath);

			setCompanyLogoUrl(urlData.publicUrl);
			toast({
				title: "Logo uploaded",
				description: "Remember to save your profile",
			});
		} catch (error) {
			toast({
				title: "Error",
				description: (error as Error).message,
				variant: "destructive",
			});
		} finally {
			setUploadingLogo(false);
		}
	};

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
				})
				.eq("id", profile.id);

			if (error) throw error;

			await refreshProfile();
			toast({ title: "Success", description: "Your profile has been updated" });
		} catch (error) {
			toast({
				title: "Error",
				description: (error as Error).message,
				variant: "destructive",
			});
		} finally {
			setSaving(false);
		}
	};

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<div className="flex items-center gap-4">
					<div>
						<h1 className="font-bold text-2xl text-foreground">
							{isSiteManager ? "Company Profile" : "My Profile"}
						</h1>
						<p className="text-muted-foreground">
							{isSiteManager ? (
								<span className="flex items-center gap-1">
									<Eye className="h-4 w-4" />
									Logged in as{" "}
									<span className="font-medium text-foreground">
										{profile?.full_name}
									</span>{" "}
									— viewing company profile
								</span>
							) : (
								"Manage your account details"
							)}
						</p>
					</div>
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
			</div>

			<Tabs defaultValue="profile" className="space-y-6">
				<TabsList>
					<TabsTrigger value="profile">
						<User className="mr-2 h-4 w-4" />
						Profile
					</TabsTrigger>
					<TabsTrigger value="subscription">
						<Crown className="mr-2 h-4 w-4" />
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
								<div className="space-y-2">
									<Label>Company Logo</Label>
									{!isSiteManager && (
										<p className="text-muted-foreground text-xs">
											This logo will appear on your client invoices
										</p>
									)}
									<div className="flex items-center gap-4">
										{companyLogoUrl ? (
											<div className="relative">
												<img
													src={companyLogoUrl}
													alt="Company logo"
													className="h-16 w-16 rounded-lg border border-border bg-background object-contain"
												/>
												{!isSiteManager && (
													<button
														type="button"
														onClick={() => setCompanyLogoUrl("")}
														className="absolute -top-2 -right-2 flex h-5 w-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground"
													>
														<X className="h-3 w-3" />
													</button>
												)}
											</div>
										) : (
											<div className="flex h-16 w-16 items-center justify-center rounded-lg border-2 border-muted-foreground/30 border-dashed">
												<ImageIcon className="h-6 w-6 text-muted-foreground/50" />
											</div>
										)}
										{!isSiteManager && (
											<label className="cursor-pointer">
												<Button
													variant="outline"
													size="sm"
													disabled={uploadingLogo}
													asChild
												>
													<span>
														<Upload className="mr-2 h-4 w-4" />
														{uploadingLogo ? "Uploading..." : "Upload Logo"}
													</span>
												</Button>
												<input
													type="file"
													className="hidden"
													accept="image/png,image/jpeg,image/webp"
													onChange={handleLogoUpload}
												/>
											</label>
										)}
									</div>
								</div>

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

								<div className="border-t pt-4">
									<div className="flex items-center justify-between">
										<div className="space-y-0.5">
											<Label
												htmlFor="gst-toggle"
												className="flex items-center gap-2"
											>
												<Receipt className="h-4 w-4" />
												GST Registered
											</Label>
											{!isSiteManager && (
												<p className="text-muted-foreground text-xs">
													Enable this to add 10% GST to your client invoices
												</p>
											)}
										</div>
										<div className="flex items-center gap-3">
											{isGstRegistered && (
												<Badge
													variant="outline"
													className="border-green-300 bg-green-100 text-green-700"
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
									<p className="text-muted-foreground text-xs">
										This information will be visible to subcontractors when they
										view your profile.
									</p>
								)}
							</div>

							{!isSiteManager && user && (
								<div className="space-y-2">
									<Label>Company Photos & Documents</Label>
									<p className="mb-2 text-muted-foreground text-xs">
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
									These details will appear on your client invoices so clients
									know where to pay
								</CardDescription>
							</CardHeader>
							<CardContent className="space-y-4">
								<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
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
									<p className="text-muted-foreground text-xs">
										Include PayID, payment terms, or any other instructions for
										your clients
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
		</div>
	);
}
