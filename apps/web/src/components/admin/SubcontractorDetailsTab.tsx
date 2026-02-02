import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { format } from 'date-fns';
import { Star, Crown, Shield, AlertTriangle, CheckCircle } from 'lucide-react';
import { logger } from '@/lib/logger';

interface SubcontractorData {
  id: string;
  profile_id: string;
  full_name: string;
  email: string;
  company_name: string | null;
  phone: string | null;
  trades: string[];
  years_experience: number | null;
  insurance_provider: string | null;
  insurance_expiry: string | null;
  license_number: string | null;
  application_status: string;
  created_at: string;
  // Subscription
  has_premium: boolean;
  subscription_status: string | null;
  // Stats
  total_bids: number;
  accepted_bids: number;
  win_rate: number;
  avg_rating: number;
  total_reviews: number;
  jobs_completed: number;
}

export default function SubcontractorDetailsTab() {
  const [subcontractors, setSubcontractors] = useState<SubcontractorData[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalSubs: 0,
    approvedCount: 0,
    premiumCount: 0,
    avgWinRate: 0,
    expiredInsurance: 0
  });

  useEffect(() => {
    fetchSubcontractorDetails();
  }, []);

  const fetchSubcontractorDetails = async () => {
    try {
      // Fetch all subcontractor profiles with details
      const { data: subsData, error: subsError } = await supabase
        .from('subcontractor_profiles')
        .select(`
          *,
          profile:profiles!subcontractor_profiles_profile_id_fkey (
            id,
            full_name,
            email,
            phone,
            company_name
          )
        `)
        .eq('application_status', 'approved')
        .order('created_at', { ascending: false });

      if (subsError) throw subsError;

      // Get profile IDs for subscription lookup
      const profileIds = subsData?.map(s => s.profile_id) || [];

      // Fetch subscriptions
      const { data: subscriptionsData } = await supabase
        .from('subscriptions')
        .select('profile_id, plan_type, status, current_period_end')
        .in('profile_id', profileIds)
        .eq('status', 'active');

      // Fetch bids for each subcontractor
      const { data: bidsData } = await supabase
        .from('bids')
        .select('subcontractor_id, status, job_id')
        .in('subcontractor_id', profileIds);

      // Fetch reviews for each subcontractor
      const { data: reviewsData } = await supabase
        .from('reviews')
        .select('reviewee_id, rating')
        .in('reviewee_id', profileIds);

      // Fetch completed jobs
      const acceptedBidJobIds = bidsData?.filter(b => b.status === 'accepted').map(b => b.job_id) || [];
      const { data: completedJobsData } = await supabase
        .from('jobs')
        .select('id')
        .in('id', acceptedBidJobIds)
        .eq('status', 'completed');

      const completedJobIds = new Set(completedJobsData?.map(j => j.id) || []);
      const now = new Date();

      // Process subcontractors
      const processedSubs: SubcontractorData[] = (subsData || []).map(sub => {
        const profile = sub.profile as any;
        
        // Subscription
        const subscription = subscriptionsData?.find(s => 
          s.profile_id === sub.profile_id && 
          new Date(s.current_period_end) > now
        );
        
        // Bids
        const subBids = bidsData?.filter(b => b.subcontractor_id === sub.profile_id) || [];
        const totalBids = subBids.length;
        const acceptedBids = subBids.filter(b => b.status === 'accepted').length;
        const winRate = totalBids > 0 ? (acceptedBids / totalBids) * 100 : 0;

        // Completed jobs
        const jobsCompleted = subBids
          .filter(b => b.status === 'accepted' && completedJobIds.has(b.job_id))
          .length;

        // Reviews
        const subReviews = reviewsData?.filter(r => r.reviewee_id === sub.profile_id) || [];
        const avgRating = subReviews.length > 0 
          ? subReviews.reduce((sum, r) => sum + r.rating, 0) / subReviews.length 
          : 0;

        return {
          id: sub.id,
          profile_id: sub.profile_id,
          full_name: profile?.full_name || 'Unknown',
          email: profile?.email || 'Unknown',
          company_name: profile?.company_name,
          phone: profile?.phone,
          trades: sub.trades || [],
          years_experience: sub.years_experience,
          insurance_provider: sub.insurance_provider,
          insurance_expiry: sub.insurance_expiry,
          license_number: sub.license_number,
          application_status: sub.application_status,
          created_at: sub.created_at,
          has_premium: subscription?.plan_type === 'premium',
          subscription_status: subscription?.status || null,
          total_bids: totalBids,
          accepted_bids: acceptedBids,
          win_rate: winRate,
          avg_rating: avgRating,
          total_reviews: subReviews.length,
          jobs_completed: jobsCompleted
        };
      });

      setSubcontractors(processedSubs);

      // Calculate stats
      const premiumCount = processedSubs.filter(s => s.has_premium).length;
      const avgWinRate = processedSubs.length > 0
        ? processedSubs.reduce((sum, s) => sum + s.win_rate, 0) / processedSubs.length
        : 0;
      const expiredInsurance = processedSubs.filter(s => 
        s.insurance_expiry && new Date(s.insurance_expiry) < now
      ).length;

      setStats({
        totalSubs: processedSubs.length,
        approvedCount: processedSubs.filter(s => s.application_status === 'approved').length,
        premiumCount,
        avgWinRate,
        expiredInsurance
      });

    } catch (error) {
      logger.error('Error fetching subcontractor details:', error);
    } finally {
      setLoading(false);
    }
  };

  const getInsuranceStatus = (expiry: string | null) => {
    if (!expiry) return { status: 'Not Set', color: 'text-muted-foreground', icon: null };
    const expiryDate = new Date(expiry);
    const now = new Date();
    const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    if (expiryDate < now) {
      return { status: 'Expired', color: 'text-destructive', icon: <AlertTriangle className="h-4 w-4" /> };
    }
    if (expiryDate < thirtyDaysFromNow) {
      return { status: 'Expiring Soon', color: 'text-amber-600', icon: <AlertTriangle className="h-4 w-4" /> };
    }
    return { status: 'Valid', color: 'text-green-600', icon: <CheckCircle className="h-4 w-4" /> };
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="py-8">
          <div className="flex justify-center">
            <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Approved Subs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.approvedCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Premium Subs</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500">{stats.premiumCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Avg Win Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.avgWinRate.toFixed(1)}%</div>
          </CardContent>
        </Card>
        <Card className={stats.expiredInsurance > 0 ? 'border-destructive' : ''}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Expired Insurance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${stats.expiredInsurance > 0 ? 'text-destructive' : ''}`}>
              {stats.expiredInsurance}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Sub Revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">${(stats.premiumCount * 29).toLocaleString()}/mo</div>
          </CardContent>
        </Card>
      </div>

      {/* Subcontractors Table */}
      <Card>
        <CardHeader>
          <CardTitle>Approved Subcontractors</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subcontractor</TableHead>
                  <TableHead>Trades</TableHead>
                  <TableHead>Experience</TableHead>
                  <TableHead>Bids (Won)</TableHead>
                  <TableHead>Win Rate</TableHead>
                  <TableHead>Rating</TableHead>
                  <TableHead>Jobs Done</TableHead>
                  <TableHead>Insurance</TableHead>
                  <TableHead>Premium</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subcontractors.map(sub => {
                  const insuranceStatus = getInsuranceStatus(sub.insurance_expiry);
                  return (
                    <TableRow key={sub.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{sub.full_name}</p>
                          <p className="text-xs text-muted-foreground">{sub.company_name || sub.email}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1 max-w-[150px]">
                          {sub.trades.slice(0, 2).map(trade => (
                            <Badge key={trade} variant="outline" className="text-xs capitalize">
                              {trade.replace('_', ' ')}
                            </Badge>
                          ))}
                          {sub.trades.length > 2 && (
                            <Badge variant="secondary" className="text-xs">
                              +{sub.trades.length - 2}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {sub.years_experience ? `${sub.years_experience} yrs` : '-'}
                      </TableCell>
                      <TableCell>
                        {sub.total_bids} ({sub.accepted_bids})
                      </TableCell>
                      <TableCell>
                        <span className={sub.win_rate >= 30 ? 'text-green-600' : sub.win_rate >= 15 ? 'text-amber-600' : ''}>
                          {sub.win_rate.toFixed(0)}%
                        </span>
                      </TableCell>
                      <TableCell>
                        {sub.total_reviews > 0 ? (
                          <div className="flex items-center gap-1">
                            <Star className="h-4 w-4 text-amber-500 fill-amber-500" />
                            <span>{sub.avg_rating.toFixed(1)}</span>
                            <span className="text-xs text-muted-foreground">({sub.total_reviews})</span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>{sub.jobs_completed}</TableCell>
                      <TableCell>
                        <div className={`flex items-center gap-1 ${insuranceStatus.color}`}>
                          {insuranceStatus.icon}
                          <span className="text-xs">{insuranceStatus.status}</span>
                        </div>
                        {sub.insurance_expiry && (
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(sub.insurance_expiry), 'dd MMM yy')}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        {sub.has_premium ? (
                          <Badge className="bg-amber-500 hover:bg-amber-600">
                            <Crown className="h-3 w-3 mr-1" />
                            Premium
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Free</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {subcontractors.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                      No approved subcontractors found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
