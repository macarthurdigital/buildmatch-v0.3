"use client";

import { CreditCard, Landmark } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import PaymentMethodForm, { type PaymentMethodType } from "./PaymentMethodForm";

interface AddPaymentMethodRequiredDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSuccess: () => void;
	onCancel?: () => void;
}

export function AddPaymentMethodRequiredDialog({
	open,
	onOpenChange,
	onSuccess,
	onCancel,
}: AddPaymentMethodRequiredDialogProps) {
	const [methodType, setMethodType] = useState<PaymentMethodType>("card");

	useEffect(() => {
		if (open) setMethodType("card");
	}, [open]);

	const handleSuccess = () => {
		onSuccess();
		onOpenChange(false);
	};

	const handleCancel = () => {
		onCancel?.();
		onOpenChange(false);
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Payment method required</DialogTitle>
					<DialogDescription>
						Add a payment method to accept quotes. You only need to do this
						once.
					</DialogDescription>
				</DialogHeader>
				{open && (
					<>
						<div className="flex gap-2">
							<Button
								type="button"
								variant={methodType === "card" ? "default" : "outline"}
								className="flex-1 gap-2"
								onClick={() => setMethodType("card")}
							>
								<CreditCard className="h-4 w-4" />
								Add card
							</Button>
							<Button
								type="button"
								variant={methodType === "au_becs_debit" ? "default" : "outline"}
								className="flex-1 gap-2"
								onClick={() => setMethodType("au_becs_debit")}
							>
								<Landmark className="h-4 w-4" />
								Add bank account
							</Button>
						</div>
						<PaymentMethodForm
							methodType={methodType}
							onSuccess={handleSuccess}
							onCancel={handleCancel}
						/>
					</>
				)}
			</DialogContent>
		</Dialog>
	);
}
