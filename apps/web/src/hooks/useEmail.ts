import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import {
	type SendEmailParams,
	type SendEmailResponse,
	sendEmail,
} from "@/lib/email";

/**
 * TanStack Query hook for sending emails
 * Provides mutation with loading/error/success states and toast notifications
 * @returns Mutation object with mutate, mutateAsync, isPending, error, isSuccess
 */
export function useSendEmail() {
	return useMutation<SendEmailResponse, Error, SendEmailParams>({
		mutationFn: sendEmail,
		onSuccess: (data) => {
			if (data.success) {
				toast.success("Email sent successfully");
			} else {
				toast.error("Failed to send email", {
					description: data.error || "Unknown error",
				});
			}
		},
		onError: (error) => {
			toast.error("Failed to send email", {
				description: error.message || "An error occurred",
			});
		},
	});
}
