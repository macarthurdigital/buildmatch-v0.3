"use client";
import {
	ArrowLeft,
	Check,
	CreditCard,
	Crown,
	Loader2,
	Lock,
	Zap,
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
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
import { useBuilderSubscription } from "@/hooks/useBuilderSubscription";
import { cn } from "@/lib/utils";

const planDetails = {
	pro: {
		name: "Pro",
		price: 150,
		description: "For growing builders",
		icon: Zap,
	},
	premium: {
		name: "Premium",
		price: 250,
		description: "For high-volume builders",
		icon: Crown,
	},
};

export default function BuilderSubscriptionCheckoutPage() {
	const router = useRouter();
	const searchParams = useSearchParams();
	const { toast } = useToast();
	const { status, refresh } = useBuilderSubscription();
	const [isProcessing, setIsProcessing] = useState(false);
	const [isSuccess, setIsSuccess] = useState(false);
	const [selectedPlan, setSelectedPlan] = useState<"pro" | "premium">("pro");
	const [formData, setFormData] = useState({
		cardNumber: "",
		expiry: "",
		cvv: "",
		name: "",
	});

	useEffect(() => {
		const planParam = searchParams.get("plan");
		if (planParam === "premium") setSelectedPlan("premium");
		else if (planParam === "pro") setSelectedPlan("pro");
		else if (status?.required_tier === "premium") setSelectedPlan("premium");
	}, [searchParams, status]);

	const plan = planDetails[selectedPlan];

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
		if (v.length >= 2) return v.substring(0, 2) + "/" + v.substring(2, 4);
		return v;
	};

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setIsProcessing(true);
		await new Promise((resolve) => setTimeout(resolve, 2000));
		setIsProcessing(false);
		setIsSuccess(true);
		await refresh();
		toast({
			title: "Subscription activated!",
			description: `Your ${plan.name} plan is now active at $${plan.price}/month.`,
		});
	};

	if (isSuccess) {
		return (
			<div className="mx-auto max-w-lg py-12 text-center">
				<div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-accent/10">
					<Check className="h-10 w-10 text-accent" />
				</div>
				<h1 className="mb-2 font-bold text-3xl text-foreground">
					You are all set!
				</h1>
				<p className="mb-8 text-muted-foreground">
					Your {plan.name} plan is now active. Start posting jobs with no
					limits!
				</p>
				<div className="space-y-4">
					<Button
						onClick={() => router.push("/builder/dashboard")}
						variant="default"
						size="lg"
						className="w-full"
					>
						Go to Dashboard
					</Button>
					<Button
						onClick={() => router.push("/builder/post-job")}
						variant="outline"
						size="lg"
						className="w-full"
					>
						Post a Job
					</Button>
				</div>
			</div>
		);
	}

	return (
		<div className="mx-auto max-w-2xl space-y-6">
			<Button
				variant="ghost"
				onClick={() => router.push("/builder/premium")}
				className="mb-4"
			>
				<ArrowLeft className="mr-2 h-4 w-4" />
				Back to Plans
			</Button>

			<div className="grid grid-cols-2 gap-4">
				{(["pro", "premium"] as const).map((planKey) => {
					const p = planDetails[planKey];
					const isSelected = selectedPlan === planKey;
					return (
						<button
							key={planKey}
							type="button"
							onClick={() => setSelectedPlan(planKey)}
							className={cn(
								"rounded-xl border-2 p-4 text-left transition-all",
								isSelected
									? "border-accent bg-accent/10"
									: "border-border hover:border-accent/50",
							)}
						>
							<div className="flex items-center gap-3">
								<div
									className={cn(
										"flex h-10 w-10 items-center justify-center rounded-lg",
										isSelected ? "bg-gradient-accent" : "bg-muted",
									)}
								>
									<p.icon
										className={cn(
											"h-5 w-5",
											isSelected
												? "text-accent-foreground"
												: "text-muted-foreground",
										)}
									/>
								</div>
								<div>
									<p className="font-semibold text-foreground">{p.name}</p>
									<p className="text-muted-foreground text-sm">
										${p.price}/month
									</p>
								</div>
							</div>
						</button>
					);
				})}
			</div>

			<Card className="border-accent/30 bg-gradient-to-br from-accent/5 to-primary/5">
				<CardHeader>
					<div className="flex items-center gap-3">
						<div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-accent">
							<plan.icon className="h-6 w-6 text-accent-foreground" />
						</div>
						<div>
							<CardTitle>{plan.name} Plan</CardTitle>
							<CardDescription>{plan.description}</CardDescription>
						</div>
					</div>
				</CardHeader>
				<CardContent>
					<div className="flex items-center justify-between border-border border-t py-3">
						<span className="text-muted-foreground">Monthly subscription</span>
						<span className="font-medium text-foreground">
							${plan.price}/month
						</span>
					</div>
					<div className="flex items-center justify-between border-border border-t py-3">
						<span className="font-bold text-foreground">Due today</span>
						<span className="font-bold text-2xl text-foreground">
							${plan.price}
						</span>
					</div>
					<p className="mt-2 text-muted-foreground text-sm">
						Billed monthly. Cancel anytime.
					</p>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<CreditCard className="h-5 w-5" />
						Payment Details
					</CardTitle>
					<CardDescription>
						Enter your card details to subscribe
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
							variant="default"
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
								`Subscribe to ${plan.name} - $${plan.price}/month`
							)}
						</Button>
						<p className="text-center text-muted-foreground text-xs">
							By subscribing, you agree to our Terms of Service and authorize us
							to charge your card.
						</p>
					</form>
				</CardContent>
			</Card>

			<p className="text-center text-muted-foreground text-sm">
				🔒 This is a demo payment form. No real charges will be made.
			</p>
		</div>
	);
}
