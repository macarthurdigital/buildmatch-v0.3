"use client";
import {
	ArrowLeft,
	Check,
	CreditCard,
	Crown,
	Loader2,
	Lock,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import PageHeader from "@/components/portal/PageHeader";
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
import { useToast } from "@/hooks/use-toast";

export default function SubcontractorSubscriptionCheckout() {
	const router = useRouter();
	const { toast } = useToast();
	const [isProcessing, setIsProcessing] = useState(false);
	const [isSuccess, setIsSuccess] = useState(false);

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
		return parts.length ? parts.join(" ") : v;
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
		setIsProcessing(true);

		// Simulate payment processing
		await new Promise((resolve) => setTimeout(resolve, 2000));

		// Mock success
		setIsProcessing(false);
		setIsSuccess(true);

		toast({
			title: "Subscription activated!",
			description:
				"Your Premium subscription is now active. You now get priority features across the platform.",
		});
	};

	if (isSuccess) {
		return (
			<PortalLayout type="subcontractor">
				<div className="mx-auto max-w-lg py-12 text-center">
					<div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-accent/10">
						<Check className="h-10 w-10 text-accent" />
					</div>
					<h1 className="mb-2 font-bold text-3xl text-foreground">
						You're all set!
					</h1>
					<p className="mb-8 text-muted-foreground">
						Your Premium subscription is now active. You’ve got priority
						placement, premium tools, and priority support.
					</p>
					<div className="space-y-4">
						<Button
							onClick={() => router.push("/subcontractor/dashboard" as any)}
							variant="accent"
							size="lg"
							className="w-full"
						>
							Go to Dashboard
						</Button>
						<Button
							onClick={() => router.push("/subcontractor/jobs")}
							variant="outline"
							size="lg"
							className="w-full"
						>
							Browse Available Jobs
						</Button>
					</div>
				</div>
			</PortalLayout>
		);
	}

	return (
		<PortalLayout type="subcontractor">
			<div className="mx-auto max-w-2xl space-y-6">
				<Button
					variant="ghost"
					onClick={() => router.push("/subcontractor/premium")}
					className="mb-4"
				>
					<ArrowLeft className="mr-2 h-4 w-4" />
					Back to Premium
				</Button>

				{/* Order Summary */}
				<Card className="border-accent/30 bg-gradient-to-br from-accent/5 to-primary/5">
					<CardHeader>
						<div className="flex items-center gap-3">
							<div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-accent">
								<Crown className="h-6 w-6 text-accent-foreground" />
							</div>
							<div>
								<CardTitle>Premium Subscription</CardTitle>
								<CardDescription>
									Priority placement and premium tools
								</CardDescription>
							</div>
						</div>
					</CardHeader>
					<CardContent>
						<div className="flex items-center justify-between border-border border-t py-3">
							<span className="text-muted-foreground">
								Monthly subscription
							</span>
							<span className="font-medium text-foreground">$75/month</span>
						</div>
						<div className="flex items-center justify-between border-border border-t py-3">
							<span className="font-bold text-foreground">Due today</span>
							<span className="font-bold text-2xl text-foreground">$75</span>
						</div>
						<p className="mt-2 text-muted-foreground text-sm">
							You'll be charged $75/month. Cancel anytime.
						</p>
					</CardContent>
				</Card>

				{/* Payment Form */}
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<CreditCard className="h-5 w-5" />
							Payment Details
						</CardTitle>
						<CardDescription>
							Enter your card details to activate your subscription
						</CardDescription>
					</CardHeader>
					<CardContent>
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
									<Label htmlFor="expiry">Expiry Date</Label>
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

							<div className="flex items-center gap-2 pt-2 text-muted-foreground text-sm">
								<Lock className="h-4 w-4" />
								<span>Your payment is secure and encrypted</span>
							</div>

							<Button
								type="submit"
								variant="accent"
								size="lg"
								className="w-full"
								disabled={isProcessing}
							>
								{isProcessing ? (
									<>
										<Loader2 className="mr-2 h-4 w-4 animate-spin" />
										Processing...
									</>
								) : (
									"Subscribe Now"
								)}
							</Button>

							<p className="text-center text-muted-foreground text-xs">
								By subscribing, you agree to our Terms of Service and authorize
								us to charge your card.
							</p>
						</form>
					</CardContent>
				</Card>

				{/* Demo Notice */}
				<p className="text-center text-muted-foreground text-sm">
					🔒 This is a demo payment form. No real charges will be made.
				</p>
			</div>
		</PortalLayout>
	);
}
