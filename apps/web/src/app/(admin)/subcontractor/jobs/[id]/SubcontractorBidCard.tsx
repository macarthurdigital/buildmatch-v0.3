"use client";

import { AlertTriangle, ExternalLink, FileText, Shield, Upload, X } from "lucide-react";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GSTRegistrationBadge } from "@/components/ui/gst-breakdown";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PayoutSummary } from "@/components/ui/payout-summary";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { PRICING_TYPE_LABELS, PRICING_TYPE_DESCRIPTIONS } from "@/lib/types";
import type { PricingType } from "@/lib/types";
import ProposedMilestonesForm from "@/components/milestones/ProposedMilestonesForm";
import RateScheduleForm from "@/components/bids/RateScheduleForm";
import type { SubcontractorBidCardProps } from "./types";

/**
 * Bid form and status card for subcontractor job detail (right column).
 * Displays: job closed to bids, congratulations (accepted), withdrawn, or the full
 * submit/update bid form with pricing, GST, payout summary, proposed milestones,
 * inclusions/exclusions, message, SWMS upload, and scope skip + bid confirm dialogs.
 */
export function SubcontractorBidCard(props: SubcontractorBidCardProps) {
	const {
		job,
		existingBid,
		bidAccepted,
		milestones,
		bidAmount,
		setBidAmount,
		bidMessage,
		setBidMessage,
		inclusions,
		setInclusions,
		exclusions,
		setExclusions,
		estimatedDays,
		setEstimatedDays,
		pricingType,
		setPricingType,
		hourlyRate,
		setHourlyRate,
		estimatedHours,
		setEstimatedHours,
		estimatedWorkers,
		setEstimatedWorkers,
		durationType,
		setDurationType,
		marginPercent,
		setMarginPercent,
		rateItems,
		setRateItems,
		scheduleOfRatesTotal,
		isGstInclusive,
		setIsGstInclusive,
		quoteValidityDays,
		setQuoteValidityDays,
		isGstRegistered,
		bidInsurancePL,
		setBidInsurancePL,
		bidInsuranceWC,
		setBidInsuranceWC,
		insuranceDetails,
		insuranceWarrantyAccepted,
		setInsuranceWarrantyAccepted,
		hasExpiredInsurance,
		proposedMilestones,
		setProposedMilestones,
		swmsFile,
		setSwmsFile,
		swmsUrl,
		setSwmsUrl,
		bidAmountNum,
		hourlyRateNum,
		estimatedHoursNum,
		estimatedWorkersNum,
		totalEstimatedHours,
		totalEstimatedAmount,
		commissionRule,
		completedJobsWithBuilder,
		payoutBreakdownItems,
		payoutBuilderPaysIncGst,
		payoutFeeIncGst,
		payoutYouGetPaidNet,
		showBidConfirmDialog,
		setShowBidConfirmDialog,
		showScopeSkipDialog,
		setShowScopeSkipDialog,
		previewingContract,
		hasPreviewedContract,
		termsAccepted,
		setTermsAccepted,
		handlePreviewContract,
		formatCurrency,
		handleBidFormSubmit,
		handleSubmitBid,
		handleWithdrawBid,
		submitting,
	} = props;

	return (
		<Card>
			<CardHeader>
				<CardTitle className="text-lg">
					{existingBid ? "Your Bid" : "Submit a Bid"}
				</CardTitle>
				{existingBid && (
					<Badge
						variant={
							existingBid.status === "pending"
								? "secondary"
								: existingBid.status === "accepted"
									? "default"
									: "destructive"
						}
					>
						{existingBid.status.charAt(0).toUpperCase() +
							existingBid.status.slice(1)}
					</Badge>
				)}
			</CardHeader>
			<CardContent>
				{job.status !== "open" && !bidAccepted ? (
					<p className="py-4 text-center text-muted-foreground">
						This job is no longer accepting bids
					</p>
				) : bidAccepted ? (
					<div className="space-y-3 py-4 text-center">
						<p className="font-medium text-primary">
							Congratulations! Your bid was accepted.
						</p>
						<p className="font-bold text-2xl">
							${existingBid?.amount.toLocaleString()}
							{existingBid?.pricing_type === "schedule_of_rates" && (
								<span className="ml-2 font-normal text-muted-foreground text-sm">
									(estimated total)
								</span>
							)}
						</p>
						{existingBid?.pricing_type === "schedule_of_rates" && milestones.length > 0 && (
							<p className="text-muted-foreground text-sm">
								Rate schedule · {milestones.filter((m) => m.status === "paid").length} of{" "}
								{milestones.length} payment milestones paid
							</p>
						)}
						{existingBid?.pricing_type !== "schedule_of_rates" && (
							<p className="text-muted-foreground text-sm">
								{milestones.length > 0
									? `${milestones.filter((m) => m.status === "paid").length} of ${milestones.length} milestones paid`
									: "Waiting for builder to set up payment milestones"}
							</p>
						)}
						{existingBid?.pricing_type === "schedule_of_rates" && milestones.length === 0 && (
							<p className="text-muted-foreground text-sm">
								Waiting for builder to set up payment milestones
							</p>
						)}
					</div>
				) : existingBid?.status === "withdrawn" ? (
					<p className="py-4 text-center text-muted-foreground">
						You have withdrawn your bid for this job
					</p>
				) : (
					<form onSubmit={handleBidFormSubmit} className="space-y-4">
						<div className="space-y-2">
							<Label>Pricing Type</Label>
							<RadioGroup
								value={pricingType}
								onValueChange={(v) => setPricingType(v as PricingType)}
								className="grid grid-cols-2 gap-3"
							>
								{(["fixed", "hourly", "cost_plus", "schedule_of_rates"] as const).map((value) => (
									<label
										key={value}
										className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary/5"
									>
										<RadioGroupItem value={value} id={value} className="mt-0.5" />
										<div className="min-w-0 flex-1">
											<div className="font-medium text-foreground">
												{PRICING_TYPE_LABELS[value]}
											</div>
											<div className="text-xs text-muted-foreground">
												{PRICING_TYPE_DESCRIPTIONS[value]}
											</div>
										</div>
									</label>
								))}
							</RadioGroup>
						</div>

						{pricingType === "fixed" ? (
							<div className="space-y-2">
								<Label htmlFor="amount">Your Bid Amount ($)</Label>
								<Input
									id="amount"
									type="number"
									placeholder="Enter your bid amount"
									value={bidAmount}
									onChange={(e) => setBidAmount(e.target.value)}
									required
									min={1}
								/>
							</div>
						) : pricingType === "hourly" ? (
							<div className="space-y-4">
								<div className="space-y-2">
									<Label htmlFor="hourlyRate">
										Hourly Rate ($ per worker)
									</Label>
									<Input
										id="hourlyRate"
										type="number"
										placeholder="e.g. 75"
										value={hourlyRate}
										onChange={(e) => setHourlyRate(e.target.value)}
										required
										min={1}
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="workers">Number of Workers</Label>
									<Input
										id="workers"
										type="number"
										placeholder="e.g. 3"
										value={estimatedWorkers}
										onChange={(e) => setEstimatedWorkers(e.target.value)}
										required
										min={1}
									/>
								</div>
								<div className="grid grid-cols-2 gap-3">
									<div className="space-y-2">
										<Label htmlFor="estDuration">Estimated Duration</Label>
										<Input
											id="estDuration"
											type="number"
											placeholder="e.g. 40"
											value={estimatedHours}
											onChange={(e) => setEstimatedHours(e.target.value)}
											required
											min={1}
										/>
									</div>
									<div className="space-y-2">
										<Label>Unit</Label>
										<Select
											value={durationType}
											onValueChange={(v) =>
												setDurationType(v as "hours" | "days" | "weeks")
											}
										>
											<SelectTrigger>
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="hours">Hours</SelectItem>
												<SelectItem value="days">Days (8hrs)</SelectItem>
												<SelectItem value="weeks">Weeks (40hrs)</SelectItem>
											</SelectContent>
										</Select>
									</div>
								</div>
								{hourlyRateNum > 0 && estimatedHoursNum > 0 && (
									<div className="rounded-lg border border-primary/20 bg-primary/10 p-3">
										<p className="mb-2 font-medium text-sm">Estimate $</p>
										<div className="space-y-1 text-muted-foreground text-xs">
											<div className="flex justify-between">
												<span>
													${hourlyRateNum}/hr × {estimatedWorkersNum}{" "}
													worker{estimatedWorkersNum > 1 ? "s" : ""}
												</span>
												<span>
													$
													{(hourlyRateNum * estimatedWorkersNum).toLocaleString()}
													/hr
												</span>
											</div>
											<div className="flex justify-between">
												<span>
													× {estimatedHoursNum} {durationType} (
													{totalEstimatedHours} total hours)
												</span>
											</div>
											<div className="mt-1 flex justify-between border-t pt-1 font-medium text-foreground text-sm">
												<span>Total Estimate</span>
												<span>${totalEstimatedAmount.toLocaleString()}</span>
											</div>
										</div>
									</div>
								)}
							</div>
						) : pricingType === "cost_plus" ? (
							<div className="space-y-4">
								<div className="space-y-2">
									<Label htmlFor="cost-plus-amount">Estimated Cost ($)</Label>
									<Input
										id="cost-plus-amount"
										type="number"
										placeholder="e.g. 50000"
										value={bidAmount}
										onChange={(e) => setBidAmount(e.target.value)}
										required
										min={1}
									/>
									<p className="text-xs text-muted-foreground">
										Your estimated cost base. Final amount = cost + margin%.
									</p>
								</div>
								<div className="space-y-2">
									<Label htmlFor="marginPercent">Margin (%)</Label>
									<Input
										id="marginPercent"
										type="number"
										placeholder="e.g. 15"
										value={marginPercent}
										onChange={(e) => setMarginPercent(e.target.value)}
										required
										min={0}
										max={100}
										step="0.5"
									/>
								</div>
							</div>
						) : (
							<RateScheduleForm items={rateItems} onChange={setRateItems} />
						)}

						{bidAmountNum > 0 ||
							(pricingType === "schedule_of_rates" &&
								scheduleOfRatesTotal > 0) ? (
							<div className="space-y-4">
								{isGstRegistered && (
									<div className="flex items-center justify-between rounded-lg border border-primary/20 bg-primary/10 p-3">
										<div className="space-y-1">
											<Label htmlFor="gst-inclusive" className="font-medium text-sm">
												Amount includes GST
											</Label>
											<p className="text-muted-foreground text-xs">
												{isGstInclusive
													? "Your quote includes 10% GST"
													: "GST will be added to your quote"}
											</p>
										</div>
										<Switch
											id="gst-inclusive"
											checked={isGstInclusive}
											onCheckedChange={setIsGstInclusive}
										/>
									</div>
								)}
								<PayoutSummary
									builderPaysIncGst={payoutBuilderPaysIncGst}
									buildMatchFeeIncGst={payoutFeeIncGst}
									youGetPaidNet={payoutYouGetPaidNet}
									breakdownItems={payoutBreakdownItems}
								/>
								{!isGstRegistered && (
									<div className="flex items-center gap-2 rounded-lg bg-secondary/30 p-3">
										<GSTRegistrationBadge isRegistered={false} />
										<span className="text-muted-foreground text-xs">
											No GST applies to your quotes
										</span>
									</div>
								)}
								{commissionRule.discountApplied && (
									<p className="text-muted-foreground text-xs">
										Referral reward applied:{" "}
										{Math.round(
											(1 - commissionRule.finalRate / commissionRule.baseRate) * 100
										)}
										% off your commission rate on this job.
									</p>
								)}
								{commissionRule.reason !== "repeat_3_plus" &&
									commissionRule.reason !== "large_job" && (
										<p className="text-muted-foreground text-xs">
											Complete{" "}
											{Math.max(0, 3 - completedJobsWithBuilder)} more job
											{Math.max(0, 3 - completedJobsWithBuilder) === 1 ? "" : "s"}{" "}
											with this builder to unlock the 7.5% repeat rate (jobs from
											$75k-$150k are 7.5%, and above $150k are 5%).
										</p>
									)}
								{pricingType === "fixed" && (
									<div className="border-t pt-2">
										<ProposedMilestonesForm
											totalAmount={Number.parseFloat(bidAmount) || 0}
											milestones={proposedMilestones}
											onChange={setProposedMilestones}
										/>
									</div>
								)}
								{pricingType === "schedule_of_rates" &&
									scheduleOfRatesTotal > 0 && (
									<div className="border-t pt-2">
										<ProposedMilestonesForm
											totalAmount={scheduleOfRatesTotal}
											milestones={proposedMilestones}
											onChange={setProposedMilestones}
										/>
									</div>
								)}
							</div>
						) : null}
						{pricingType === "fixed" && (
							<div className="space-y-2">
								<Label htmlFor="days">Estimated Days to Complete</Label>
								<Input
									id="days"
									type="number"
									placeholder="e.g. 5"
									value={estimatedDays}
									onChange={(e) => setEstimatedDays(e.target.value)}
									min={1}
								/>
							</div>
						)}
						<div className="space-y-2">
							<Label htmlFor="inclusions">
								Inclusions (optional)
							</Label>
							<Textarea
								id="inclusions"
								placeholder="e.g. labour, materials, permits covered by this price"
								value={inclusions}
								onChange={(e) => setInclusions(e.target.value)}
								rows={3}
							/>
							<p className="text-muted-foreground text-xs">
								Builders use this to compare bids. Listing inclusions helps your
								bid stand out.
							</p>
						</div>
						<div className="space-y-2">
							<Label htmlFor="exclusions">Exclusions (optional)</Label>
							<Textarea
								id="exclusions"
								placeholder="e.g. materials supplied by builder, council permits"
								value={exclusions}
								onChange={(e) => setExclusions(e.target.value)}
								rows={3}
							/>
							<p className="text-muted-foreground text-xs">
								Items not covered by your quote. Helps avoid scope creep.
							</p>
						</div>
						<div className="space-y-2">
							<Label htmlFor="message">Message to Builder (optional)</Label>
							<Textarea
								id="message"
								placeholder="Describe your experience, approach, or any questions..."
								value={bidMessage}
								onChange={(e) => setBidMessage(e.target.value)}
								rows={4}
							/>
						</div>
						<div className="space-y-2">
							<Label>Quote Valid For</Label>
							<Select
								value={quoteValidityDays}
								onValueChange={setQuoteValidityDays}
							>
								<SelectTrigger>
									<SelectValue placeholder="Select validity period" />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="14">14 days</SelectItem>
									<SelectItem value="30">30 days</SelectItem>
									<SelectItem value="60">60 days</SelectItem>
								</SelectContent>
							</Select>
							<p className="text-muted-foreground text-xs">
								Your quoted price is valid for this many days from submission.
							</p>
						</div>
						{/* Insurance & Compliance */}
						{(() => {
							const today = new Date().toISOString().split("T")[0];
							const plExpired =
								insuranceDetails.plExpiry && insuranceDetails.plExpiry < today;
							const wcExpired =
								insuranceDetails.wcExpiry && insuranceDetails.wcExpiry < today;
							const hasExpiredInsurance =
								(bidInsurancePL && plExpired) || (bidInsuranceWC && wcExpired);
							return (
								<div className="space-y-4 rounded-lg border border-border/60 bg-muted/20 p-4">
									<div className="flex items-center gap-2">
										<Shield className="h-4 w-4 text-primary" />
										<Label className="text-sm font-medium">
											Insurance & Compliance
										</Label>
									</div>
									{hasExpiredInsurance && (
										<div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3">
											<AlertTriangle className="h-4 w-4 shrink-0 text-destructive" />
											<p className="text-xs font-medium text-destructive">
												Your insurance has expired. Please update your profile
												to continue bidding.
											</p>
										</div>
									)}
									<div className="space-y-1">
										<div className="flex items-center justify-between">
											<Label
												htmlFor="bid-pl-insurance"
												className="cursor-pointer text-sm"
											>
												Public Liability Insurance
											</Label>
											<Switch
												id="bid-pl-insurance"
												checked={bidInsurancePL}
												onCheckedChange={setBidInsurancePL}
											/>
										</div>
										{bidInsurancePL && (
											<div className="ml-1 space-y-0.5 text-xs text-muted-foreground">
												<p>
													Policy: {insuranceDetails.plPolicyNumber || "Not provided"}
													{insuranceDetails.plExpiry && (
														<span
															className={
																plExpired ? " font-medium text-destructive" : ""
															}
														>
															{" | Expiry: "}
															{insuranceDetails.plExpiry}
															{plExpired ? " (EXPIRED)" : ""}
														</span>
													)}
												</p>
												{insuranceDetails.plUrl && (
													<a
														href={insuranceDetails.plUrl}
														target="_blank"
														rel="noopener noreferrer"
														className="inline-flex items-center gap-1 text-primary hover:underline"
													>
														<ExternalLink className="h-3 w-3" /> View Certificate
													</a>
												)}
											</div>
										)}
									</div>
									<div className="space-y-1">
										<div className="flex items-center justify-between">
											<Label
												htmlFor="bid-wc-insurance"
												className="cursor-pointer text-sm"
											>
												Workers Compensation
											</Label>
											<Switch
												id="bid-wc-insurance"
												checked={bidInsuranceWC}
												onCheckedChange={setBidInsuranceWC}
											/>
										</div>
										{bidInsuranceWC && (
											<div className="ml-1 space-y-0.5 text-xs text-muted-foreground">
												<p>
													Policy: {insuranceDetails.wcPolicyNumber || "Not provided"}
													{insuranceDetails.wcExpiry && (
														<span
															className={
																wcExpired ? " font-medium text-destructive" : ""
															}
														>
															{" | Expiry: "}
															{insuranceDetails.wcExpiry}
															{wcExpired ? " (EXPIRED)" : ""}
														</span>
													)}
												</p>
												{insuranceDetails.wcUrl && (
													<a
														href={insuranceDetails.wcUrl}
														target="_blank"
														rel="noopener noreferrer"
														className="inline-flex items-center gap-1 text-primary hover:underline"
													>
														<ExternalLink className="h-3 w-3" /> View Certificate
													</a>
												)}
											</div>
										)}
									</div>
									<div className="space-y-1">
										<div className="flex items-center justify-between">
											<Label className="text-sm">
												Professional Indemnity (PI)
											</Label>
											<span
												className={`text-xs font-medium ${
													insuranceDetails.piHeld
														? "text-primary"
														: "text-muted-foreground"
												}`}
											>
												{insuranceDetails.piHeld ? "Declared" : "Not Declared / Held"}
											</span>
										</div>
										{insuranceDetails.piHeld && (
											<div className="ml-1 space-y-0.5 text-xs text-muted-foreground">
												<p>
													Policy: {insuranceDetails.piPolicyNumber || "Not provided"}
													{insuranceDetails.piExpiry && (
														<span>{" | Expiry: "}{insuranceDetails.piExpiry}</span>
													)}
												</p>
												{insuranceDetails.piUrl && (
													<a
														href={insuranceDetails.piUrl}
														target="_blank"
														rel="noopener noreferrer"
														className="inline-flex items-center gap-1 text-primary hover:underline"
													>
														<ExternalLink className="h-3 w-3" /> View Certificate
													</a>
												)}
											</div>
										)}
									</div>
									{job.insurance_required && !bidInsurancePL && (
										<p className="flex items-center gap-1 text-xs text-amber-600">
											<AlertTriangle className="h-3 w-3" />
											This job requires insurance. Your bid may be rejected without
											it.
										</p>
									)}
									<div className="flex items-start gap-3 border-t pt-2">
										<Checkbox
											id="insurance-warranty"
											checked={insuranceWarrantyAccepted}
											onCheckedChange={(checked) =>
												setInsuranceWarrantyAccepted(checked === true)
											}
											className="mt-0.5"
										/>
										<label
											htmlFor="insurance-warranty"
											className="cursor-pointer text-xs text-muted-foreground"
										>
											I warrant that my insurance policies are current, provide
											adequate coverage for this specific scope of work, and I will
											maintain this coverage for the duration of the project.
										</label>
									</div>
								</div>
							);
						})()}
						<Button
							type="button"
							variant="outline"
							className="w-full"
							disabled={previewingContract}
							onClick={handlePreviewContract}
						>
							<FileText className="mr-2 h-4 w-4" />
							{previewingContract
								? "Generating Preview..."
								: "Preview Draft Contract"}
						</Button>
						{!hasPreviewedContract && (
							<p className="text-center text-xs text-muted-foreground">
								You must preview the Draft Contract before submitting your bid.
							</p>
						)}
						<div className="flex items-start gap-3 rounded-lg border bg-secondary/20 p-3">
							<Checkbox
								id="terms-acceptance"
								checked={termsAccepted}
								onCheckedChange={(checked) =>
									setTermsAccepted(checked === true)
								}
								disabled={!hasPreviewedContract}
								className="mt-0.5"
							/>
							<label
								htmlFor="terms-acceptance"
								className={`cursor-pointer text-xs ${
									!hasPreviewedContract
										? "text-muted-foreground/50"
										: "text-muted-foreground"
								}`}
							>
								I have reviewed the Draft Contract and agree that if accepted, this
								will form a binding contract as per the{" "}
								<a
									href="/terms"
									target="_blank"
									rel="noopener noreferrer"
									className="text-primary underline hover:text-primary/80"
								>
									Terms of Service
								</a>
								.
							</label>
						</div>
						<div className="space-y-2">
							<Label>Additional Documents (SWMS / Insurance etc.)</Label>
							<p className="text-muted-foreground text-xs">
								Attach relevant documents for this job (optional)
							</p>
							{(swmsUrl || swmsFile) && (
								<div className="flex items-center gap-2 rounded-lg bg-secondary/50 p-3">
									<FileText className="h-5 w-5 text-primary" />
									<span className="flex-1 truncate text-sm">
										{swmsFile ? swmsFile.name : "Document attached"}
									</span>
									<Button
										type="button"
										variant="ghost"
										size="sm"
										onClick={() => {
											setSwmsFile(null);
											setSwmsUrl(null);
										}}
									>
										<X className="h-4 w-4" />
									</Button>
								</div>
							)}
							{!swmsUrl && !swmsFile && (
								<div className="rounded-lg border-2 border-dashed p-4 text-center">
									<input
										type="file"
										id="swms-upload"
										accept=".pdf,.doc,.docx"
										className="hidden"
										onChange={(e) => {
											const file = e.target.files?.[0];
											if (file) setSwmsFile(file);
										}}
									/>
									<label htmlFor="swms-upload" className="cursor-pointer">
										<Upload className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
										<p className="text-muted-foreground text-sm">
											Click to upload document
										</p>
										<p className="mt-1 text-muted-foreground text-xs">
											PDF, Word, or image files
										</p>
									</label>
								</div>
							)}
						</div>
						<Button
							type="submit"
							className="w-full"
							disabled={
								submitting ||
								!hasPreviewedContract ||
								!termsAccepted ||
								!!hasExpiredInsurance ||
								!insuranceWarrantyAccepted
							}
						>
							{submitting
								? "Submitting..."
								: existingBid
									? "Update Bid"
									: "Submit Bid"}
						</Button>
						{existingBid && existingBid.status === "pending" && (
							<Button
								type="button"
								variant="outline"
								className="w-full"
								onClick={handleWithdrawBid}
							>
								Withdraw Bid
							</Button>
						)}
					</form>
				)}

				<AlertDialog open={showScopeSkipDialog} onOpenChange={setShowScopeSkipDialog}>
					<AlertDialogContent>
						<AlertDialogHeader>
							<AlertDialogTitle className="flex items-center gap-2">
								<AlertTriangle className="h-5 w-5 text-amber-500" />
								Missing Inclusions & Exclusions
							</AlertDialogTitle>
							<AlertDialogDescription>
								Bids with clear inclusions/exclusions are less likely to be disputed
								and more likely to be accepted. Are you sure you want to skip?
							</AlertDialogDescription>
						</AlertDialogHeader>
						<AlertDialogFooter>
							<AlertDialogCancel>Go Back & Add Details</AlertDialogCancel>
							<AlertDialogAction
								onClick={() => {
									setShowScopeSkipDialog(false);
									setShowBidConfirmDialog(true);
								}}
							>
								Submit Without
							</AlertDialogAction>
						</AlertDialogFooter>
					</AlertDialogContent>
				</AlertDialog>

				<AlertDialog open={showBidConfirmDialog} onOpenChange={setShowBidConfirmDialog}>
					<AlertDialogContent>
						<AlertDialogHeader>
							<AlertDialogTitle>
								{existingBid ? "Update Bid?" : "Submit Bid?"}
							</AlertDialogTitle>
							<AlertDialogDescription asChild>
								<div className="space-y-3">
									<p>
										{existingBid
											? "Are you sure you want to update your bid? The builder will be notified of the changes."
											: "Are you sure you want to submit this bid? You can update your quote until the builder accepts."}
									</p>
									<div className="rounded-md border bg-muted/50 space-y-1 p-3">
										<p className="text-sm font-medium text-foreground">
											Total Bid Amount:{" "}
											{formatCurrency(bidAmountNum)}
											{commissionRule.finalRate > 0 && isGstRegistered ? " (inc. GST)" : ""}
											{!isGstRegistered && " (ex. GST)"}
											{pricingType === "hourly" && " (estimated)"}
											{pricingType === "schedule_of_rates" && " (estimated)"}
										</p>
										<p className="text-xs text-muted-foreground">
											Quote valid for {quoteValidityDays} days from submission.
										</p>
										<p className="text-xs text-muted-foreground">
											A BuildMatch fee of{" "}
											{(commissionRule.finalRate * 100).toFixed(1)}% (
											{formatCurrency(payoutFeeIncGst)}) will be deducted from
											your final payout.
										</p>
									</div>
									<div className="space-y-2 border-t pt-3">
										<p className="text-xs text-muted-foreground">
											By submitting this bid, you agree that if accepted, this will
											form a binding contract as per the{" "}
											<button
												type="button"
												onClick={() => handlePreviewContract()}
												disabled={previewingContract}
												className="text-primary underline hover:text-primary/80 disabled:opacity-50"
											>
												{previewingContract ? "Loading..." : "Draft Agreement"}
											</button>{" "}
											and the BuildMatch{" "}
											<a
												href="/terms"
												target="_blank"
												rel="noopener noreferrer"
												className="text-primary underline hover:text-primary/80"
											>
												Terms of Service
											</a>
											.
										</p>
										<ul className="text-xs text-muted-foreground space-y-1.5">
											<li className="flex items-start gap-2">
												<span className="text-primary shrink-0 mt-0.5">✓</span>
												Contract and receive all payments exclusively via BuildMatch.
											</li>
											<li className="flex items-start gap-2">
												<span className="text-primary shrink-0 mt-0.5">✓</span>
												The Milestone Schedule as outlined in your bid.
											</li>
											<li className="flex items-start gap-2">
												<span className="text-primary shrink-0 mt-0.5">✓</span>
												The BuildMatch Master Terms of Service.
											</li>
										</ul>
									</div>
								</div>
							</AlertDialogDescription>
						</AlertDialogHeader>
						<AlertDialogFooter>
							<AlertDialogCancel>Cancel</AlertDialogCancel>
							<AlertDialogAction
								onClick={() => {
									setShowBidConfirmDialog(false);
									handleSubmitBid();
								}}
							>
								{existingBid ? "Confirm Update" : "Confirm Submission"}
							</AlertDialogAction>
						</AlertDialogFooter>
					</AlertDialogContent>
				</AlertDialog>
			</CardContent>
		</Card>
	);
}
