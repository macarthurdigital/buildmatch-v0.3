import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getBidTotalAmount } from "@/lib/bid-utils";
import { getCommissionRate } from "@/lib/commission";
import { calculateCommissionWithGST, calculateGST } from "@/lib/gst";
import { logger } from "@/lib/logger";
import { platformFeeCentsToDollars } from "@/lib/platform-fees";

interface NetEarningsResult {
	grossEarnings: number;
	netEarnings: number;
	totalCommission: number;
	loading: boolean;
}

/**
 * Hook to calculate net earnings after commission for a subcontractor
 * Commission rates:
 * - 10% base
 * - 7.5% for 3+ completed jobs with the same builder
 * - 5% for bids >= $75k (takes precedence)
 * Gross/net use payment_intents minus refunds so earnings decrease when builder refunds.
 */
export function useNetEarnings(
	profileId: string | undefined,
): NetEarningsResult {
	const [result, setResult] = useState<NetEarningsResult>({
		grossEarnings: 0,
		netEarnings: 0,
		totalCommission: 0,
		loading: true,
	});

	useEffect(() => {
		if (!profileId) {
			setResult((prev) => ({ ...prev, loading: false }));
			return;
		}

		calculateNetEarnings(profileId);
	}, [profileId]);

	const calculateNetEarnings = async (profileId: string) => {
		try {
			// Get GST registration status
			const { data: subProfile } = await supabase
				.from("subcontractor_profiles")
				.select("is_gst_registered")
				.eq("profile_id", profileId)
				.maybeSingle();

			const isGstRegistered = subProfile?.is_gst_registered || false;

			// Get all accepted bids with their jobs and paid milestones
			const { data: acceptedBids } = await supabase
				.from("bids")
				.select(`
          id,
          amount,
          pricing_type,
          margin_percent,
          is_gst_inclusive,
          job:jobs!inner(id, builder_id, status)
        `)
				.eq("subcontractor_id", profileId)
				.eq("status", "accepted");

			if (!acceptedBids || acceptedBids.length === 0) {
				setResult({
					grossEarnings: 0,
					netEarnings: 0,
					totalCommission: 0,
					loading: false,
				});
				return;
			}

			// Count completed jobs with each builder (for 7.5% repeat tier at 3+)
			const completedCounts: Record<string, number> = {};
			acceptedBids.forEach((bid: any) => {
				const builderId = bid.job?.builder_id;
				if (!builderId) return;
				if (bid.job?.status === "completed") {
					completedCounts[builderId] = (completedCounts[builderId] || 0) + 1;
				}
			});

			const jobIds = acceptedBids.map((b: any) => b.job?.id).filter(Boolean);
			const bidByJobId = new Map<string, any>();
			acceptedBids.forEach((bid: any) => {
				if (bid.job?.id) {
					bidByJobId.set(bid.job.id, bid);
				}
			});

			// All payment intents for these jobs (milestone + hourly); amount in cents
			const { data: allPis } = await (
				supabase as {
					from: (table: string) => ReturnType<typeof supabase.from>;
				}
			)
				.from("payment_intents")
				.select("id, job_id, amount, milestone_id, application_fee_amount")
				.in("job_id", jobIds)
				.in("status", ["succeeded", "partially_refunded", "refunded"]);

			const piList = (allPis ?? []) as unknown as {
				id: string;
				job_id: string;
				amount: number;
				milestone_id: string | null;
				application_fee_amount: number | null;
			}[];

			if (piList.length === 0) {
				setResult({
					grossEarnings: 0,
					netEarnings: 0,
					totalCommission: 0,
					loading: false,
				});
				return;
			}

			const piIds = piList.map((p) => p.id);
			const { data: refundsData } = await (
				supabase as {
					from: (table: string) => ReturnType<typeof supabase.from>;
				}
			)
				.from("refunds")
				.select("payment_intent_id, amount")
				.in("payment_intent_id", piIds);

			const refundsList = (refundsData ?? []) as unknown as {
				payment_intent_id: string;
				amount: number;
			}[];

			const totalRefundedByPiId = new Map<string, number>();
			refundsList.forEach((r) => {
				const id = r.payment_intent_id;
				totalRefundedByPiId.set(
					id,
					(totalRefundedByPiId.get(id) ?? 0) + Number(r.amount),
				);
			});

			let totalGross = 0;
			let totalNet = 0;
			let totalCommission = 0;

			for (const pi of piList) {
				const originalDollars = Number(pi.amount ?? 0) / 100;
				const totalRefunded = totalRefundedByPiId.get(pi.id) ?? 0;
				const netReceived = Math.max(0, originalDollars - totalRefunded);

				const bid = bidByJobId.get(pi.job_id);
				if (!bid) continue;

				if (pi.milestone_id != null) {
					// Fixed-price: commission from net received using bid rate
					const isGstInclusive = bid.is_gst_inclusive ?? true;
					const gstBreakdown = calculateGST(
						netReceived,
						isGstInclusive,
						isGstRegistered,
					);
					const bidGst = calculateGST(
						getBidTotalAmount(bid),
						isGstInclusive,
						isGstRegistered,
					);
					const builderId = bid.job?.builder_id;
					const completedJobsWithBuilder = builderId
						? completedCounts[builderId] || 0
						: 0;
					const rateRule = getCommissionRate({
						amountExGst: bidGst.exGst,
						completedJobsWithBuilder,
					});
					const commission = calculateCommissionWithGST(
						gstBreakdown.exGst,
						rateRule.finalRate,
					);
					totalGross += netReceived;
					totalCommission += commission.commissionIncGst;
					totalNet += commission.netToSubcontractor;
				} else {
					// Hourly: use stored application_fee
					const feeDollars = platformFeeCentsToDollars(
						Number(pi.application_fee_amount ?? 0),
					);
					totalGross += netReceived;
					totalCommission += feeDollars;
					totalNet += netReceived - feeDollars;
				}
			}

			setResult({
				grossEarnings: Math.round(totalGross * 100) / 100,
				netEarnings: Math.round(totalNet * 100) / 100,
				totalCommission: Math.round(totalCommission * 100) / 100,
				loading: false,
			});
		} catch (error) {
			logger.error("Error calculating net earnings:", error);
			setResult((prev) => ({ ...prev, loading: false }));
		}
	};

	return result;
}
