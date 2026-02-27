'use client';

import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { OverdueJobSummary } from '@/hooks/useBuilderPaymentStatus';

interface OverduePaymentBannerProps {
  overdueTimeLogsCount: number;
  overdueMilestonesCount: number;
  overdueJobs?: OverdueJobSummary[];
}

export function OverduePaymentBanner({
  overdueTimeLogsCount,
  overdueMilestonesCount,
  overdueJobs = [],
}: OverduePaymentBannerProps) {
  const total = overdueTimeLogsCount + overdueMilestonesCount;

  if (total === 0) return null;

  const items = [];
  if (overdueTimeLogsCount > 0) {
    items.push(`${overdueTimeLogsCount} time log${overdueTimeLogsCount > 1 ? 's' : ''}`);
  }
  if (overdueMilestonesCount > 0) {
    items.push(`${overdueMilestonesCount} milestone${overdueMilestonesCount > 1 ? 's' : ''}`);
  }

  const singleJob = overdueJobs.length === 1 ? overdueJobs[0] : null;

  return (
    <Alert variant="destructive" className="mb-4">
      <AlertTriangle className="h-4 w-4" />
      <AlertTitle>Overdue Payments</AlertTitle>
      <AlertDescription className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
        <div className="flex flex-col gap-1">
          <span>
            You have {items.join(' and ')} pending for more than 7 days.
            Approve them to continue posting jobs and accepting bids.
          </span>
          {overdueJobs.length > 0 && (
            <span className="text-sm">
              Jobs with overdue payments:{' '}
              {overdueJobs.map((job, i) => (
                <span key={job.id}>
                  {i > 0 && ', '}
                  <Link
                    href={`/builder/jobs/${job.id}`}
                    className="font-medium underline underline-offset-2 hover:no-underline"
                  >
                    {job.title}
                  </Link>
                </span>
              ))}
            </span>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {singleJob ? (
            <Link href={`/builder/jobs/${singleJob.id}`}>
              <Button variant="outline" size="sm">
                View {singleJob.title}
              </Button>
            </Link>
          ) : null}
          <Link href="/builder/jobs">
            <Button variant="outline" size="sm">
              View Jobs
            </Button>
          </Link>
        </div>
      </AlertDescription>
    </Alert>
  );
}
