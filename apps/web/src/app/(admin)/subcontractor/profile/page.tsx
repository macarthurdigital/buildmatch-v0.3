"use client";
import {
	ArrowRight,
	BadgeCheck,
	BarChart3,
	Bell,
	Briefcase,
	Check,
	ChevronsUpDown,
	Crown,
	Headphones,
	Receipt,
	Save,
	Shield,
	TrendingUp,
	Upload,
	User,
	X,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { GSTRegistrationBadge } from "@/components/gst-breakdown";
import PortfolioProjectsManager from "@/components/profile/PortfolioProjectsManager";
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
import { Checkbox } from "@/components/ui/checkbox";
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useProfileRating } from "@/hooks/useProfileRating";
import { useSubCompanyAccess } from "@/hooks/useSubCompanyAccess";
import { supabase } from "@/integrations/supabase/client";
import { validateFile } from "@/lib/fileValidation";
import { logger } from "@/lib/logger";
import {
	AUSTRALIAN_STATES,
	type SubcontractorProfile,
	TRADE_TYPE_LABELS,
	type TradeType,
} from "@/lib/types";
import { cn } from "@/lib/utils";

export default function SubcontractorProfilePage() {
	const { profile, refreshProfile } = useAuth();
	const { isForeman, permissions: foremanPerms } = useSubCompanyAccess();
	const profileRating = useProfileRating(profile?.id);
	const { toast } = useToast();
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [subProfile, setSubProfile] = useState<SubcontractorProfile | null>(
		null,
	);

	const [tradeSearchOpen, setTradeSearchOpen] = useState(false);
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
	const [insuranceExpiry, setInsuranceExpiry] = useState("");
	const [insurancePL, setInsurancePL] = useState(false);
	const [insuranceWC, setInsuranceWC] = useState(false);
	const [wcPolicyNumber, setWcPolicyNumber] = useState("");
	const [wcExpiry, setWcExpiry] = useState("");
	const [wcUrl, setWcUrl] = useState("");
	const [wcUploading, setWcUploading] = useState(false);
	const [isGstRegistered, setIsGstRegistered] = useState(false);
	const [portfolioImages, setPortfolioImages] = useState<string[]>([]);
	const [piInsuranceHeld, setPiInsuranceHeld] = useState(false);
	const [piInsuranceProvider, setPiInsuranceProvider] = useState("");
	const [piInsurancePolicyNumber, setPiInsurancePolicyNumber] = useState("");
	const [piInsuranceExpiry, setPiInsuranceExpiry] = useState("");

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
				setTrades((data.trades as TradeType[]) || []);
				setServiceAreas(data.service_areas || []);
				setYearsExperience(data.years_experience?.toString() || "");
				setHourlyRate(data.hourly_rate?.toString() || "");
				setLicenseNumber(data.license_number || "");
				setBusinessAddress(data.business_address || "");
				setWebsite(data.website || "");
				setInsuranceProvider(data.insurance_provider || "");
				setInsuranceExpiry(data.insurance_expiry || "");
				setInsurancePL(
					(data as Record<string, unknown>).insurance_public_liability === true,
				);
				setInsuranceWC(
					(data as Record<string, unknown>).insurance_workers_comp === true,
				);
				setWcPolicyNumber(
					((data as Record<string, unknown>)
						.insurance_workers_comp_policy_number as string) || "",
				);
				setWcExpiry(
					((data as Record<string, unknown>)
						.insurance_workers_comp_expiry as string) || "",
				);
				setWcUrl(
					((data as Record<string, unknown>)
						.insurance_workers_comp_url as string) || "",
				);
				setIsGstRegistered(
					(data as Record<string, unknown>).is_gst_registered === true,
				);
				setPortfolioImages(data.portfolio_images || []);
				setPiInsuranceHeld(
					(data as Record<string, unknown>).pi_insurance_held === true,
				);
				setPiInsuranceProvider(
					((data as Record<string, unknown>).pi_insurance_provider as string) ||
						"",
				);
				setPiInsurancePolicyNumber(
					((data as Record<string, unknown>)
						.pi_insurance_policy_number as string) || "",
				);
				setPiInsuranceExpiry(data.pi_insurance_expiry || "");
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

	const handleSave = async () => {
		if (!profile) return;
		setSaving(true);

		try {
			const { error: profileError } = await supabase
				.from("profiles")
				.update({
					full_name: fullName,
					phone: phone || null,
					company_name: companyName || null,
					abn: abn || null,
					is_gst_registered: isGstRegistered,
				})
				.eq("id", profile.id);

			if (profileError) throw profileError;

			const subData = {
				profile_id: profile.id,
				bio: bio || null,
				trades,
				service_areas: serviceAreas,
				years_experience: yearsExperience
					? Number.parseInt(yearsExperience, 10)
					: null,
				hourly_rate: hourlyRate ? Number.parseFloat(hourlyRate) : null,
				license_number: licenseNumber || null,
				business_address: businessAddress || null,
				website: website || null,
				insurance_provider: insuranceProvider || null,
				insurance_expiry: insuranceExpiry || null,
				insurance_public_liability: insurancePL,
				insurance_workers_comp: insuranceWC,
				insurance_workers_comp_policy_number: wcPolicyNumber || null,
				insurance_workers_comp_expiry: wcExpiry || null,
				insurance_workers_comp_url: wcUrl || null,
				is_gst_registered: isGstRegistered,
				portfolio_images: portfolioImages,
				pi_insurance_held: piInsuranceHeld,
				pi_insurance_provider: piInsuranceProvider || null,
				pi_insurance_policy_number: piInsurancePolicyNumber || null,
				pi_insurance_expiry: piInsuranceExpiry || null,
			};

			if (subProfile) {
				const { error } = await supabase
					.from("subcontractor_profiles")
					.update(subData)
					.eq("id", subProfile.id);
				if (error) throw error;
			} else {
				const { error } = await supabase
					.from("subcontractor_profiles")
					.insert(subData);
				if (error) throw error;
			}

			await refreshProfile();
			toast({ title: "Success", description: "Your profile has been updated" });
		} catch (error: unknown) {
			toast({
				title: "Error",
				description: error instanceof Error ? error.message : "Unknown error",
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
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<div className="flex items-center gap-4">
					<div>
						<h1 className="font-bold text-2xl text-foreground">My Profile</h1>
						<p className="text-muted-foreground">
							Manage your professional profile
						</p>
					</div>
					{!profileRating.loading && profile && (
						<ProfileRatingBadge
							avgRating={profileRating.avgRating}
							totalReviews={profileRating.totalReviews}
							size="md"
							profileId={profile.id}
							profileName={profile.full_name}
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
					<div className="flex justify-end">
						<Button onClick={handleSave} disabled={saving} className="gap-2">
							<Save className="h-4 w-4" />
							{saving ? "Saving..." : "Save Changes"}
						</Button>
					</div>

					<div className="grid gap-6 lg:grid-cols-2">
						{(!isForeman || foremanPerms.edit_personal_info) && (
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
								</CardContent>
							</Card>
						)}

						{(!isForeman || foremanPerms.edit_gst) && (
							<Card>
								<CardHeader>
									<CardTitle className="flex items-center gap-2">
										<Receipt className="h-5 w-5" /> GST Registration
									</CardTitle>
									<CardDescription>
										Your GST registration status affects how quotes are
										displayed
									</CardDescription>
								</CardHeader>
								<CardContent className="space-y-4">
									<div className="flex items-center justify-between">
										<div className="space-y-1">
											<Label htmlFor="gst-registered">Registered for GST</Label>
											<p className="text-muted-foreground text-sm">
												If registered, 10% GST will be shown on all your quotes
											</p>
										</div>
										<Switch
											id="gst-registered"
											checked={isGstRegistered}
											onCheckedChange={setIsGstRegistered}
										/>
									</div>
									<div className="pt-2">
										<GSTRegistrationBadge isRegistered={isGstRegistered} />
									</div>
									{isGstRegistered && (
										<p className="rounded-lg bg-primary/10 p-3 text-muted-foreground text-sm">
											Your quotes will display GST breakdowns. Builders will see
											the ex-GST amount, GST component, and total inc-GST.
										</p>
									)}
								</CardContent>
							</Card>
						)}

						{(!isForeman || foremanPerms.edit_pro_details) && (
							<Card>
								<CardHeader>
									<CardTitle className="flex items-center gap-2">
										<Briefcase className="h-5 w-5" /> Professional Details
									</CardTitle>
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
									<div className="grid grid-cols-2 gap-4">
										<div className="space-y-2">
											<Label htmlFor="experience">Years of Experience</Label>
											<Input
												id="experience"
												type="number"
												value={yearsExperience}
												onChange={(e) => setYearsExperience(e.target.value)}
												min={0}
											/>
										</div>
										<div className="space-y-2">
											<Label htmlFor="rate">Hourly Rate ($)</Label>
											<Input
												id="rate"
												type="number"
												value={hourlyRate}
												onChange={(e) => setHourlyRate(e.target.value)}
												min={0}
											/>
										</div>
									</div>
									<div className="space-y-2">
										<Label htmlFor="license">License Number</Label>
										<Input
											id="license"
											value={licenseNumber}
											onChange={(e) => setLicenseNumber(e.target.value)}
										/>
									</div>
								</CardContent>
							</Card>
						)}

						{(!isForeman || foremanPerms.edit_trades) && (
							<Card>
								<CardHeader>
									<CardTitle className="flex items-center gap-2">
										<Briefcase className="h-5 w-5" /> Trades
									</CardTitle>
									<CardDescription>
										Select all trades you can perform
									</CardDescription>
								</CardHeader>
								<CardContent className="space-y-3">
									<Popover
										open={tradeSearchOpen}
										onOpenChange={setTradeSearchOpen}
									>
										<PopoverTrigger asChild>
											<Button
												variant="outline"
												role="combobox"
												aria-expanded={tradeSearchOpen}
												className="h-auto min-h-10 w-full justify-between"
											>
												<span className="text-muted-foreground">
													Search and add trades...
												</span>
												<ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
											</Button>
										</PopoverTrigger>
										<PopoverContent
											className="w-full bg-popover p-0"
											align="start"
										>
											<Command>
												<CommandInput placeholder="Search trades..." />
												<CommandList>
													<CommandEmpty>No trade found.</CommandEmpty>
													<CommandGroup className="max-h-64 overflow-auto">
														{(
															Object.entries(TRADE_TYPE_LABELS) as [
																TradeType,
																string,
															][]
														)
															.sort((a, b) => a[1].localeCompare(b[1]))
															.map(([value, label]) => (
																<CommandItem
																	key={value}
																	value={label}
																	onSelect={() => {
																		handleTradeToggle(value);
																	}}
																>
																	<Check
																		className={cn(
																			"mr-2 h-4 w-4",
																			trades.includes(value)
																				? "opacity-100"
																				: "opacity-0",
																		)}
																	/>
																	{label}
																</CommandItem>
															))}
													</CommandGroup>
												</CommandList>
											</Command>
										</PopoverContent>
									</Popover>
									{trades.length > 0 && (
										<div className="flex flex-wrap gap-2">
											{trades.map((trade) => (
												<Badge
													key={trade}
													variant="secondary"
													className="flex items-center gap-1"
												>
													{TRADE_TYPE_LABELS[trade] || trade}
													<button
														type="button"
														className="ml-1 rounded-full outline-none focus:ring-2 focus:ring-ring"
														onClick={() => handleTradeToggle(trade)}
													>
														<X className="h-3 w-3" />
													</button>
												</Badge>
											))}
										</div>
									)}
									{trades.length === 0 && (
										<p className="text-muted-foreground text-sm">
											No trades selected yet.
										</p>
									)}
								</CardContent>
							</Card>
						)}

						{(!isForeman || foremanPerms.edit_service_area) && (
							<Card>
								<CardHeader>
									<CardTitle>Service Areas</CardTitle>
									<CardDescription>
										Select states where you can work
									</CardDescription>
								</CardHeader>
								<CardContent>
									<div className="grid grid-cols-4 gap-2">
										{AUSTRALIAN_STATES.map((state) => (
											<div key={state} className="flex items-center space-x-2">
												<Checkbox
													id={`service-${state}`}
													checked={serviceAreas.includes(state)}
													onCheckedChange={() => handleAreaToggle(state)}
												/>
												<Label
													htmlFor={`service-${state}`}
													className="cursor-pointer text-muted-foreground text-sm"
												>
													{state}
												</Label>
											</div>
										))}
									</div>
								</CardContent>
							</Card>
						)}

						{(!isForeman || foremanPerms.edit_portfolio) && (
							<PortfolioProjectsManager />
						)}

						{(!isForeman || foremanPerms.edit_insurance) && (
							<Card className="lg:col-span-2">
								<CardHeader>
									<CardTitle className="flex items-center gap-2">
										<Shield className="h-5 w-5" /> Insurance Details
									</CardTitle>
								</CardHeader>
								<CardContent className="space-y-6">
									<div>
										<div className="mb-3 flex items-center justify-between">
											<div className="space-y-1">
												<Label htmlFor="pl-insurance" className="font-medium">
													Public Liability Insurance
												</Label>
												<p className="text-muted-foreground text-sm">
													Coverage for third-party property damage or injury
												</p>
											</div>
											<Switch
												id="pl-insurance"
												checked={insurancePL}
												onCheckedChange={setInsurancePL}
											/>
										</div>
										{insurancePL && (
											<div className="grid gap-4 sm:grid-cols-2">
												<div className="space-y-2">
													<Label htmlFor="insurer">PL Insurance Provider</Label>
													<Input
														id="insurer"
														value={insuranceProvider}
														onChange={(e) =>
															setInsuranceProvider(e.target.value)
														}
														placeholder="e.g. AAMI, QBE, CGU"
													/>
												</div>
												<div className="space-y-2">
													<Label htmlFor="insuranceExpiry">
														PL Expiry Date
													</Label>
													<Input
														id="insuranceExpiry"
														type="date"
														value={insuranceExpiry}
														onChange={(e) => setInsuranceExpiry(e.target.value)}
													/>
												</div>
											</div>
										)}
									</div>

									<div className="border-t pt-4">
										<div className="mb-3 flex items-center justify-between">
											<div className="space-y-1">
												<Label htmlFor="wc-insurance" className="font-medium">
													Workers Compensation Insurance
												</Label>
												<p className="text-muted-foreground text-sm">
													Required if you employ workers or subcontract labour
												</p>
											</div>
											<Switch
												id="wc-insurance"
												checked={insuranceWC}
												onCheckedChange={setInsuranceWC}
											/>
										</div>
										{insuranceWC && (
											<div className="space-y-4">
												<div className="grid gap-4 sm:grid-cols-2">
													<div className="space-y-2">
														<Label htmlFor="wcPolicyNumber">
															WC Policy Number
														</Label>
														<Input
															id="wcPolicyNumber"
															value={wcPolicyNumber}
															onChange={(e) =>
																setWcPolicyNumber(e.target.value)
															}
															placeholder="Policy number"
														/>
													</div>
													<div className="space-y-2">
														<Label htmlFor="wcExpiry">WC Expiry Date</Label>
														<Input
															id="wcExpiry"
															type="date"
															value={wcExpiry}
															onChange={(e) => setWcExpiry(e.target.value)}
														/>
													</div>
												</div>
												<div className="space-y-2">
													<Label>Certificate of Currency (optional)</Label>
													{wcUrl ? (
														<div className="flex items-center gap-2">
															<a
																href={wcUrl}
																target="_blank"
																rel="noopener noreferrer"
																className="max-w-xs truncate text-primary text-sm underline"
															>
																View uploaded certificate
															</a>
															<Button
																variant="ghost"
																size="sm"
																onClick={() => setWcUrl("")}
															>
																Remove
															</Button>
														</div>
													) : (
														<div>
															<input
																type="file"
																accept=".pdf,.jpg,.jpeg,.png,.webp"
																className="hidden"
																id="wc-upload"
																onChange={async (e) => {
																	const file = e.target.files?.[0];
																	if (!file || !profile) return;
																	const validation = validateFile(
																		file,
																		"documents",
																	);
																	if (!validation.valid) {
																		toast({
																			title: "Invalid file",
																			description: validation.error,
																			variant: "destructive",
																		});
																		return;
																	}
																	setWcUploading(true);
																	try {
																		const ext = file.name.split(".").pop();
																		const path = `${profile.user_id}/wc-certificate-${Date.now()}.${ext}`;
																		const { error } = await supabase.storage
																			.from("company-documents")
																			.upload(path, file);
																		if (error) throw error;
																		const { data: urlData } = supabase.storage
																			.from("company-documents")
																			.getPublicUrl(path);
																		setWcUrl(urlData.publicUrl);
																		toast({
																			title: "Uploaded",
																			description: "WC certificate uploaded",
																		});
																	} catch (err: unknown) {
																		toast({
																			title: "Upload failed",
																			description:
																				err instanceof Error
																					? err.message
																					: "Unknown error",
																			variant: "destructive",
																		});
																	} finally {
																		setWcUploading(false);
																		e.target.value = "";
																	}
																}}
															/>
															<Button
																type="button"
																variant="outline"
																size="sm"
																className="gap-2"
																disabled={wcUploading}
																onClick={() =>
																	document.getElementById("wc-upload")?.click()
																}
															>
																<Upload className="h-4 w-4" />
																{wcUploading
																	? "Uploading..."
																	: "Upload Certificate"}
															</Button>
															<p className="mt-1 text-muted-foreground text-xs">
																PDF, JPG, PNG or WebP. Max 25MB.
															</p>
														</div>
													)}
												</div>
											</div>
										)}
									</div>

									<div className="border-t pt-4">
										<div className="mb-3 flex items-center justify-between">
											<div className="space-y-1">
												<Label htmlFor="pi-insurance" className="font-medium">
													Professional Indemnity (PI) Insurance
												</Label>
												<p className="text-muted-foreground text-sm">
													Covers claims arising from professional advice or
													design errors
												</p>
											</div>
											<Switch
												id="pi-insurance"
												checked={piInsuranceHeld}
												onCheckedChange={setPiInsuranceHeld}
											/>
										</div>
										{piInsuranceHeld && (
											<div className="grid gap-4 sm:grid-cols-3">
												<div className="space-y-2">
													<Label htmlFor="piProvider">
														PI Insurance Provider
													</Label>
													<Input
														id="piProvider"
														value={piInsuranceProvider}
														onChange={(e) =>
															setPiInsuranceProvider(e.target.value)
														}
														placeholder="e.g. QBE, Vero"
													/>
												</div>
												<div className="space-y-2">
													<Label htmlFor="piPolicyNumber">
														PI Policy Number
													</Label>
													<Input
														id="piPolicyNumber"
														value={piInsurancePolicyNumber}
														onChange={(e) =>
															setPiInsurancePolicyNumber(e.target.value)
														}
														placeholder="Policy number"
													/>
												</div>
												<div className="space-y-2">
													<Label htmlFor="piExpiry">PI Expiry Date</Label>
													<Input
														id="piExpiry"
														type="date"
														value={piInsuranceExpiry}
														onChange={(e) =>
															setPiInsuranceExpiry(e.target.value)
														}
													/>
												</div>
											</div>
										)}
										<p className="mt-2 text-muted-foreground text-xs italic">
											Note: PI insurance is mandatory for NSW registered
											building practitioners from 1 July 2026
										</p>
									</div>
								</CardContent>
							</Card>
						)}
					</div>
				</TabsContent>

				<TabsContent value="subscription">
					<SubcontractorPremiumContent />
				</TabsContent>
			</Tabs>
		</div>
	);
}

function SubcontractorPremiumContent() {
	const features = [
		{
			icon: BadgeCheck,
			title: "Featured Profile Badge",
			description:
				"Stand out in search results with a premium badge that shows builders you're serious.",
		},
		{
			icon: TrendingUp,
			title: "Priority Placement",
			description:
				"Get featured higher to the right builders when jobs go live — more views, more invites.",
		},
		{
			icon: Bell,
			title: "Priority Job Alerts",
			description:
				"Get notified first when new jobs matching your trade and area are posted.",
		},
		{
			icon: BarChart3,
			title: "Bid Analytics",
			description:
				"Track your bid success rate, average win rates, and improve your quoting strategy.",
		},
		{
			icon: Headphones,
			title: "Priority Support",
			description:
				"Get help when you need it with priority response from our support team.",
		},
	];

	const standardFeatures = [
		"Create verified profile",
		"Browse all available jobs",
		"Submit unlimited bids",
		"Build your reputation with reviews",
		"Get notified about relevant jobs",
		"In-app messaging",
		"Secure payments",
	];

	return (
		<div className="space-y-8">
			<div className="grid gap-6 md:grid-cols-2">
				<Card className="border-border">
					<CardHeader>
						<CardTitle>Standard</CardTitle>
						<CardDescription>Pay as you work</CardDescription>
					</CardHeader>
					<CardContent className="space-y-6">
						<div>
							<span className="font-extrabold text-3xl text-foreground">
								Commission-based
							</span>
							<p className="mt-1 font-medium text-accent text-sm">
								10% base · 7.5% repeat (3+ jobs) · 5% $150k+
							</p>
						</div>
						<ul className="space-y-3">
							{standardFeatures.map((item) => (
								<li key={item} className="flex items-start gap-3">
									<Check className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
									<span className="text-muted-foreground text-sm">{item}</span>
								</li>
							))}
						</ul>
						<p className="border-border border-t pt-4 text-muted-foreground text-sm">
							Your current plan
						</p>
					</CardContent>
				</Card>

				<Card className="relative border-accent/50 bg-linear-to-br from-accent/5 to-primary/5">
					<div className="absolute -top-3 left-1/2 -translate-x-1/2">
						<span className="rounded-full bg-gradient-accent px-4 py-1 font-semibold text-accent-foreground text-sm">
							Recommended
						</span>
					</div>
					<CardHeader>
						<div className="flex items-center gap-3">
							<div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-accent">
								<Crown className="h-5 w-5 text-accent-foreground" />
							</div>
							<div>
								<CardTitle>Premium</CardTitle>
								<CardDescription>Stand out from the crowd</CardDescription>
							</div>
						</div>
					</CardHeader>
					<CardContent className="space-y-6">
						<div>
							<span className="font-extrabold text-4xl text-foreground">
								$75
							</span>
							<span className="text-muted-foreground">/month</span>
							<p className="mt-1 font-medium text-accent text-sm">
								Premium tools + priority placement
							</p>
						</div>
						<ul className="space-y-3">
							{features.map((feature) => {
								const Icon = feature.icon;
								return (
									<li key={feature.title} className="flex items-start gap-3">
										<Icon className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
										<span className="font-medium text-foreground text-sm">
											{feature.title}
										</span>
									</li>
								);
							})}
						</ul>
						<Button variant="accent" size="lg" className="w-full" asChild>
							<Link
								href="/subcontractor/subscription-checkout"
								className="gap-2"
							>
								Upgrade to Premium
								<ArrowRight className="h-5 w-5" />
							</Link>
						</Button>
					</CardContent>
				</Card>
			</div>

			<Card>
				<CardHeader>
					<CardTitle>Frequently Asked Questions</CardTitle>
				</CardHeader>
				<CardContent className="space-y-6">
					<div>
						<h4 className="mb-2 font-semibold text-foreground">
							How does commission work?
						</h4>
						<p className="text-muted-foreground text-sm">
							Commission is tiered: 10% base, 7.5% after 3+ completed jobs with
							the same builder or for jobs $75k–$150k (ex GST), and 5% on jobs
							$150k+ (ex GST).
						</p>
					</div>
					<div>
						<h4 className="mb-2 font-semibold text-foreground">
							Can I cancel anytime?
						</h4>
						<p className="text-muted-foreground text-sm">
							Yes, you can cancel your subscription at any time. Your premium
							benefits will remain active until the end of your current billing
							period.
						</p>
					</div>
				</CardContent>
			</Card>
		</div>
	);
}
