'use client'
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import PortalLayout from '@/components/portal/PortalLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Star, User, Clock, Eye, EyeOff } from 'lucide-react';
import { type Review, type Job, type Bid, type PublicProfile, SUBCONTRACTOR_REVIEW_CATEGORIES, type SubcontractorReviewCategory } from '@/lib/types';
import { formatDistanceToNow } from 'date-fns';
import { logger } from '@/lib/logger';
import CategoryRating from '@/components/reviews/CategoryRating';
import BlindReviewNotice from '@/components/reviews/BlindReviewNotice';

type ReviewWithDetails = Review & { job?: Job; reviewee?: PublicProfile };
type CompletedJob = Job & { accepted_bid: (Omit<Bid, 'subcontractor'> & { subcontractor: PublicProfile })[] };

export default function BuilderReviews() {
  const { profile } = useAuth();
  const [reviews, setReviews] = useState<ReviewWithDetails[]>([]);
  const [pendingReviews, setPendingReviews] = useState<CompletedJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState<CompletedJob | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  
  // Category ratings state - now supports half-star increments
  const [categoryRatings, setCategoryRatings] = useState<Record<SubcontractorReviewCategory, number>>({
    job_quality: 0,
    cleanliness: 0,
    reliability_timeliness: 0,
    communication: 0,
  });
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);

  useEffect(() => {
    if (profile) fetchData();
  }, [profile]);

  const fetchData = async () => {
    if (!profile) return;
    try {
      // Fetch reviews given by this builder
      const { data: reviewsData } = await supabase
        .from('reviews')
        .select('*, job:jobs(*), reviewee:profiles!reviews_reviewee_id_fkey(id, full_name, company_name, role)')
        .eq('reviewer_id', profile.id)
        .order('created_at', { ascending: false });

      if (reviewsData) setReviews(reviewsData as unknown as ReviewWithDetails[]);

      // Fetch completed jobs that have at least one paid milestone (payment completed)
      const { data: jobsData } = await supabase
        .from('jobs')
        .select('*, accepted_bid:bids!inner(*, subcontractor:profiles!bids_subcontractor_id_fkey(id, full_name, company_name, role))')
        .eq('builder_id', profile.id)
        .eq('status', 'completed')
        .eq('bids.status', 'accepted');

      if (jobsData && reviewsData) {
        // Filter out jobs that already have reviews from this builder
        const reviewedJobIds = reviewsData.map(r => r.job_id);
        const pending = (jobsData as unknown as CompletedJob[]).filter(job => !reviewedJobIds.includes(job.id));
        setPendingReviews(pending);
      }
    } catch (error) {
      logger.error('Error fetching reviews:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitReview = async () => {
    if (!profile || !selectedJob) return;
    setSubmitting(true);

    const subcontractor = selectedJob.accepted_bid[0]?.subcontractor;
    if (!subcontractor) return;

    // Calculate overall rating as average of category ratings (rounded to nearest 0.5)
    const avgRating = Object.values(categoryRatings).reduce((a, b) => a + b, 0) / Object.values(categoryRatings).length;
    const overallRating = Math.round(avgRating * 2) / 2; // Round to nearest 0.5

    try {
      // Insert the review with reveal_at set to 7 days from now
      const revealAt = new Date();
      revealAt.setDate(revealAt.getDate() + 7);

      const { data: review, error: reviewError } = await supabase.from('reviews').insert({
        job_id: selectedJob.id,
        reviewer_id: profile.id,
        reviewee_id: subcontractor.id,
        rating: overallRating,
        overall_rating: overallRating,
        comment: comment || null,
        reveal_at: revealAt.toISOString(),
      }).select('id').single();

      if (reviewError) throw reviewError;

      // Insert category ratings
      const categoryInserts = Object.entries(categoryRatings).map(([category, rating]) => ({
        review_id: review.id,
        category,
        rating,
      }));

      const { error: categoryError } = await supabase.from('review_categories').insert(categoryInserts);
      if (categoryError) throw categoryError;

      toast({ title: 'Success', description: 'Review submitted successfully. It will be visible once the subcontractor also submits their review.' });
      setSelectedJob(null);
      setCategoryRatings({
        job_quality: 0,
        cleanliness: 0,
        reliability_timeliness: 0,
        communication: 0,
      });
      setComment('');
      fetchData();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCategoryChange = (category: SubcontractorReviewCategory, rating: number) => {
    setCategoryRatings(prev => ({ ...prev, [category]: rating }));
  };

  // Calculate overall rating rounded to nearest 0.5
  const avgRating = Object.values(categoryRatings).reduce((a, b) => a + b, 0) / Object.values(categoryRatings).length;
  const overallRating = Math.round(avgRating * 2) / 2;

  return (
    <PortalLayout type="builder">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Reviews</h1>
          <p className="text-muted-foreground">Rate subcontractors for completed jobs</p>
        </div>

        {pendingReviews.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Clock className="h-5 w-5 text-accent" />
                Pending Reviews
              </CardTitle>
            </CardHeader>
            <CardContent>
              <BlindReviewNotice isSubmitted={false} isVisible={false} />
              <div className="space-y-3 mt-4">
                {pendingReviews.map(job => {
                  const subcontractor = job.accepted_bid[0]?.subcontractor;
                  return (
                    <div key={job.id} className="flex items-center justify-between p-3 border rounded-lg bg-card">
                      <div>
                        <p className="font-medium">{job.title}</p>
                        <p className="text-sm text-muted-foreground">
                          Completed by {subcontractor?.full_name}
                        </p>
                      </div>
                      <Button size="sm" onClick={() => setSelectedJob(job)}>
                        Leave Review
                      </Button>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {selectedJob && (
          <Card className="border-accent/30">
            <CardHeader>
              <CardTitle>Review for {selectedJob.title}</CardTitle>
              <p className="text-sm text-muted-foreground">
                Rate {selectedJob.accepted_bid[0]?.subcontractor?.full_name} across 4 categories
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              <BlindReviewNotice isSubmitted={false} isVisible={false} />
              
              {/* Category Ratings */}
              <div className="space-y-4 p-4 bg-muted/30 rounded-lg">
                <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wide">Category Ratings</h4>
                {(Object.entries(SUBCONTRACTOR_REVIEW_CATEGORIES) as [SubcontractorReviewCategory, { label: string; description: string }][]).map(
                  ([category, config]) => (
                    <CategoryRating
                      key={category}
                      category={category}
                      label={config.label}
                      description={config.description}
                      rating={categoryRatings[category]}
                      onChange={(rating) => handleCategoryChange(category, rating)}
                    />
                  )
                )}
              </div>

              {/* Overall Rating Display */}
              <div className="flex items-center justify-between p-4 bg-accent/10 rounded-lg">
                <div>
                  <p className="font-medium">Overall Rating</p>
                  <p className="text-sm text-muted-foreground">Calculated from category ratings</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const isFull = overallRating >= star;
                      const isHalf = !isFull && overallRating >= star - 0.5;
                      return (
                        <div key={star} className="relative">
                          {isHalf ? (
                            <div className="relative">
                              <Star className="h-6 w-6 text-muted-foreground/40" />
                              <div className="absolute inset-0 overflow-hidden w-1/2">
                                <Star className="h-6 w-6 fill-yellow-400 text-yellow-400" />
                              </div>
                            </div>
                          ) : (
                            <Star
                              className={`h-6 w-6 ${isFull ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground/40'}`}
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <span className="text-xl font-bold">{overallRating.toFixed(1)}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="comment">Additional Comments (optional)</Label>
                <Textarea
                  id="comment"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your experience working with this subcontractor..."
                  rows={4}
                />
              </div>
              
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setSelectedJob(null)}>Cancel</Button>
                <Button onClick={() => setShowConfirmDialog(true)} disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Review'}
                </Button>
              </div>

              <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Submit Review?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Are you sure you want to submit this review? Once submitted, reviews cannot be edited. 
                      Your overall rating will be {overallRating.toFixed(1)} stars.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={() => { setShowConfirmDialog(false); handleSubmitReview(); }}>
                      Confirm Submission
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Your Reviews</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />)}
              </div>
            ) : reviews.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">No reviews yet</p>
            ) : (
              <div className="space-y-4">
                {reviews.map(review => (
                  <div key={review.id} className="p-4 border rounded-lg">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-secondary rounded-full flex items-center justify-center">
                          <User className="h-5 w-5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="font-medium">{review.reviewee?.full_name}</p>
                          <p className="text-sm text-muted-foreground">{review.job?.title}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {review.is_visible ? (
                          <Eye className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        )}
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map(star => (
                            <Star
                              key={star}
                              className={`h-4 w-4 ${star <= review.rating ? 'fill-yellow-400 text-yellow-400' : 'text-muted-foreground'}`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                    {!review.is_visible && (
                      <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
                        Hidden until both parties submit reviews
                      </p>
                    )}
                    {review.is_visible && review.comment && (
                      <p className="mt-3 text-muted-foreground">{review.comment}</p>
                    )}
                    <p className="mt-2 text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(review.created_at), { addSuffix: true })}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PortalLayout>
  );
}
