"use client";
import {
	Briefcase,
	Building2,
	MapPin,
	Save,
	Shield,
	User,
	Upload,
	Loader2,
	X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import PageHeader from "@/components/portal/PageHeader";
import PortfolioUploader from "@/components/profile/PortfolioUploader";
import ProfileLogoUpload from "@/components/profile/ProfileLogoUpload";
import ProfileRatingBadge from "@/components/reviews/ProfileRatingBadge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { GSTRegistrationBadge } from "@/components/ui/gst-breakdown";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import SubcontractorStripeOnboarding from "@/components/stripe/SubcontractorStripeOnboarding";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useProfileRating } from "@/hooks/useProfileRating";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { logger } from "@/lib/logger";
import { validateFile } from "@/lib/fileValidation";
import {
	AUSTRALIAN_STATES,
	type SubcontractorProfile,
	TRADE_TYPE_LABELS,
	type TradeType,
} from "@/lib/types";

export default function SubcontractorProfilePage() {
	const { profile, user, refreshProfile } = useAuth();
	const profileRating = useProfileRating(profile?.id);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [subProfile, setSubProfile] = useState<SubcontractorProfile | null>(
		null,
	);

	const [fullName, setFullName] = useState("");
	const [phone, setPhone] = useState("");
	const [companyName, setCompanyName] = useState("");
	const [abn, setAbn] = useState("");
	const [bio, setBio] = useState("");
	const [trades, setTrades] = useState<TradeType[]>([]);
	const [serviceAreas, setServiceAreas] = useState<string[]>([]);
	const [yearsExperience, setYearsExperience] = useState("");
	const [hourlyRate, setHourlyRate] = useState("");
	const [licenseNumber, setLicenseNumber] = useState("");
	const [businessAddress, setBusinessAddress] = useState("");
	const [website, setWebsite] = useState("");
	const [insuranceProvider, setInsuranceProvider] = useState("");
	const [insurancePolicyNumber, setInsurancePolicyNumber] = useState("");
	const [insuranceExpiry, setInsuranceExpiry] = useState("");
	const [insuranceDocumentUrl, setInsuranceDocumentUrl] = useState("");
	const [insuranceUploading, setInsuranceUploading] = useState(false);
	const insuranceFileInputRef = useRef<HTMLInputElement>(null);
	const [isGstRegistered, setIsGstRegistered] = useState(false);
	const [portfolioImages, setPortfolioImages] = useState<string[]>([]);
	const [companyLogoUrl, setCompanyLogoUrl] = useState("");
	const [uploadingLogo, setUploadingLogo] = useState(false);

	useEffect(() => {
		if (profile) {
			setFullName(profile.full_name);
			setPhone(profile.phone || "");
			setCompanyName(profile.company_name || "");
			setAbn(profile.abn || "");
			fetchSubcontractorProfile();
		}
	}, [profile]);

	const fetchSubcontractorProfile = async () => {
		if (!profile) return;
		try {
			const { data } = await supabase
				.from("subcontractor_profiles")
				.select("*")
				.eq("profile_id", profile.id)
				.maybeSingle();

			if (data) {
				setSubProfile(data as SubcontractorProfile);
				setBio(data.bio || "");
				setTrades(data.trades as TradeType[]);
				setServiceAreas(data.service_areas || []);
				setYearsExperience(data.years_experience?.toString() || "");
				setHourlyRate(data.hourly_rate?.toString() || "");
				setLicenseNumber(data.license_number || "");
				setBusinessAddress(data.business_address || "");
				setWebsite(data.website || "");
				setInsuranceProvider(data.insurance_provider || "");
				setInsuranceExpiry(data.insurance_expiry || "");
				setInsurancePolicyNumber(
					(data as SubcontractorProfile).insurance_policy_number || "",
				);
				setInsuranceDocumentUrl(
					(data as SubcontractorProfile).insurance_public_liability_url || "",
				);
				setIsGstRegistered((data as any).is_gst_registered || false);
				setPortfolioImages(data.portfolio_images || []);
			}
			// Load company logo from main profile (column may be missing in generated types)
			const { data: profileRow } = await supabase
				.from("profiles")
				.select("company_logo_url")
				.eq("id", profile.id)
				.single();
			const logoUrl = (profileRow as { company_logo_url?: string | null } | null)
				?.company_logo_url;
			if (logoUrl) {
				setCompanyLogoUrl(logoUrl);
			}
		} catch (error) {
			logger.error("Error fetching profile:", error);
		} finally {
			setLoading(false);
		}
	};

	const handleTradeToggle = (trade: TradeType) => {
		setTrades((prev) =>
			prev.includes(trade) ? prev.filter((t) => t !== trade) : [...prev, trade],
		);
	};

	const handleAreaToggle = (area: string) => {
		setServiceAreas((prev) =>
			prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area],
		);
	};

	const handleInsuranceDocumentUpload = async (
		event: React.ChangeEvent<HTMLInputElement>,
	) => {
		const file = event.target.files?.[0];
		if (!file || !user) return;
		const validation = validateFile(file, "documents");
		if (!validation.valid) {
			toast({
				title: "Invalid file",
				description: validation.error,
				variant: "destructive",
			});
			event.target.value = "";
			return;
		}
		setInsuranceUploading(true);
		try {
			const ext = file.name.split(".").pop();
			const fileName = `${user.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${ext}`;
			const { error: uploadError } = await supabase.storage
				.from("insurance-documents")
				.upload(fileName, file);
			if (uploadError) throw uploadError;
			const { data: urlData } = supabase.storage
				.from("insurance-documents")
				.getPublicUrl(fileName);
			if (urlData?.publicUrl) {
				setInsuranceDocumentUrl(urlData.publicUrl);
				toast({ title: "Success", description: "Insurance document uploaded" });
			}
		} catch (error: any) {
			toast({
				title: "Upload failed",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setInsuranceUploading(false);
			event.target.value = "";
		}
	};

	const handleRemoveInsuranceDocument = async () => {
		if (!insuranceDocumentUrl) return;
		try {
			const match = insuranceDocumentUrl.split("/insurance-documents/");
			if (match.length > 1) {
				const path = decodeURIComponent(match[1]);
				await supabase.storage.from("insurance-documents").remove([path]);
			}
		} catch {
			// ignore storage delete errors
		}
		setInsuranceDocumentUrl("");
		toast({ title: "Document removed" });
	};

	const handleSave = async () => {
		if (!profile) return;
		setSaving(true);

		try {
			// Update main profile
			const { error: profileError } = await supabase
				.from("profiles")
				.update({
					full_name: fullName,
					phone: phone || null,
					company_name: companyName || null,
					abn: abn || null,
					company_logo_url: companyLogoUrl || null,
				})
				.eq("id", profile.id);

			if (profileError) throw profileError;

			// Update subcontractor profile (trades cast to DB enum; app TradeType may extend it)
			const subData = {
				profile_id: profile.id,
				bio: bio || null,
				trades,
				service_areas: serviceAreas,
				years_experience: yearsExperience
					? Number.parseInt(yearsExperience)
					: null,
				hourly_rate: hourlyRate ? Number.parseFloat(hourlyRate) : null,
				license_number: licenseNumber || null,
				business_address: businessAddress || null,
				website: website || null,
				insurance_provider: insuranceProvider || null,
				insurance_policy_number: insurancePolicyNumber || null,
				insurance_expiry: insuranceExpiry || null,
				insurance_public_liability_url: insuranceDocumentUrl || null,
				is_gst_registered: isGstRegistered,
				portfolio_images: portfolioImages,
			} as Database["public"]["Tables"]["subcontractor_profiles"]["Update"];

			if (subProfile) {
				const { error } = await supabase
					.from("subcontractor_profiles")
					.update(subData)
					.eq("id", subProfile.id);
				if (error) throw error;
			} else {
				const { error } = await supabase
					.from("subcontractor_profiles")
					.insert(subData as Database["public"]["Tables"]["subcontractor_profiles"]["Insert"]);
				if (error) throw error;
			}

			await refreshProfile();
			toast({ title: "Success", description: "Your profile has been updated" });
		} catch (error: any) {
			toast({
				title: "Error",
				description: error.message,
				variant: "destructive",
			});
		} finally {
			setSaving(false);
		}
	};

	if (loading) {
		return (
			<div className="space-y-6">
				<div className="h-8 w-48 animate-pulse rounded bg-muted" />
				<Card>
					<CardContent className="pt-6">
						<div className="h-96 animate-pulse rounded-lg bg-muted" />
					</CardContent>
				</Card>
			</div>
		);
	}

	return (
		<div className="space-y-8">
				<PageHeader
					title="My Profile"
					description="Manage your professional profile and get found by builders"
					actions={
						<div className="flex flex-wrap items-center gap-3">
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

				{/* 1. About you + Business (side by side on large screens) */}
				<section className="grid gap-6 lg:grid-cols-2">
					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2">
								<User className="h-5 w-5" /> About you
							</CardTitle>
							<CardDescription>
								Contact details builders will use to reach you
							</CardDescription>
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
								label="Profile picture / company logo"
								description="Used as your avatar and on invoices"
							/>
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
								<Building2 className="h-5 w-5" /> Business details
							</CardTitle>
							<CardDescription>
								Company and tax details for quotes and invoicing
							</CardDescription>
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
								<Label htmlFor="abn">ABN *</Label>
								<Input
									id="abn"
									value={abn}
									onChange={(e) => setAbn(e.target.value)}
									placeholder="XX XXX XXX XXX"
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="businessAddress">
									Registered Business Address *
								</Label>
								<Input
									id="businessAddress"
									value={businessAddress}
									onChange={(e) => setBusinessAddress(e.target.value)}
									placeholder="123 Main St, Sydney NSW 2000"
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="website">Website (optional)</Label>
								<Input
									id="website"
									value={website}
									onChange={(e) => setWebsite(e.target.value)}
									placeholder="https://www.yourcompany.com.au"
								/>
							</div>
							<div className="border-t pt-4">
								<div className="flex items-center justify-between">
									<div className="space-y-1">
										<Label htmlFor="gst-registered">GST registered</Label>
										<p className="text-muted-foreground text-sm">
											Show GST on quotes when applicable
										</p>
									</div>
									<Switch
										id="gst-registered"
										checked={isGstRegistered}
										onCheckedChange={setIsGstRegistered}
									/>
								</div>
								<div className="mt-3">
									<GSTRegistrationBadge isRegistered={isGstRegistered} />
								</div>
								{isGstRegistered && (
									<p className="mt-3 rounded-lg bg-primary/10 p-3 text-muted-foreground text-sm">
										Your quotes will show ex-GST, GST, and total inc-GST.
									</p>
								)}
							</div>
						</CardContent>
					</Card>
				</section>

				{/* 2. Professional details — full width for bio and credentials */}
				<section>
					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2">
								<Briefcase className="h-5 w-5" /> Professional details
							</CardTitle>
							<CardDescription>
								Experience, rates and credentials builders see when reviewing your profile
							</CardDescription>
						</CardHeader>
						<CardContent className="space-y-4">
							<div className="space-y-2">
								<Label htmlFor="bio">Bio</Label>
								<Textarea
									id="bio"
									value={bio}
									onChange={(e) => setBio(e.target.value)}
									placeholder="Tell builders about yourself and your experience..."
									rows={4}
								/>
							</div>
							<div className="grid gap-4 sm:grid-cols-3">
								<div className="space-y-2">
									<Label htmlFor="experience">Years of experience</Label>
									<Input
										id="experience"
										type="number"
										value={yearsExperience}
										onChange={(e) => setYearsExperience(e.target.value)}
										min="0"
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="rate">Hourly rate ($)</Label>
									<Input
										id="rate"
										type="number"
										value={hourlyRate}
										onChange={(e) => setHourlyRate(e.target.value)}
										min="0"
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="license">License number</Label>
									<Input
										id="license"
										value={licenseNumber}
										onChange={(e) => setLicenseNumber(e.target.value)}
									/>
								</div>
							</div>
						</CardContent>
					</Card>
				</section>

				{/* 3. Trades and service areas — side by side */}
				<section className="grid gap-6 lg:grid-cols-2">
					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2">
								<Briefcase className="h-5 w-5" /> Trades
							</CardTitle>
							<CardDescription>
								Select all trades you can perform
							</CardDescription>
						</CardHeader>
						<CardContent>
							<div className="grid grid-cols-2 gap-2">
								{Object.entries(TRADE_TYPE_LABELS).map(([value, label]) => (
									<div key={value} className="flex items-center space-x-2">
										<Checkbox
											id={value}
											checked={trades.includes(value as TradeType)}
											onCheckedChange={() =>
												handleTradeToggle(value as TradeType)
											}
										/>
										<Label htmlFor={value} className="cursor-pointer text-sm">
											{label}
										</Label>
									</div>
								))}
							</div>
						</CardContent>
					</Card>

					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2">
								<MapPin className="h-5 w-5" /> Service areas
							</CardTitle>
							<CardDescription>
								States where you can work
							</CardDescription>
						</CardHeader>
						<CardContent>
							<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
								{AUSTRALIAN_STATES.map((state) => (
									<div key={state} className="flex items-center space-x-2">
										<Checkbox
											id={state}
											checked={serviceAreas.includes(state)}
											onCheckedChange={() => handleAreaToggle(state)}
										/>
										<Label htmlFor={state} className="cursor-pointer text-sm">
											{state}
										</Label>
									</div>
								))}
							</div>
						</CardContent>
					</Card>
				</section>

				{/* 4. Insurance — full width */}
				<section>
					<Card>
						<CardHeader>
							<CardTitle className="flex items-center gap-2">
								<Shield className="h-5 w-5" /> Insurance
							</CardTitle>
							<CardDescription>
								Insurance details shown to builders for compliance
							</CardDescription>
						</CardHeader>
						<CardContent>
							<div className="grid gap-4 sm:grid-cols-2">
								<div className="space-y-2">
									<Label htmlFor="insurer">Insurance provider</Label>
									<Input
										id="insurer"
										value={insuranceProvider}
										onChange={(e) => setInsuranceProvider(e.target.value)}
										placeholder="e.g. AAMI, QBE, CGU"
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="insurancePolicyNumber">Policy number</Label>
									<Input
										id="insurancePolicyNumber"
										value={insurancePolicyNumber}
										onChange={(e) => setInsurancePolicyNumber(e.target.value)}
										placeholder="e.g. PL-123456"
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="insuranceExpiry">Expiry date</Label>
									<Input
										id="insuranceExpiry"
										type="date"
										value={insuranceExpiry}
										onChange={(e) => setInsuranceExpiry(e.target.value)}
									/>
								</div>
							</div>
							<div className="mt-4 space-y-2">
								<Label>Insurance document</Label>
								<input
									ref={insuranceFileInputRef}
									type="file"
									accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx"
									className="hidden"
									onChange={handleInsuranceDocumentUpload}
								/>
								<div className="flex flex-wrap items-center gap-2">
									<Button
										type="button"
										variant="outline"
										size="sm"
										onClick={() => insuranceFileInputRef.current?.click()}
										disabled={insuranceUploading || !user}
										className="gap-2"
									>
										{insuranceUploading ? (
											<Loader2 className="h-4 w-4 animate-spin" />
										) : (
											<Upload className="h-4 w-4" />
										)}
										{insuranceUploading ? "Uploading..." : "Upload document"}
									</Button>
									{insuranceDocumentUrl && (
										<>
											<a
												href={insuranceDocumentUrl}
												target="_blank"
												rel="noopener noreferrer"
												className="text-sm text-primary underline"
											>
												View current document
											</a>
											<Button
												type="button"
												variant="ghost"
												size="sm"
												onClick={handleRemoveInsuranceDocument}
												className="gap-1 text-muted-foreground hover:text-destructive"
											>
												<X className="h-4 w-4" />
												Remove
											</Button>
										</>
									)}
								</div>
								<p className="text-muted-foreground text-xs">
									PDF, JPG, PNG, WebP, GIF or Word. Max 25MB.
								</p>
							</div>
						</CardContent>
					</Card>
				</section>

				{/* 5. Portfolio – userId required for storage RLS (auth.uid() = path segment) */}
				{profile && user && (
					<section>
						<PortfolioUploader
							profileId={profile.id}
							userId={user.id}
							images={portfolioImages}
							onImagesChange={setPortfolioImages}
							maxImages={9}
						/>
					</section>
				)}

				{/* 6. Payments */}
				<section>
					<SubcontractorStripeOnboarding />
				</section>
			</div>
	);
}
