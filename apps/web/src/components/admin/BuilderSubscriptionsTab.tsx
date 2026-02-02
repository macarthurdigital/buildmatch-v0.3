import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { format } from 'date-fns';
import { Crown, TrendingUp, Clock, Briefcase } from 'lucide-react';
import { logger } from '@/lib/logger';

interface BuilderSubscriptionData {
  id: string;
  full_name: string;
  email: string;
  company_name: string | null;
  created_at: string;
  trial_started_at: string | null;
  // Subscription data
  subscription_id: string | null;
  plan_type: string;
  subscription_status: string | null;
  current_period_end: string | null;
  // Usage data
  job_count: number;
  monthly_volume: number;
  trial_days_remaining: number;
}

export default function BuilderSubscriptionsTab() {
  const [builders, setBuilders] = useState<BuilderSubscriptionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalBuilders: 0,
    starterCount: 0,
    proCount: 0,
    premiumCount: 0,
    totalMonthlyRevenue: 0
  });

  useEffect(() => {
    fetchBuilderSubscriptions();
  }, []);

  const fetchBuilderSubscriptions = async () => {
    try {
      // Fetch all builders with their subscriptions
      const { data: buildersData, error: buildersError } = await supabase
        .from('profiles')
        .select(`
          id,
          full_name,
          email,
          company_name,
          created_at,
          trial_started_at,
          subscriptions (
            id,
            plan_type,
            status,
            current_period_end
          )
        `)
        .eq('role', 'builder')
        .order('created_at', { ascending: false });

      if (buildersError) throw buildersError;

      // Fetch job counts and volumes for each builder
      const builderIds = buildersData?.map(b => b.id) || [];
      
      const { data: jobsData } = await supabase
        .from('jobs')
        .select('builder_id, id, status, updated_at')
        .in('builder_id', builderIds);

      const { data: bidsData } = await supabase
        .from('bids')
        .select('job_id, amount, status')
        .eq('status', 'accepted');

      // Calculate usage per builder
      const now = new Date();
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

      const processedBuilders: BuilderSubscriptionData[] = (buildersData || []).map(builder => {
        const subscription = Array.isArray(builder.subscriptions) 
          ? builder.subscriptions[0] 
          : builder.subscriptions;
        
        // Count total jobs
        const builderJobs = jobsData?.filter(j => j.builder_id === builder.id) || [];
        const jobCount = builderJobs.length;

        // Calculate monthly volume (completed jobs in last 30 days)
        const completedJobIds = builderJobs
          .filter(j => j.status === 'completed' && new Date(j.updated_at) >= thirtyDaysAgo)
          .map(j => j.id);
        
        const monthlyVolume = bidsData
          ?.filter(b => completedJobIds.includes(b.job_id))
          .reduce((sum, b) => sum + b.amount, 0) || 0;

        // Calculate trial days remaining
        const trialStart = builder.trial_started_at ? new Date(builder.trial_started_at) : new Date(builder.created_at);
        const daysSinceTrialStart = Math.floor((now.getTime() - trialStart.getTime()) / (1000 * 60 * 60 * 24));
        const trialDaysRemaining = Math.max(0, 90 - daysSinceTrialStart);

        // Determine plan type
        let planType = 'starter';
        if (subscription?.status === 'active' && subscription?.current_period_end && new Date(subscription.current_period_end) > now) {
          planType = subscription.plan_type || 'premium';
        }

        return {
          id: builder.id,
          full_name: builder.full_name,
          email: builder.email,
          company_name: builder.company_name,
          created_at: builder.created_at,
          trial_started_at: builder.trial_started_at,
          subscription_id: subscription?.id || null,
          plan_type: planType,
          subscription_status: subscription?.status || null,
          current_period_end: subscription?.current_period_end || null,
          job_count: jobCount,
          monthly_volume: monthlyVolume,
          trial_days_remaining: trialDaysRemaining
        };
      });

      setBuilders(processedBuilders);

      // Calculate stats
      const starterCount = processedBuilders.filter(b => b.plan_type === 'starter').length;
      const proCount = processedBuilders.filter(b => b.plan_type === 'pro').length;
      const premiumCount = processedBuilders.filter(b => b.plan_type === 'premium').length;
      const totalMonthlyRevenue = (proCount * 99) + (premiumCount * 250);

      setStats({
        totalBuilders: processedBuilders.length,
        starterCount,
        proCount,
        premiumCount,
        totalMonthlyRevenue
      });

    } catch (error) {
      logger.error('Error fetching builder subscriptions:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTierBadge = (planType: string) => {
    switch (planType) {
      case 'premium':
        return <Badge className="bg-amber-500 hover:bg-amber-600"><Crown className="h-3 w-3 mr-1" />Premium</Badge>;
      case 'pro':
        return <Badge className="bg-primary"><TrendingUp className="h-3 w-3 mr-1" />Pro</Badge>;
      default:
        return <Badge variant="secondary">Starter</Badge>;
    }
  };

  const getUsageStatus = (builder: BuilderSubscriptionData) => {
    if (builder.plan_type === 'premium') return { status: 'Unlimited', color: 'text-green-600' };
    
    if (builder.plan_type === 'pro') {
      if (builder.monthly_volume >= 150000) return { status: 'Upgrade Required', color: 'text-destructive' };
      const volumePercent = (builder.monthly_volume / 150000) * 100;
      if (volumePercent >= 80) return { status: 'Near Limit', color: 'text-amber-600' };
      return { status: 'Good', color: 'text-green-600' };
    }

    // Starter
    if (builder.job_count >= 3) return { status: 'Job Limit Reached', color: 'text-destructive' };
    if (builder.trial_days_remaining <= 0) return { status: 'Trial Expired', color: 'text-destructive' };
    if (builder.trial_days_remaining <= 14) return { status: 'Trial Ending Soon', color: 'text-amber-600' };
    return { status: 'Active Trial', color: 'text-green-600' };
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
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Builders</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalBuilders}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Starter (Free)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.starterCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pro ($99/mo)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">{stats.proCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Premium ($250/mo)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-500">{stats.premiumCount}</div>
          </CardContent>
        </Card>
        <Card className="bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Monthly Revenue</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-primary">${stats.totalMonthlyRevenue.toLocaleString()}</div>
          </CardContent>
        </Card>
      </div>

      {/* Builders Table */}
      <Card>
        <CardHeader>
          <CardTitle>Builder Subscriptions & Usage</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Builder</TableHead>
                  <TableHead>Company</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Jobs Posted</TableHead>
                  <TableHead>Monthly Volume</TableHead>
                  <TableHead>Trial Days</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Expires</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {builders.map(builder => {
                  const usageStatus = getUsageStatus(builder);
                  return (
                    <TableRow key={builder.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{builder.full_name}</p>
                          <p className="text-xs text-muted-foreground">{builder.email}</p>
                        </div>
                      </TableCell>
                      <TableCell>{builder.company_name || '-'}</TableCell>
                      <TableCell>{getTierBadge(builder.plan_type)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Briefcase className="h-4 w-4 text-muted-foreground" />
                          <span>{builder.job_count}</span>
                          {builder.plan_type === 'starter' && (
                            <span className="text-xs text-muted-foreground">/ 3</span>
                          )}
                        </div>
                        {builder.plan_type === 'starter' && builder.job_count > 0 && (
                          <Progress value={(builder.job_count / 3) * 100} className="h-1 mt-1" />
                        )}
                      </TableCell>
                      <TableCell>
                        <div>
                          <span className="font-medium">${builder.monthly_volume.toLocaleString()}</span>
                          {builder.plan_type === 'pro' && (
                            <>
                              <span className="text-xs text-muted-foreground"> / $150k</span>
                              <Progress value={(builder.monthly_volume / 150000) * 100} className="h-1 mt-1" />
                            </>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {builder.plan_type === 'starter' ? (
                          <div className="flex items-center gap-1">
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            <span className={builder.trial_days_remaining <= 14 ? 'text-amber-600' : ''}>
                              {builder.trial_days_remaining} days
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">N/A</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className={usageStatus.color}>{usageStatus.status}</span>
                      </TableCell>
                      <TableCell>
                        {builder.current_period_end ? (
                          format(new Date(builder.current_period_end), 'dd MMM yyyy')
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {builders.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                      No builders found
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
