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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	RadioGroup,
	RadioGroupItem,
} from "@/components/ui/radio-group";

interface RefundConfirmDialogProps {
	refundConfirm: {
		stripePaymentIntentId: string;
		amount: number;
		label: string;
		refundAmount: number;
	} | null;
	onClose: () => void;
	refunding: boolean;
	onConfirm: () => void;
	setRefundAmount: (amount: number) => void;
}

export function RefundConfirmDialog({
	refundConfirm,
	onClose,
	refunding,
	onConfirm,
	setRefundAmount,
}: RefundConfirmDialogProps) {
	if (!refundConfirm) return null;

	return (
		<AlertDialog open={!!refundConfirm} onOpenChange={(open) => !open && onClose()}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>Refund this payment?</AlertDialogTitle>
					<AlertDialogDescription asChild>
						<span>
							Refund for &quot;{refundConfirm.label}&quot;. Amount paid: $
							{refundConfirm.amount.toLocaleString()}.
						</span>
					</AlertDialogDescription>
				</AlertDialogHeader>
				<div className="space-y-4 py-2">
					<RadioGroup
						value={
							refundConfirm.refundAmount >= refundConfirm.amount
								? "full"
								: "partial"
						}
						onValueChange={(value) => {
							setRefundAmount(
								value === "full"
									? refundConfirm.amount
									: Math.max(
											0.01,
											Math.round(refundConfirm.amount * 0.5 * 100) / 100,
										),
							);
						}}
						className="flex flex-col gap-3"
					>
						<div className="flex items-center gap-2">
							<RadioGroupItem value="full" id="refund-full" />
							<Label htmlFor="refund-full" className="cursor-pointer font-normal">
								Full refund (${refundConfirm.amount.toLocaleString()})
							</Label>
						</div>
						<div className="flex items-center gap-2">
							<RadioGroupItem value="partial" id="refund-partial" />
							<Label htmlFor="refund-partial" className="cursor-pointer font-normal">
								Partial refund
							</Label>
						</div>
					</RadioGroup>
					{refundConfirm.refundAmount < refundConfirm.amount && (
						<div className="space-y-2 pl-6">
							<Label htmlFor="refund-amount">Refund amount ($)</Label>
							<Input
								id="refund-amount"
								type="number"
								step="0.01"
								min={0.01}
								max={refundConfirm.amount}
								value={
									refundConfirm.refundAmount <= 0
										? ""
										: refundConfirm.refundAmount
								}
								onChange={(e) => {
									const raw = e.target.value;
									const num = parseFloat(raw);
									setRefundAmount(
										raw === "" || Number.isNaN(num)
											? 0
											: Math.min(
													Math.max(0.01, num),
													refundConfirm.amount,
												),
									);
								}}
								placeholder="0.00"
								className="w-full max-w-48"
							/>
						</div>
					)}
				</div>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={refunding}>Cancel</AlertDialogCancel>
					<AlertDialogAction
						onClick={(e) => {
							e.preventDefault();
							onConfirm();
						}}
						disabled={
							refunding ||
							refundConfirm.refundAmount <= 0 ||
							refundConfirm.refundAmount > refundConfirm.amount
						}
						className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
					>
						{refunding ? "Processing…" : "Refund"}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
