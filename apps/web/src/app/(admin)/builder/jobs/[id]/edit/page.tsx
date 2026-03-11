"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import {
	AlertTriangle,
	ArrowLeft,
	Bell,
	Clock,
	Info,
	Loader2,
	Lock,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Form,
	FormControl,
	FormDescription,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import {
	AUSTRALIAN_STATES,
	type Job,
	type JobStatus,
	TRADE_TYPE_LABELS,
	type TradeType,
} from "@/lib/types";

const jobSchema = z.object({
	title: z
		.string()
		.min(5, "Title must be at least 5 characters")
		.max(100, "Title too long"),
	description: z
		.string()
		.min(20, "Description must be at least 20 characters")
		.max(2000, "Description too long"),
	trade_type: z.string().min(1, "Select a trade type"),
	location: z.string().min(3, "Location is required"),
	street_name: z.string().optional(),
	suburb: z.string().optional(),
	state: z.string().optional(),
	start_date: z.string().optional(),
	site_access_details: z.string().optional(),
	insurance_required: z.boolean().default(false),
});

type JobFormData = z.infer<typeof jobSchema>;

interface EditingRules {
	canEdit: boolean;
	canEditTradeType: boolean;
	canEditBudget: boolean;
	notifyBidders: boolean;
	message: string;
	severity: "info" | "warning" | "error";
}

function getEditingRules(
	status: JobStatus,
	hasBids: boolean,
	hasAcceptedBid: boolean,
): EditingRules {
	if (status === "completed") {
		return {
			canEdit: false,
			canEditTradeType: false,
			canEditBudget: false,
			notifyBidders: false,
			message: "Completed jobs cannot be edited.",
			severity: "error",
		};
	}
	if (status === "cancelled") {
		return {
			canEdit: false,
			canEditTradeType: false,
			canEditBudget: false,
			notifyBidders: false,
			message: "Cancelled jobs cannot be edited.",
			severity: "error",
		};
	}
	if (status === "in_progress" || hasAcceptedBid) {
		return {
			canEdit: true,
			canEditTradeType: false,
			canEditBudget: false,
			notifyBidders: true,
			message:
				"This job is in progress. You can update the description and dates, but cannot change the trade type. The assigned subcontractor will be notified of changes.",
			severity: "warning",
		};
	}
	if (hasBids) {
		return {
			canEdit: true,
			canEditTradeType: false,
			canEditBudget: true,
			notifyBidders: true,
			message:
				"This job has pending bids. Subcontractors who have bid will be notified of any changes. Changing key details may affect existing bids.",
			severity: "warning",
		};
	}
	return {
		canEdit: true,
		canEditTradeType: true,
		canEditBudget: true,
		notifyBidders: false,
		message: "You can fully edit this job as no bids have been placed yet.",
		severity: "info",
	};
}

export default function EditJobPage() {
	const params = useParams();
	const id = typeof params?.id === "string" ? params.id : undefined;
	const router = useRouter();
	const { profile } = useAuth();
	const { toast } = useToast();

	const [job, setJob] = useState<Job | null>(null);
	const [loading, setLoading] = useState(true);
	const [saving, setSaving] = useState(false);
	const [bidCount, setBidCount] = useState(0);
	const [hasAcceptedBid, setHasAcceptedBid] = useState(false);
	const [bidderIds, setBidderIds] = useState<string[]>([]);
	const [hasNonStandardTerms, setHasNonStandardTerms] = useState(false);
	const [paymentTermsDays, setPaymentTermsDays] = useState<string>("45");

	const form = useForm<JobFormData>({
		resolver: zodResolver(jobSchema),
		defaultValues: {
			title: "",
			description: "",
			trade_type: "",
			location: "",
			street_name: "",
			suburb: "",
			state: "",
			start_date: "",
			site_access_details: "",
			insurance_required: false,
		},
	});

	useEffect(() => {
		if (id && profile) {
			fetchJobDetails();
		}
	}, [id, profile]);

	const fetchJobDetails = async () => {
		if (!id || !profile) return;
		try {
			const { data: jobData, error: jobError } = await supabase
				.from("jobs")
				.select("*")
				.eq("id", id)
				.eq("builder_id", profile.id)
				.single();
			if (jobError) throw jobError;
			setJob(jobData as Job);
			form.reset({
				title: jobData.title,
				description: jobData.description,
				trade_type: jobData.trade_type,
				location: jobData.location,
				street_name: jobData.street_name || "",
				suburb: jobData.suburb || "",
				state: jobData.state || "",
				start_date: jobData.start_date || "",
				site_access_details: jobData.site_access_details || "",
				insurance_required: jobData.insurance_required || false,
			});
			const ptDays = (jobData as Job & { payment_terms_days?: number })
				.payment_terms_days;
			if (ptDays) {
				setHasNonStandardTerms(true);
				setPaymentTermsDays(ptDays.toString());
			}
			const { data: bidsData } = await supabase
				.from("bids")
				.select("id, subcontractor_id, status")
				.eq("job_id", id);
			if (bidsData) {
				setBidCount(bidsData.length);
				setHasAcceptedBid(bidsData.some((b) => b.status === "accepted"));
				setBidderIds(
					bidsData
						.filter((b) => b.status !== "rejected")
						.map((b) => b.subcontractor_id),
				);
			}
		} catch (error) {
			logger.error("Error fetching job:", error);
			toast({
				title: "Error",
				description: "Failed to load job details",
				variant: "destructive",
			});
			router.push("/builder/jobs");
		} finally {
			setLoading(false);
		}
	};

	const notifyBidders = async (updatedFields: string[]) => {
		if (bidderIds.length === 0 || !job) return;
		try {
			const { data: bidderProfiles } = await supabase
				.from("profiles")
				.select("user_id")
				.in("id", bidderIds);
			if (!bidderProfiles || bidderProfiles.length === 0) return;
			const notifications = bidderProfiles.map((bp) => ({
				user_id: bp.user_id,
				title: "Job Updated",
				message: `The job "${job.title}" that you bid on has been updated. Changes: ${updatedFields.join(", ")}.`,
				type: "job_update",
				link: `/subcontractor/jobs/${job.id}`,
			}));
			await supabase.from("notifications").insert(notifications);
		} catch (error) {
			logger.error("Error notifying bidders:", error);
		}
	};

	const onSubmit = async (data: JobFormData) => {
		if (!id || !job || !profile) return;
		const rules = getEditingRules(job.status, bidCount > 0, hasAcceptedBid);
		if (!rules.canEdit) {
			toast({
				title: "Cannot Edit",
				description: rules.message,
				variant: "destructive",
			});
			return;
		}
		setSaving(true);
		try {
			const changedFields: string[] = [];
			if (data.title !== job.title) changedFields.push("Title");
			if (data.description !== job.description)
				changedFields.push("Description");
			if (data.location !== job.location) changedFields.push("Location");
			if (data.suburb !== job.suburb) changedFields.push("Suburb");
			if (data.state !== job.state) changedFields.push("State");
			if (data.start_date !== job.start_date) changedFields.push("Start Date");
			if (data.insurance_required !== job.insurance_required)
				changedFields.push("Insurance Requirements");
			const newTerms = hasNonStandardTerms
				? Number.parseInt(paymentTermsDays, 10)
				: null;
			if (newTerms !== job.payment_terms_days)
				changedFields.push("Payment Terms");

			const updateData: Partial<Job> = {
				title: data.title,
				description: data.description,
				location: data.location,
				street_name: data.street_name || null,
				suburb: data.suburb || null,
				state: data.state || null,
				start_date: data.start_date || null,
				site_access_details: data.site_access_details || null,
				insurance_required: data.insurance_required,
				payment_terms_days: hasNonStandardTerms
					? Number.parseInt(paymentTermsDays, 10)
					: null,
			};
			if (rules.canEditTradeType && data.trade_type !== job.trade_type) {
				updateData.trade_type = data.trade_type as TradeType;
				changedFields.push("Trade Type");
			}

			const { error } = await supabase
				.from("jobs")
				.update(updateData)
				.eq("id", id)
				.eq("builder_id", profile.id);
			if (error) throw error;

			if (rules.notifyBidders && changedFields.length > 0) {
				await notifyBidders(changedFields);
			}

			toast({
				title: "Job Updated",
				description:
					rules.notifyBidders && changedFields.length > 0
						? `Changes saved. ${bidderIds.length} subcontractor(s) have been notified.`
						: "Your changes have been saved.",
			});
			router.push(`/builder/jobs/${id}`);
		} catch (err: unknown) {
			logger.error("Error updating job:", err);
			toast({
				title: "Error",
				description: (err as Error).message || "Failed to update job",
				variant: "destructive",
			});
		} finally {
			setSaving(false);
		}
	};

	const tradeOptions = Object.entries(TRADE_TYPE_LABELS) as [
		TradeType,
		string,
	][];

	if (loading) {
		return (
			<div className="mx-auto max-w-2xl">
				<Card>
					<CardContent className="flex items-center justify-center py-12">
						<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
					</CardContent>
				</Card>
			</div>
		);
	}

	if (!job) {
		return (
			<div className="mx-auto max-w-2xl py-12 text-center">
				<p className="mb-4 text-muted-foreground">
					Job not found or you don&apos;t have permission to edit it.
				</p>
				<Button asChild>
					<Link href="/builder/jobs">Back to Jobs</Link>
				</Button>
			</div>
		);
	}

	const rules = getEditingRules(job.status, bidCount > 0, hasAcceptedBid);

	if (!rules.canEdit) {
		return (
			<div className="mx-auto max-w-2xl space-y-6">
				<Button variant="ghost" onClick={() => router.back()} className="gap-2">
					<ArrowLeft className="h-4 w-4" /> Back
				</Button>
				<Card className="border-destructive/50">
					<CardContent className="pt-6">
						<div className="flex items-start gap-4">
							<div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-destructive/10">
								<Lock className="h-6 w-6 text-destructive" />
							</div>
							<div>
								<h2 className="mb-2 font-semibold text-xl">Cannot Edit Job</h2>
								<p className="mb-4 text-muted-foreground">{rules.message}</p>
								<Button asChild>
									<Link href={`/builder/jobs/${id}`}>View Job Details</Link>
								</Button>
							</div>
						</div>
					</CardContent>
				</Card>
			</div>
		);
	}

	return (
		<div className="mx-auto max-w-2xl space-y-6">
			<Button variant="ghost" onClick={() => router.back()} className="gap-2">
				<ArrowLeft className="h-4 w-4" /> Back
			</Button>

			<Alert
				variant={rules.severity === "error" ? "destructive" : "default"}
				className={
					rules.severity === "warning"
						? "border-yellow-500/50 bg-yellow-500/10"
						: ""
				}
			>
				{rules.severity === "warning" ? (
					<AlertTriangle className="h-4 w-4 text-yellow-600" />
				) : rules.severity === "info" ? (
					<Info className="h-4 w-4" />
				) : null}
				<AlertTitle className="flex items-center gap-2">
					{rules.notifyBidders && <Bell className="h-4 w-4" />}
					Editing Guidelines
				</AlertTitle>
				<AlertDescription>{rules.message}</AlertDescription>
			</Alert>

			<Card>
				<CardHeader>
					<CardTitle>Edit Job</CardTitle>
					<CardDescription>
						Update the details of your job posting.
						{bidCount > 0 && (
							<span className="mt-1 block font-medium text-foreground">
								{bidCount} bid{bidCount !== 1 ? "s" : ""} received
							</span>
						)}
					</CardDescription>
				</CardHeader>
				<CardContent>
					<Form {...form}>
						<form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
							<FormField
								control={form.control}
								name="title"
								render={({ field }) => (
									<FormItem>
										<FormLabel>Job Title</FormLabel>
										<FormControl>
											<Input
												placeholder="e.g., Bathroom renovation in Surry Hills"
												{...field}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
							<FormField
								control={form.control}
								name="description"
								render={({ field }) => (
									<FormItem>
										<FormLabel>Job Description</FormLabel>
										<FormControl>
											<Textarea
												placeholder="Describe the scope of work, materials needed, and any specific requirements..."
												rows={5}
												{...field}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
							<FormField
								control={form.control}
								name="trade_type"
								render={({ field }) => (
									<FormItem>
										<FormLabel className="flex items-center gap-2">
											Trade Required
											{!rules.canEditTradeType && (
												<Lock className="h-3 w-3 text-muted-foreground" />
											)}
										</FormLabel>
										<Select
											onValueChange={field.onChange}
											value={field.value}
											disabled={!rules.canEditTradeType}
										>
											<FormControl>
												<SelectTrigger>
													<SelectValue placeholder="Select a trade" />
												</SelectTrigger>
											</FormControl>
											<SelectContent>
												{tradeOptions.map(([value, label]) => (
													<SelectItem key={value} value={value}>
														{label}
													</SelectItem>
												))}
											</SelectContent>
										</Select>
										{!rules.canEditTradeType && (
											<FormDescription>
												Trade type cannot be changed after receiving bids
											</FormDescription>
										)}
										<FormMessage />
									</FormItem>
								)}
							/>
							<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
								<FormField
									control={form.control}
									name="location"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Full Address (Private)</FormLabel>
											<FormControl>
												<Input placeholder="123 Main St" {...field} />
											</FormControl>
											<FormDescription>
												Only shared with accepted subcontractor
											</FormDescription>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="street_name"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Street Name (Public)</FormLabel>
											<FormControl>
												<Input placeholder="Main Street" {...field} />
											</FormControl>
											<FormDescription>
												Shown publicly without number
											</FormDescription>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="suburb"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Suburb</FormLabel>
											<FormControl>
												<Input placeholder="Sydney" {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
								<FormField
									control={form.control}
									name="state"
									render={({ field }) => (
										<FormItem>
											<FormLabel>State</FormLabel>
											<Select
												onValueChange={field.onChange}
												value={field.value}
											>
												<FormControl>
													<SelectTrigger>
														<SelectValue placeholder="Select" />
													</SelectTrigger>
												</FormControl>
												<SelectContent>
													{AUSTRALIAN_STATES.map((state) => (
														<SelectItem key={state} value={state}>
															{state}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
											<FormMessage />
										</FormItem>
									)}
								/>
							</div>
							<div className="grid grid-cols-1 gap-4">
								<FormField
									control={form.control}
									name="start_date"
									render={({ field }) => (
										<FormItem>
											<FormLabel>Preferred Start Date</FormLabel>
											<FormControl>
												<Input type="date" {...field} />
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
							</div>
							<FormField
								control={form.control}
								name="site_access_details"
								render={({ field }) => (
									<FormItem>
										<FormLabel>Site Access Details (optional)</FormLabel>
										<FormControl>
											<Textarea
												placeholder="e.g., Key lockbox code, contact on arrival, parking instructions..."
												rows={3}
												{...field}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
							<FormField
								control={form.control}
								name="insurance_required"
								render={({ field }) => (
									<FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
										<div className="space-y-0.5">
											<FormLabel className="text-base">
												Require Insurance
											</FormLabel>
											<FormDescription>
												Only show this job to insured subcontractors
											</FormDescription>
										</div>
										<FormControl>
											<Switch
												checked={field.value}
												onCheckedChange={field.onChange}
											/>
										</FormControl>
									</FormItem>
								)}
							/>

							<div className="space-y-4 rounded-lg border p-4">
								<div className="flex flex-row items-center justify-between">
									<div className="space-y-0.5">
										<div className="flex items-center gap-2">
											<Clock className="h-4 w-4 text-muted-foreground" />
											<span className="font-medium text-base">
												Special Payment Terms
											</span>
										</div>
										<p className="text-muted-foreground text-sm">
											This project has payment terms longer than 30 days
										</p>
									</div>
									<Switch
										type="button"
										checked={hasNonStandardTerms}
										onCheckedChange={setHasNonStandardTerms}
									/>
								</div>
								{hasNonStandardTerms && (
									<div className="pt-2">
										<label className="mb-2 block font-medium text-sm">
											Special Payment Terms (days)
										</label>
										<Select
											value={paymentTermsDays}
											onValueChange={setPaymentTermsDays}
										>
											<SelectTrigger className="w-48">
												<SelectValue />
											</SelectTrigger>
											<SelectContent>
												<SelectItem value="14">14 Days</SelectItem>
												<SelectItem value="30">30 Days</SelectItem>
												<SelectItem value="45">45 Days</SelectItem>
												<SelectItem value="60">60 Days</SelectItem>
											</SelectContent>
										</Select>
										<p className="mt-1.5 text-muted-foreground text-xs">
											Subcontractors will see this as a badge on the job
											listing.
										</p>
										<p className="mt-1 text-muted-foreground text-xs">
											💡 Payment speed directly impacts your{" "}
											<span className="font-medium">Pays on Time</span> rating.
											Approvals within 7 days earn a 5★ payment rating.
										</p>
									</div>
								)}
							</div>

							<div className="flex gap-3 pt-4">
								<Button
									type="button"
									variant="outline"
									onClick={() => router.back()}
								>
									Cancel
								</Button>
								<Button type="submit" disabled={saving}>
									{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
									{rules.notifyBidders
										? "Save & Notify Bidders"
										: "Save Changes"}
								</Button>
							</div>
						</form>
					</Form>
				</CardContent>
			</Card>
		</div>
	);
}
