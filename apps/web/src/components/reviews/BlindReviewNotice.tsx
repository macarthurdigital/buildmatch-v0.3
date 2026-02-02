import { Eye, EyeOff, Clock } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface BlindReviewNoticeProps {
  isSubmitted: boolean;
  isVisible: boolean;
  otherPartySubmitted?: boolean;
}

export default function BlindReviewNotice({ isSubmitted, isVisible, otherPartySubmitted }: BlindReviewNoticeProps) {
  if (isVisible) {
    return (
      <Alert className="bg-emerald-50 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800">
        <Eye className="h-4 w-4 text-emerald-600" />
        <AlertDescription className="text-emerald-700 dark:text-emerald-300">
          Both reviews are now visible. The other party can see your review.
        </AlertDescription>
      </Alert>
    );
  }

  if (isSubmitted && !otherPartySubmitted) {
    return (
      <Alert className="bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-800">
        <Clock className="h-4 w-4 text-amber-600" />
        <AlertDescription className="text-amber-700 dark:text-amber-300">
          Your review has been submitted. It will be revealed once the other party submits their review (or after 7 days).
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert className="bg-blue-50 border-blue-200 dark:bg-blue-950/20 dark:border-blue-800">
      <EyeOff className="h-4 w-4 text-blue-600" />
      <AlertDescription className="text-blue-700 dark:text-blue-300">
        Reviews are blind until both parties submit. Neither can see the other's review until both are complete.
      </AlertDescription>
    </Alert>
  );
}
