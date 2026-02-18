"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";

interface PendingReviewsRequiredDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export function PendingReviewsRequiredDialog({
	open,
	onOpenChange,
}: PendingReviewsRequiredDialogProps) {
	const handleGoToReviews = () => {
		onOpenChange(false);
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>Review required</DialogTitle>
					<DialogDescription>
						You have completed jobs awaiting review. Please leave a review
						before you can accept new bids.
					</DialogDescription>
				</DialogHeader>
				<DialogFooter className="gap-2 sm:gap-0">
					<Button
						type="button"
						variant="outline"
						onClick={() => onOpenChange(false)}
					>
						Cancel
					</Button>
					<Button asChild>
						<Link href="/builder/reviews" onClick={handleGoToReviews}>
							Go to Reviews
						</Link>
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
