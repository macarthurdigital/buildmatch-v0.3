"use client";

import { CreditCard, Trash2, Star, Plus, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { logger } from "@/lib/logger";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import PaymentMethodForm from "./PaymentMethodForm";

interface PaymentMethod {
	id: string;
	stripe_payment_method_id: string;
	type: string;
	is_default: boolean;
	last4: string | null;
	brand: string | null;
	exp_month: number | null;
	exp_year: number | null;
	created_at: string;
}

export default function PaymentMethodList() {
	const { refreshProfile } = useAuth();
	const [loading, setLoading] = useState(true);
	const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
	const [showAddDialog, setShowAddDialog] = useState(false);
	const [deletingId, setDeletingId] = useState<string | null>(null);
	const [settingDefaultId, setSettingDefaultId] = useState<string | null>(null);

	const fetchPaymentMethods = async () => {
		setLoading(true);
		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();

			if (!session?.access_token) {
				throw new Error("Not authenticated");
			}

			const response = await fetch("/api/stripe/payment-methods", {
				headers: {
					Authorization: `Bearer ${session.access_token}`,
				},
			});

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.error || "Failed to fetch payment methods");
			}

			const data = await response.json();
			setPaymentMethods(data.payment_methods || []);
		} catch (error: any) {
			logger.error("Error fetching payment methods:", error);
			toast({
				title: "Error",
				description: error.message || "Failed to load payment methods",
				variant: "destructive",
			});
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		fetchPaymentMethods();
	}, []);

	const handleSetDefault = async (id: string) => {
		setSettingDefaultId(id);
		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();

			if (!session?.access_token) {
				throw new Error("Not authenticated");
			}

			const response = await fetch("/api/stripe/payment-methods/set-default", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${session.access_token}`,
				},
				body: JSON.stringify({ payment_method_id: id }),
			});

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.error || "Failed to set default");
			}

			toast({
				title: "Success",
				description: "Default payment method updated",
			});

			await refreshProfile();
			await fetchPaymentMethods();
		} catch (error: any) {
			logger.error("Error setting default payment method:", error);
			toast({
				title: "Error",
				description: error.message || "Failed to set default payment method",
				variant: "destructive",
			});
		} finally {
			setSettingDefaultId(null);
		}
	};

	const handleDelete = async (id: string) => {
		if (
			!confirm(
				"Are you sure you want to delete this payment method? This action cannot be undone.",
			)
		) {
			return;
		}

		setDeletingId(id);
		try {
			const {
				data: { session },
			} = await supabase.auth.getSession();

			if (!session?.access_token) {
				throw new Error("Not authenticated");
			}

			const response = await fetch(`/api/stripe/payment-methods/${id}`, {
				method: "DELETE",
				headers: {
					Authorization: `Bearer ${session.access_token}`,
				},
			});

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.error || "Failed to delete payment method");
			}

			toast({
				title: "Success",
				description: "Payment method deleted",
			});

			await fetchPaymentMethods();
		} catch (error: any) {
			logger.error("Error deleting payment method:", error);
			toast({
				title: "Error",
				description: error.message || "Failed to delete payment method",
				variant: "destructive",
			});
		} finally {
			setDeletingId(null);
		}
	};

	const getCardBrandName = (brand: string | null) => {
		if (!brand) return "Card";
		return brand.charAt(0).toUpperCase() + brand.slice(1);
	};

	if (loading) {
		return (
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<CreditCard className="h-5 w-5" />
						Payment Methods
					</CardTitle>
					<CardDescription>
						Manage your payment methods for milestone payments
					</CardDescription>
				</CardHeader>
				<CardContent>
					<div className="flex items-center justify-center py-8">
						<Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
					</div>
				</CardContent>
			</Card>
		);
	}

	return (
		<Card>
			<CardHeader>
				<div className="flex items-center justify-between">
					<div>
						<CardTitle className="flex items-center gap-2">
							<CreditCard className="h-5 w-5" />
							Payment Methods
						</CardTitle>
						<CardDescription>
							Manage your payment methods for milestone payments
						</CardDescription>
					</div>
					<Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
						<DialogTrigger asChild>
							<Button className="gap-2">
								<Plus className="h-4 w-4" />
								Add Card
							</Button>
						</DialogTrigger>
						<DialogContent>
							<DialogHeader>
								<DialogTitle>Add Payment Method</DialogTitle>
								<DialogDescription>
									Add a new card to pay for milestone payments
								</DialogDescription>
							</DialogHeader>
							<PaymentMethodForm
								onSuccess={() => {
									setShowAddDialog(false);
									fetchPaymentMethods();
								}}
								onCancel={() => setShowAddDialog(false)}
							/>
						</DialogContent>
					</Dialog>
				</div>
			</CardHeader>
			<CardContent>
				{paymentMethods.length === 0 ? (
					<div className="py-8 text-center">
						<CreditCard className="mx-auto h-12 w-12 text-muted-foreground" />
						<p className="mt-4 text-sm text-muted-foreground">
							No payment methods added yet
						</p>
						<Button
							className="mt-4 gap-2"
							onClick={() => setShowAddDialog(true)}
						>
							<Plus className="h-4 w-4" />
							Add Your First Card
						</Button>
					</div>
				) : (
					<div className="space-y-3">
						{paymentMethods.map((method) => (
							<div
								key={method.id}
								className="flex items-center justify-between rounded-lg border p-4"
							>
								<div className="flex items-center gap-4">
									<CreditCard className="h-5 w-5 text-muted-foreground" />
									<div>
										<div className="flex items-center gap-2">
											<span className="font-medium">
												{getCardBrandName(method.brand)} •••• {method.last4}
											</span>
											{method.is_default && (
												<Badge variant="default" className="gap-1">
													<Star className="h-3 w-3 fill-current" />
													Default
												</Badge>
											)}
										</div>
										{method.exp_month && method.exp_year && (
											<p className="text-xs text-muted-foreground">
												Expires {method.exp_month}/{method.exp_year}
											</p>
										)}
									</div>
								</div>
								<div className="flex items-center gap-2">
									{!method.is_default && (
										<Button
											variant="outline"
											size="sm"
											onClick={() => handleSetDefault(method.id)}
											disabled={settingDefaultId === method.id}
										>
											{settingDefaultId === method.id ? (
												<Loader2 className="h-4 w-4 animate-spin" />
											) : (
												"Set Default"
											)}
										</Button>
									)}
									<Button
										variant="outline"
										size="sm"
										onClick={() => handleDelete(method.id)}
										disabled={
											deletingId === method.id ||
											(method.is_default && paymentMethods.length === 1)
										}
									>
										{deletingId === method.id ? (
											<Loader2 className="h-4 w-4 animate-spin" />
										) : (
											<Trash2 className="h-4 w-4" />
										)}
									</Button>
								</div>
							</div>
						))}
					</div>
				)}
			</CardContent>
		</Card>
	);
}
