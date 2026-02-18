'use client';

import { DollarSign } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

interface PendingApprovalsBannerProps {
  pendingTimeLogsCount: number;
  pendingMilestonesCount: number;
  pendingTimeLogsAmount: number;
  pendingMilestonesAmount: number;
  pendingJobIds: string[];
}

export function PendingApprovalsBanner({ 
  pendingTimeLogsCount, 
  pendingMilestonesCount,
  pendingTimeLogsAmount,
  pendingMilestonesAmount,
  pendingJobIds,
}: PendingApprovalsBannerProps) {
  const router = useRouter();
  const total = pendingTimeLogsCount + pendingMilestonesCount;
  const totalAmount = pendingTimeLogsAmount + pendingMilestonesAmount;
  
  if (total === 0) return null;

  const items = [];
  if (pendingTimeLogsCount > 0) {
    items.push(`${pendingTimeLogsCount} timesheet${pendingTimeLogsCount > 1 ? 's' : ''}`);
  }
  if (pendingMilestonesCount > 0) {
    items.push(`${pendingMilestonesCount} milestone${pendingMilestonesCount > 1 ? 's' : ''}`);
  }

  const handleReviewClick = () => {
    // If there's only one job with pending approvals, go directly to it
    if (pendingJobIds.length === 1) {
      router.push(`/builder/jobs/${pendingJobIds[0]}`);
    } else {
      // Otherwise, go to the jobs list
      router.push('/builder/jobs');
    }
  };

  return (
    <Alert className="mb-4 border-amber-500/50 bg-amber-50 dark:bg-amber-900/20">
      <DollarSign className="h-4 w-4 text-amber-600" />
      <AlertTitle className="text-amber-800 dark:text-amber-200">Pending Approvals</AlertTitle>
      <AlertDescription className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <span className="text-amber-700 dark:text-amber-300">
          You have {items.join(' and ')} awaiting your approval 
          {totalAmount > 0 && ` ($${totalAmount.toLocaleString()} total)`}.
        </span>
        <Button 
          variant="outline" 
          size="sm"
          className="border-amber-500 text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/40"
          onClick={handleReviewClick}
        >
          Review Now
        </Button>
      </AlertDescription>
    </Alert>
  );
}
