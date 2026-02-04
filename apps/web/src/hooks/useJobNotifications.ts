import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
	type NotifyMatchingSubsParams,
	type NotifyMatchingSubsResponse,
	notifyMatchingSubs,
} from "@/lib/job-notifications";

/**
 * TanStack Query hook for notifying matching subcontractors about a job
 * Provides mutation with loading/error/success states and toast notifications
 * @returns Mutation object with mutate, mutateAsync, isPending, error, isSuccess
 */
export function useNotifyMatchingSubs() {
	const queryClient = useQueryClient();

	return useMutation<
		NotifyMatchingSubsResponse,
		Error,
		NotifyMatchingSubsParams
	>({
		mutationFn: notifyMatchingSubs,
		onSuccess: (data) => {
			if (data.success) {
				const totalNotified = data.immediate_notified + data.delayed_scheduled;
				if (data.is_private) {
					toast.success("Private job invitations sent", {
						description: `${data.immediate_notified} subcontractor${data.immediate_notified !== 1 ? "s" : ""} notified`,
					});
				} else {
					toast.success("Job notifications sent", {
						description: `${data.immediate_notified} immediate, ${data.delayed_scheduled} delayed`,
					});
				}
			} else {
				toast.error("Failed to send notifications", {
					description: data.error || "Unknown error",
				});
			}
		},
		onError: (error) => {
			toast.error("Failed to send notifications", {
				description: error.message || "An error occurred",
			});
		},
		// Optionally invalidate queries if needed
		// onSuccess: () => {
		//   queryClient.invalidateQueries({ queryKey: ['jobs'] });
		// },
	});
}
