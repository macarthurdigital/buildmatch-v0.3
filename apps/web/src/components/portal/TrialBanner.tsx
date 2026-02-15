import Link from 'next/link';
import { Clock, Sparkles, AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useBuilderSubscription } from '@/hooks/useBuilderSubscription';

export function TrialBanner() {
  const { status, loading } = useBuilderSubscription();

  if (loading || !status) return null;

  // Don't show for paid subscribers
  if (status.subscription_active) return null;

  const { trial_active, trial_expired, trial_days_remaining } = status;

  // Trial expired
  if (trial_expired) {
    return (
      <Alert className="border-amber-500/50 bg-amber-50 dark:bg-amber-900/20">
        <AlertTriangle className="h-4 w-4 text-amber-600" />
        <AlertDescription className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <span className="font-medium text-amber-800 dark:text-amber-200">Your 90-day trial has ended.</span>
            <span className="text-amber-700 dark:text-amber-300 ml-1">
              Your existing data is safe — subscribe to continue creating new jobs, diary entries, and invoices.
            </span>
          </div>
          <Link href="/builder/premium">
            <Button size="sm" className="whitespace-nowrap">
              <Sparkles className="h-4 w-4 mr-1" />
              Choose a Plan
            </Button>
          </Link>
        </AlertDescription>
      </Alert>
    );
  }

  // Active trial
  if (trial_active) {
    const urgentThreshold = 14;
    const isUrgent = trial_days_remaining <= urgentThreshold;

    return (
      <Alert className={isUrgent 
        ? "border-amber-500/50 bg-amber-50 dark:bg-amber-900/20" 
        : "border-sky-500/30 bg-sky-50 dark:bg-sky-900/20"
      }>
        <Clock className={`h-4 w-4 ${isUrgent ? 'text-amber-600' : 'text-sky-600'}`} />
        <AlertDescription className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <span className={isUrgent ? 'text-amber-800 dark:text-amber-200' : 'text-sky-800 dark:text-sky-200'}>
            <span className="font-medium">
              {trial_days_remaining} day{trial_days_remaining !== 1 ? 's' : ''} left
            </span>
            {' '}on your free trial — you have full access to all features.
            {isUrgent && ' Subscribe now to keep your workflow running.'}
          </span>
          <Link href="/builder/premium">
            <Button size="sm" variant={isUrgent ? 'default' : 'outline'} className="whitespace-nowrap">
              <Sparkles className="h-4 w-4 mr-1" />
              View Plans
            </Button>
          </Link>
        </AlertDescription>
      </Alert>
    );
  }

  return null;
}
