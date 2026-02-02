'use client'
import { AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useRouter } from 'next/navigation';

interface OverduePaymentBannerProps {
  overdueTimeLogsCount: number;
  overdueMilestonesCount: number;
}

export function OverduePaymentBanner({ 
  overdueTimeLogsCount, 
  overdueMilestonesCount 
}: OverduePaymentBannerProps) {
  const router = useRouter();
  const total = overdueTimeLogsCount + overdueMilestonesCount;
  
  if (total === 0) return null;

  const items = [];
  if (overdueTimeLogsCount > 0) {
    items.push(`${overdueTimeLogsCount} time log${overdueTimeLogsCount > 1 ? 's' : ''}`);
  }
  if (overdueMilestonesCount > 0) {
    items.push(`${overdueMilestonesCount} milestone${overdueMilestonesCount > 1 ? 's' : ''}`);
  }

  return (
    <Alert variant="destructive" className="mb-4">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>Overdue Payments</AlertTitle>
      <AlertDescription className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <span>
          You have {items.join(' and ')} pending for more than 7 days. 
          Approve them to continue posting jobs and accepting bids.
        </span>
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => router.push('/builder/jobs' as Parameters<typeof router.push>[0])}
        >
          View Jobs
        </Button>
      </AlertDescription>
    </Alert>
  );
}
