'use client'
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { useProfileRating } from '@/hooks/useProfileRating';
import { useBuilderDashboard } from '@/hooks/useBuilderDashboard';
import { useBuilderPaymentStatus } from '@/hooks/useBuilderPaymentStatus';
import { useBuilderSubscription } from '@/hooks/useBuilderSubscription';
import PortalLayout from '@/components/portal/PortalLayout';
import { OverduePaymentBanner } from '@/components/trust-safety/OverduePaymentBanner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Briefcase, FileText, Star, Clock, Plus, ArrowRight, AlertTriangle } from 'lucide-react';
import { TRADE_TYPE_LABELS } from '@/lib/types';
import { formatDistanceToNow } from 'date-fns';

export default function BuilderDashboard() {
  const { profile } = useAuth();
  const profileRating = useProfileRating(profile?.id);
  const { jobs, recentBids, pendingReviews, stats, loading } = useBuilderDashboard(profile?.id);
  const paymentStatus = useBuilderPaymentStatus(profile?.id);
  const { status: subscriptionStatus } = useBuilderSubscription();

  const isBlocked = paymentStatus.hasOverduePayments || (subscriptionStatus?.has_pending_reviews ?? false);

  return (
    <PortalLayout type="builder">
      <div className="space-y-6">
        {/* Overdue Payment Warning */}
        <OverduePaymentBanner 
          overdueTimeLogsCount={paymentStatus.overdueTimeLogsCount}
          overdueMilestonesCount={paymentStatus.overdueMilestonesCount}
        />

        {/* Pending Reviews Warning */}
        {subscriptionStatus?.has_pending_reviews && (
          <Alert className="border-yellow-500/50 bg-yellow-50 dark:bg-yellow-900/20">
            <AlertTriangle className="h-4 w-4 text-yellow-600" />
            <AlertDescription className="flex items-center justify-between">
              <span className="text-yellow-800 dark:text-yellow-200">
                You have completed jobs awaiting review. Leave a review to post new jobs or accept bids.
              </span>
              <Link href="/builder/reviews">
                <Button size="sm" variant="outline" className="border-yellow-500 text-yellow-700 hover:bg-yellow-100">
                  <Star className="h-4 w-4 mr-1" />
                  Leave Review
                </Button>
              </Link>
            </AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Welcome back, {profile?.full_name?.split(' ')[0]}</h1>
            <p className="text-muted-foreground">Here's what's happening with your jobs</p>
          </div>
          <Link href="/builder/post-job">
            <Button disabled={isBlocked}>
              <Plus className="h-4 w-4 mr-2" />
              Post a Job
            </Button>
          </Link>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="bg-gradient-to-br from-sky-100/80 to-sky-50/40 dark:from-sky-500/10 dark:to-sky-500/5">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-sky-200/60 dark:bg-sky-500/20 rounded-lg">
                  <Briefcase className="h-5 w-5 text-sky-600 dark:text-sky-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.activeJobs}</p>
                  <p className="text-sm text-muted-foreground">Active Jobs</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-amber-100/80 to-amber-50/40 dark:from-amber-500/10 dark:to-amber-500/5">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-200/60 dark:bg-amber-500/20 rounded-lg">
                  <FileText className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.totalBids}</p>
                  <p className="text-sm text-muted-foreground">Total Bids</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-emerald-100/80 to-emerald-50/40 dark:from-emerald-500/10 dark:to-emerald-500/5">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-emerald-200/60 dark:bg-emerald-500/20 rounded-lg">
                  <Clock className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.completedJobs}</p>
                  <p className="text-sm text-muted-foreground">Completed</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-violet-100/80 to-violet-50/40 dark:from-violet-500/10 dark:to-violet-500/5">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-violet-200/60 dark:bg-violet-500/20 rounded-lg">
                  <Star className="h-5 w-5 text-violet-600 dark:text-violet-400" />
                </div>
                <div>
                  <p className="text-2xl font-bold">
                    {profileRating.loading ? '...' : profileRating.totalReviews > 0 ? profileRating.avgRating.toFixed(1) : 'New'}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {profileRating.totalReviews > 0 ? `${profileRating.totalReviews} review${profileRating.totalReviews > 1 ? 's' : ''}` : 'Avg Rating'}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Recent Jobs */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div className="flex items-center gap-2">
                <CardTitle className="text-lg">Recent Jobs</CardTitle>
                {pendingReviews.length > 0 && (
                  <Badge variant="secondary" className="bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400">
                    <Star className="h-3 w-3 mr-1 fill-yellow-500 text-yellow-500" />
                    {pendingReviews.length} review{pendingReviews.length > 1 ? 's' : ''} pending
                  </Badge>
                )}
              </div>
              <Link href="/builder/jobs" className="text-sm text-primary hover:underline flex items-center gap-1">
                View all <ArrowRight className="h-3 w-3" />
              </Link>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
                  ))}
                </div>
              ) : jobs.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No jobs posted yet</p>
                  <Link href="/builder/post-job">
                    <Button variant="link" className="mt-2">Post your first job</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {jobs.map((job) => {
                    const needsReview = pendingReviews.some(pr => pr.job.id === job.id);
                    
                    return (
                      <div 
                        key={job.id}
                        className="p-3 rounded-lg border border-border hover:bg-secondary/50 transition-colors"
                      >
                        <Link 
                          href={`/builder/jobs/${job.id}`}
                          className="block"
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-medium text-foreground">{job.title}</p>
                              <p className="text-sm text-muted-foreground">
                                {TRADE_TYPE_LABELS[job.trade_type]} • {job.location}
                              </p>
                            </div>
                            <span className={`text-xs px-2 py-1 rounded-full ${
                              job.status === 'open' ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400' :
                              job.status === 'in_progress' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' :
                              job.status === 'completed' ? 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300' :
                              'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                            }`}>
                              {job.status.replace('_', ' ')}
                            </span>
                          </div>
                        </Link>
                        
                        {/* Review Now button for completed jobs */}
                        {job.status === 'completed' && needsReview && (
                          <div className="mt-3 pt-3 border-t border-border">
                            <Link href="/builder/reviews">
                              <Button size="sm" className="w-full bg-yellow-500 hover:bg-yellow-600 text-white">
                                <Star className="h-4 w-4 mr-1.5 fill-white" />
                                Review Now
                              </Button>
                            </Link>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Bids */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Recent Bids Received</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
                  ))}
                </div>
              ) : recentBids.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No bids received yet</p>
                  <p className="text-sm mt-1">Post a job to start receiving bids</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {recentBids.map((bid) => (
                    <div 
                      key={bid.id}
                      className="p-3 rounded-lg border border-border"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium text-foreground">${bid.amount.toLocaleString()}</p>
                          <p className="text-sm text-muted-foreground">
                            {bid.job?.title}
                          </p>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(bid.created_at), { addSuffix: true })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </PortalLayout>
  );
}
