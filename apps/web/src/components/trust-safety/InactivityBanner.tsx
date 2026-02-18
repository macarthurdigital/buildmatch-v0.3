'use client';

import { useEffect, useMemo, useState } from 'react';
import { formatDistanceStrict } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

export interface InactivityFlag {
  id: string;
  job_id: string;
  flagged_by_profile_id: string;
  inactive_profile_id: string;
  flagged_at: string;
  response_deadline_at: string;
  resolved_at: string | null;
  resolved_reason: string | null;
}

interface InactivityBannerProps {
  canFlag: boolean;
  onFlag: () => Promise<void>;
  activeFlag: InactivityFlag | null;
}

export function InactivityBanner({ canFlag, onFlag, activeFlag }: InactivityBannerProps) {
  const deadline = activeFlag?.response_deadline_at ? new Date(activeFlag.response_deadline_at) : null;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!deadline) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [deadline?.getTime()]);

  const timeLeftLabel = useMemo(() => {
    if (!deadline) return null;
    const diff = deadline.getTime() - now;
    if (diff <= 0) return 'Expired';
    return formatDistanceStrict(deadline, new Date(now));
  }, [deadline, now]);

  if (!activeFlag && !canFlag) return null;

  return (
    <div className="rounded-lg border bg-card p-4 space-y-2">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold">Inactivity</h3>
            {activeFlag ? (
              <Badge variant="secondary">Flagged</Badge>
            ) : (
              <Badge variant="outline">72h no messages</Badge>
            )}
          </div>
          {activeFlag ? (
            <p className="text-sm text-muted-foreground">
              Countdown running — if there’s no response before the timer ends, the job will be reopened automatically.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              If the other party hasn’t messaged in 72 hours, you can flag inactivity to start a 72-hour countdown.
            </p>
          )}
        </div>

        {activeFlag ? (
          <div className="text-right">
            <div className="text-xs text-muted-foreground">Time remaining</div>
            <div className="font-semibold">{timeLeftLabel}</div>
          </div>
        ) : null}
      </div>

      {!activeFlag && canFlag ? (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button size="sm">Flag inactivity</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Flag inactivity?</AlertDialogTitle>
              <AlertDialogDescription>
                This will notify the other party and start a visible 72-hour countdown. If they don’t respond in time, the job will be reopened.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={onFlag}>Yes, flag inactivity</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </div>
  );
}
