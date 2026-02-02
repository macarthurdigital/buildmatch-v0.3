"use client";
import {
	AlertTriangle,
	ArrowLeft,
	Bell,
	Info,
	Loader2,
	Lock,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import PortalLayout from "@/components/portal/PortalLayout";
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
import { useAuth } from "@/hooks/useAuth";
import { useJobEdit } from "@/hooks/useJobEdit";
import {
	AUSTRALIAN_STATES,
	TRADE_TYPE_LABELS,
	type TradeType,
} from "@/lib/types";

export default function EditJob() {
	const { id } = useParams<{ id: string }>();
	const router = useRouter();
	const { profile } = useAuth();

	const { job, loading, saving, rules, form, bidCount, handleSubmit } =
		useJobEdit(id, profile?.id);

	const tradeOptions = Object.entries(TRADE_TYPE_LABELS) as [
		TradeType,
		string,
	][];

	// Loading state
	if (loading) {
		return (
			<PortalLayout type="builder">
				<div className="mx-auto max-w-2xl">
					<Card>
						<CardContent className="flex items-center justify-center py-12">
							<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
						</CardContent>
					</Card>
				</div>
			</PortalLayout>
		);
	}

	// Not found state
	if (!job) {
		return (
			<PortalLayout type="builder">
				<div className="mx-auto max-w-2xl py-12 text-center">
					<p className="mb-4 text-muted-foreground">
						Job not found or you don't have permission to edit it.
					</p>
					<Button asChild>
						<Link href="/builder/jobs">Back to Jobs</Link>
					</Button>
				</div>
			</PortalLayout>
		);
	}

	// Cannot edit state
	if (!rules.canEdit) {
		return (
			<PortalLayout type="builder">
				<div className="mx-auto max-w-2xl space-y-6">
					<Button
						variant="ghost"
						onClick={() => router.back()}
						className="gap-2"
					>
						<ArrowLeft className="h-4 w-4" /> Back
					</Button>

					<Card className="border-destructive/50">
						<CardContent className="pt-6">
							<div className="flex items-start gap-4">
								<div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-destructive/10">
									<Lock className="h-6 w-6 text-destructive" />
								</div>
								<div>
									<h2 className="mb-2 font-semibold text-xl">
										Cannot Edit Job
									</h2>
									<p className="mb-4 text-muted-foreground">{rules.message}</p>
									<Button asChild>
										<Link href={`/builder/jobs/${id}`}>View Job Details</Link>
									</Button>
								</div>
							</div>
						</CardContent>
					</Card>
				</div>
			</PortalLayout>
		);
	}

	return (
		<PortalLayout type="builder">
			<div className="mx-auto max-w-2xl space-y-6">
				<Button variant="ghost" onClick={() => router.back()} className="gap-2">
					<ArrowLeft className="h-4 w-4" /> Back
				</Button>

				{/* Editing rules alert */}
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
							<form
								onSubmit={form.handleSubmit(handleSubmit)}
								className="space-y-6"
							>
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

								<div className="flex gap-3 pt-4">
									<Button
										type="button"
										variant="outline"
										onClick={() => router.back()}
									>
										Cancel
									</Button>
									<Button type="submit" disabled={saving}>
										{saving && (
											<Loader2 className="mr-2 h-4 w-4 animate-spin" />
										)}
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
		</PortalLayout>
	);
}
