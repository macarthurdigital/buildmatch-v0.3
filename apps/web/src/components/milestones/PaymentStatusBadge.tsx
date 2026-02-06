/**
 * PaymentStatusBadge component for displaying payment intent status
 */

import {
	CheckCircle,
	Clock,
	XCircle,
	AlertCircle,
	Loader2,
	DollarSign,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import {
	getPaymentStatusLabel,
	getPaymentStatusVariant,
	getPaymentStatusColor,
	PAYMENT_INTENT_STATUS,
} from "@/lib/stripe/payment-intents";

interface PaymentStatusBadgeProps {
	status: string;
	showTooltip?: boolean;
	className?: string;
}

export function PaymentStatusBadge({
	status,
	showTooltip = true,
	className,
}: PaymentStatusBadgeProps) {
	const label = getPaymentStatusLabel(status);
	const variant = getPaymentStatusVariant(status);
	const color = getPaymentStatusColor(status);

	// Get icon based on status
	const getIcon = () => {
		switch (status) {
			case PAYMENT_INTENT_STATUS.SUCCEEDED:
				return <CheckCircle className="h-3 w-3" />;
			case PAYMENT_INTENT_STATUS.CANCELED:
				return <XCircle className="h-3 w-3" />;
			case PAYMENT_INTENT_STATUS.REQUIRES_CAPTURE:
				return <DollarSign className="h-3 w-3" />;
			case PAYMENT_INTENT_STATUS.PROCESSING:
				return <Loader2 className="h-3 w-3 animate-spin" />;
			case PAYMENT_INTENT_STATUS.REQUIRES_ACTION:
			case PAYMENT_INTENT_STATUS.REQUIRES_CONFIRMATION:
				return <AlertCircle className="h-3 w-3" />;
			default:
				return <Clock className="h-3 w-3" />;
		}
	};

	// Get tooltip text
	const getTooltipText = () => {
		switch (status) {
			case PAYMENT_INTENT_STATUS.REQUIRES_CAPTURE:
				return "Payment has been authorized and is ready to be captured";
			case PAYMENT_INTENT_STATUS.PROCESSING:
				return "Payment is being processed. This may take a few moments";
			case PAYMENT_INTENT_STATUS.SUCCEEDED:
				return "Payment completed successfully";
			case PAYMENT_INTENT_STATUS.CANCELED:
				return "Payment was canceled";
			case PAYMENT_INTENT_STATUS.REQUIRES_ACTION:
				return "Payment requires additional action (e.g., 3D Secure)";
			case PAYMENT_INTENT_STATUS.REQUIRES_CONFIRMATION:
				return "Payment requires confirmation";
			default:
				return label;
		}
	};

	const badge = (
		<Badge variant={variant} className={`text-xs ${color} ${className || ""}`}>
			{getIcon()}
			<span className="ml-1">{label}</span>
		</Badge>
	);

	if (!showTooltip) {
		return badge;
	}

	return (
		<TooltipProvider>
			<Tooltip>
				<TooltipTrigger asChild>{badge}</TooltipTrigger>
				<TooltipContent>
					<p>{getTooltipText()}</p>
				</TooltipContent>
			</Tooltip>
		</TooltipProvider>
	);
}
