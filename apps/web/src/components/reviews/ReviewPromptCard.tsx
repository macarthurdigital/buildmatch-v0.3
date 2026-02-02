import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Star, CheckCircle, Clock, Eye, EyeOff } from 'lucide-react';

interface ReviewPromptCardProps {
  jobId: string;
  jobTitle: string;
  otherPartyName: string;
  userType: 'builder' | 'subcontractor';
  hasSubmittedReview: boolean;
  isReviewVisible: boolean;
  otherPartySubmitted?: boolean;
}

export default function ReviewPromptCard({
  jobId,
  jobTitle,
  otherPartyName,
  userType,
  hasSubmittedReview,
  isReviewVisible,
  otherPartySubmitted = false,
}: ReviewPromptCardProps) {
  const reviewsPath = userType === 'builder' ? '/builder/reviews' : '/subcontractor/reviews';

  if (hasSubmittedReview && isReviewVisible) {
    return (
      <Card className="border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
            <CheckCircle className="h-5 w-5" />
            Review Complete
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400">
            <Eye className="h-4 w-4" />
            <span>Both reviews are now visible</span>
          </div>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link href={reviewsPath as any}>View Reviews</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (hasSubmittedReview && !isReviewVisible) {
    return (
      <Card className="border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2 text-amber-700 dark:text-amber-400">
            <Clock className="h-5 w-5" />
            Waiting for {otherPartyName}'s Review
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400">
            <EyeOff className="h-4 w-4" />
            <span>Your review will be visible once they submit theirs (or in 7 days)</span>
          </div>
          <Button asChild variant="outline" size="sm" className="mt-3">
            <Link href={reviewsPath as any}>View Your Reviews</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-accent/50 bg-gradient-to-br from-accent/5 to-primary/5">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Star className="h-5 w-5 text-yellow-500 fill-yellow-500" />
          Leave a Review
        </CardTitle>
        <CardDescription>
          Share your experience working with {otherPartyName}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground mb-4">
          Rate across 4 categories. Reviews are hidden until both parties submit (blind review system).
        </p>
        <Button asChild className="w-full bg-accent hover:bg-accent/90">
          <Link href={reviewsPath as any}>
            <Star className="h-4 w-4 mr-2" />
            Leave Review Now
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
