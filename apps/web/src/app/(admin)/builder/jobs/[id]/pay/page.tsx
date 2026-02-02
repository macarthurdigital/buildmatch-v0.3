"use client";
import { ArrowLeft, CheckCircle, CreditCard, Lock } from "lucide-react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import PortalLayout from "@/components/portal/PortalLayout";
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
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

function PaymentContent() {
	const { id } = useParams<{ id: string }>();
	const router = useRouter();
	const searchParams = useSearchParams();
	const jobData = (() => {
		const jobTitle = searchParams.get("jobTitle") ?? undefined;
		const amountParam = searchParams.get("amount");
		const amount = amountParam != null ? Number(amountParam) : undefined;
		if (jobTitle === undefined && amount === undefined) return null;
		return { jobTitle, amount: Number.isNaN(amount) ? undefined : amount };
	})();

	const [loading, setLoading] = useState(false);
	const [success, setSuccess] = useState(false);
	const [formData, setFormData] = useState({
		cardNumber: "",
		expiry: "",
		cvv: "",
		name: "",
	});

	const formatCardNumber = (value: string) => {
		const v = value.replace(/\s+/g, "").replace(/[^0-9]/gi, "");
		const matches = v.match(/\d{4,16}/g);
		const match = (matches && matches[0]) || "";
		const parts = [];
		for (let i = 0, len = match.length; i < len; i += 4) {
			parts.push(match.substring(i, i + 4));
		}
		return parts.length ? parts.join(" ") : value;
	};

	const formatExpiry = (value: string) => {
		const v = value.replace(/\s+/g, "").replace(/[^0-9]/gi, "");
		if (v.length >= 2) {
			return v.substring(0, 2) + "/" + v.substring(2, 4);
		}
		return v;
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setLoading(true);

		try {
			// Simulate payment processing delay
			await new Promise((resolve) => setTimeout(resolve, 2000));

			// Use secure server-side RPC for payment processing
			// This validates job ownership, accepted bid, and amount server-side
			if (id && jobData?.amount) {
				const { data, error } = await supabase.rpc("process_job_payment", {
					_job_id: id,
					_expected_amount: jobData.amount,
				});

				if (error) {
					throw new Error(error.message);
				}

				const result = data as { success: boolean; error?: string } | null;
				if (result && !result.success) {
					throw new Error(result.error || "Payment processing failed");
				}
			} else {
				throw new Error("Missing job information");
			}

			setSuccess(true);
			toast({
				title: "Payment Successful!",
				description:
					"The subcontractor has been notified that the job is ready to start.",
			});
		} catch (error) {
			toast({
				title: "Payment Failed",
				description:
					error instanceof Error
						? error.message
						: "An error occurred processing your payment.",
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	if (success) {
		return (
			<PortalLayout type="builder">
				<div className="mx-auto max-w-lg py-12">
					<Card>
						<CardContent className="pt-8 text-center">
							<div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
								<CheckCircle className="h-10 w-10 text-primary" />
							</div>
							<h2 className="mb-2 font-bold text-2xl text-foreground">
								Payment Confirmed!
							</h2>
							<p className="mb-6 text-muted-foreground">
								Your payment has been processed successfully.
							</p>

							<div className="mb-6 rounded-lg bg-secondary/50 p-4 text-left">
								<div className="mb-2 flex justify-between">
									<span className="text-muted-foreground">Job</span>
									<span className="font-medium">
										{jobData?.jobTitle || "Project"}
									</span>
								</div>
								<div className="mb-2 flex justify-between">
									<span className="text-muted-foreground">Amount Paid</span>
									<span className="font-medium text-primary">
										${(jobData?.amount || 0).toLocaleString()}
									</span>
								</div>
								<div className="flex justify-between">
									<span className="text-muted-foreground">Status</span>
									<span className="font-medium text-primary">
										Ready to Start
									</span>
								</div>
							</div>

							<p className="mb-6 text-muted-foreground text-sm">
								The subcontractor has been notified and will receive
								confirmation of your payment.
							</p>

							<div className="flex justify-center gap-3">
								<Button
									variant="outline"
									onClick={() => router.push("/builder/jobs")}
								>
									View Jobs
								</Button>
								<Button onClick={() => router.push("/builder/dashboard")}>
									Go to Dashboard
								</Button>
							</div>
						</CardContent>
					</Card>
				</div>
			</PortalLayout>
		);
	}

	return (
		<PortalLayout type="builder">
			<div className="mx-auto max-w-lg space-y-6">
				<Button variant="ghost" onClick={() => router.back()} className="gap-2">
					<ArrowLeft className="h-4 w-4" /> Back
				</Button>

				<Card>
					<CardHeader>
						<div className="mb-2 flex items-center gap-3">
							<div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
								<CreditCard className="h-5 w-5 text-primary" />
							</div>
							<div>
								<CardTitle>Payment Details</CardTitle>
								<CardDescription>
									Complete your payment to start the job
								</CardDescription>
							</div>
						</div>
					</CardHeader>
					<CardContent>
						{jobData && (
							<div className="mb-6 rounded-lg bg-secondary/50 p-4">
								<div className="mb-2 flex justify-between">
									<span className="text-muted-foreground">Job</span>
									<span className="font-medium">{jobData.jobTitle}</span>
								</div>
								<div className="flex justify-between">
									<span className="text-muted-foreground">Amount</span>
									<span className="font-bold text-lg text-primary">
										${jobData.amount?.toLocaleString()}
									</span>
								</div>
							</div>
						)}

						<form onSubmit={handleSubmit} className="space-y-4">
							<div className="space-y-2">
								<Label htmlFor="name">Cardholder Name</Label>
								<Input
									id="name"
									placeholder="John Smith"
									value={formData.name}
									onChange={(e) =>
										setFormData({ ...formData, name: e.target.value })
									}
									required
								/>
							</div>

							<div className="space-y-2">
								<Label htmlFor="cardNumber">Card Number</Label>
								<Input
									id="cardNumber"
									placeholder="4242 4242 4242 4242"
									value={formData.cardNumber}
									onChange={(e) =>
										setFormData({
											...formData,
											cardNumber: formatCardNumber(e.target.value),
										})
									}
									maxLength={19}
									required
								/>
							</div>

							<div className="grid grid-cols-2 gap-4">
								<div className="space-y-2">
									<Label htmlFor="expiry">Expiration Date</Label>
									<Input
										id="expiry"
										placeholder="MM/YY"
										value={formData.expiry}
										onChange={(e) =>
											setFormData({
												...formData,
												expiry: formatExpiry(e.target.value),
											})
										}
										maxLength={5}
										required
									/>
								</div>
								<div className="space-y-2">
									<Label htmlFor="cvv">CVV</Label>
									<Input
										id="cvv"
										placeholder="123"
										value={formData.cvv}
										onChange={(e) =>
											setFormData({
												...formData,
												cvv: e.target.value.replace(/\D/g, "").slice(0, 4),
											})
										}
										maxLength={4}
										required
									/>
								</div>
							</div>

							<div className="flex items-center gap-2 py-2 text-muted-foreground text-sm">
								<Lock className="h-4 w-4" />
								<span>Your payment information is secure and encrypted</span>
							</div>

							<Button
								type="submit"
								className="w-full"
								size="lg"
								disabled={loading}
							>
								{loading ? (
									<>
										<div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
										Processing...
									</>
								) : (
									<>Pay ${(jobData?.amount || 0).toLocaleString()}</>
								)}
							</Button>

							<p className="text-center text-muted-foreground text-xs">
								This is a demo payment form. No real transactions will be
								processed.
							</p>
						</form>
					</CardContent>
				</Card>
			</div>
		</PortalLayout>
	);
}

export default function BuilderPayment() {
	return (
		<Suspense
			fallback={
				<PortalLayout type="builder">
					<div className="mx-auto max-w-lg">
						<Card>
							<CardContent className="flex items-center justify-center py-12">
								<div className="animate-pulse text-muted-foreground">
									Loading payment form...
								</div>
							</CardContent>
						</Card>
					</div>
				</PortalLayout>
			}
		>
			<PaymentContent />
		</Suspense>
	);
}
