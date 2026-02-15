"use client";

import { FileText, Upload, X } from "lucide-react";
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
import ProposedMilestonesForm from "@/components/milestones/ProposedMilestonesForm";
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
		isGstInclusive,
		setIsGstInclusive,
		isGstRegistered,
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
						</p>
						<p className="text-muted-foreground text-sm">
							{milestones.length > 0
								? `${milestones.filter((m) => m.status === "paid").length} of ${milestones.length} milestones paid`
								: "Waiting for builder to set up payment milestones"}
						</p>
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
								onValueChange={(v) =>
									setPricingType(v as "fixed" | "hourly")
								}
								className="flex gap-4"
							>
								<div className="flex items-center space-x-2">
									<RadioGroupItem value="fixed" id="fixed" />
									<Label htmlFor="fixed" className="cursor-pointer">
										Fixed Price
									</Label>
								</div>
								<div className="flex items-center space-x-2">
									<RadioGroupItem value="hourly" id="hourly" />
									<Label htmlFor="hourly" className="cursor-pointer">
										Hourly Rate
									</Label>
								</div>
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
						) : (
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
						)}

						{bidAmountNum > 0 && (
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
											with this builder to unlock the 7.5% repeat rate (jobs $75k+
											are 5%).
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
							</div>
						)}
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
								What&apos;s included in your quote (optional)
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
							<Label htmlFor="exclusions">What&apos;s excluded (optional)</Label>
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
						<Button type="submit" className="w-full" disabled={submitting}>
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
							<AlertDialogTitle>No scope specified</AlertDialogTitle>
							<AlertDialogDescription>
								You haven&apos;t specified inclusions or exclusions. Builders use
								these to compare bids fairly. Submit anyway?
							</AlertDialogDescription>
						</AlertDialogHeader>
						<AlertDialogFooter>
							<AlertDialogCancel>Go back</AlertDialogCancel>
							<AlertDialogAction
								onClick={() => {
									setShowScopeSkipDialog(false);
									setShowBidConfirmDialog(true);
								}}
							>
								Submit anyway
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
							<AlertDialogDescription>
								{existingBid
									? "Are you sure you want to update your bid? The builder will be notified of the changes."
									: "Are you sure you want to submit this bid? Once submitted, you can update it until the builder makes a decision."}
								<span className="mt-2 block font-medium text-foreground">
									Amount:{" "}
									{formatCurrency(
										pricingType === "hourly"
											? totalEstimatedAmount
											: Number.parseFloat(bidAmount) || 0
									)}
									{pricingType === "hourly" && " (estimated)"}
								</span>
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
