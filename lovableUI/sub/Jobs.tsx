import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import PortalLayout from '@/components/portal/PortalLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MapPin, Calendar, Search, Filter, Building, Star, Eye, CheckCircle, Lock } from 'lucide-react';
import { Job, TradeType, TRADE_TYPE_LABELS, AUSTRALIAN_STATES } from '@/lib/types';
import { formatDistanceToNow } from 'date-fns';
import { logger } from '@/lib/logger';
import { fetchProfileRatings } from '@/hooks/useProfileRating';
import ProfileRatingBadge from '@/components/reviews/ProfileRatingBadge';

import SubcontractorSiteVisitsTab from '@/components/site-visits/SubcontractorSiteVisitsTab';

type JobWithBuilder = Job & {
  is_private?: boolean;
  street_name?: string | null;
  builder?: {
    id: string;
    full_name: string;
    company_name: string | null;
  };
};

interface SiteVisitInfo {
  job_id: string;
  status: string;
}

interface BidInfo {
  job_id: string;
  status: string;
}

export default function SubcontractorJobs() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<JobWithBuilder[]>([]);
  const [builderRatings, setBuilderRatings] = useState<Map<string, { avgRating: number; totalReviews: number }>>(new Map());
  const [siteVisits, setSiteVisits] = useState<Map<string, SiteVisitInfo>>(new Map());
  const [myBids, setMyBids] = useState<Map<string, BidInfo>>(new Map());
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [tradeFilter, setTradeFilter] = useState<string>('all');
  const [stateFilter, setStateFilter] = useState<string>('all');

  useEffect(() => {
    if (profile) {
      fetchJobs();
    }
  }, [profile, tradeFilter, stateFilter]);

  useEffect(() => {
    if (profile?.id) {
      fetchSiteVisits();
      fetchMyBids();
    }
  }, [profile?.id]);

  const fetchSiteVisits = async () => {
    if (!profile?.id) return;
    const { data } = await supabase
      .from('site_visit_requests')
      .select('job_id, status')
      .eq('subcontractor_id', profile.id)
      .order('created_at', { ascending: false });
    
    if (data) {
      const visitsMap = new Map<string, SiteVisitInfo>();
      // Priority: pending > accepted > rejected (show most relevant)
      const priority: Record<string, number> = { pending: 3, accepted: 2, rejected: 1 };
      data.forEach((visit: any) => {
        const existing = visitsMap.get(visit.job_id);
        if (!existing || (priority[visit.status] || 0) > (priority[existing.status] || 0)) {
          visitsMap.set(visit.job_id, { job_id: visit.job_id, status: visit.status });
        }
      });
      setSiteVisits(visitsMap);
    }
  };

  const fetchMyBids = async () => {
    if (!profile?.id) return;
    const { data } = await supabase
      .from('bids')
      .select('job_id, status')
      .eq('subcontractor_id', profile.id)
      .neq('status', 'withdrawn');
    
    if (data) {
      const bidsMap = new Map<string, BidInfo>();
      data.forEach((bid: any) => {
        bidsMap.set(bid.job_id, { job_id: bid.job_id, status: bid.status });
      });
      setMyBids(bidsMap);
    }
  };

  const fetchJobs = async () => {
    if (!profile) return;
    
    setLoading(true);
    try {
      // First get public jobs
      let query = supabase
        .from('jobs')
        .select('*, builder:profiles!jobs_builder_id_fkey(id, full_name, company_name)')
        .eq('status', 'open')
        .eq('is_private', false)
        .order('created_at', { ascending: false });

      if (tradeFilter !== 'all') {
        query = query.eq('trade_type', tradeFilter as TradeType);
      }
      if (stateFilter !== 'all') {
        query = query.eq('state', stateFilter);
      }

      const { data: publicJobs } = await query;
      
      // Get private jobs this subcontractor is invited to
      const { data: myInvites } = await supabase
        .from('job_invites')
        .select('job_id')
        .eq('subcontractor_id', profile.id);
      
      const invitedJobIds = myInvites?.map(i => i.job_id) || [];
      
      let privateJobs: any[] = [];
      if (invitedJobIds.length > 0) {
        let privateQuery = supabase
          .from('jobs')
          .select('*, builder:profiles!jobs_builder_id_fkey(id, full_name, company_name)')
          .eq('status', 'open')
          .eq('is_private', true)
          .in('id', invitedJobIds)
          .order('created_at', { ascending: false });

        if (tradeFilter !== 'all') {
          privateQuery = privateQuery.eq('trade_type', tradeFilter as TradeType);
        }
        if (stateFilter !== 'all') {
          privateQuery = privateQuery.eq('state', stateFilter);
        }

        const { data } = await privateQuery;
        privateJobs = data || [];
      }
      
      // Combine and sort by created_at
      const allJobs = [...(publicJobs || []), ...privateJobs].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      
      setJobs(allJobs as unknown as JobWithBuilder[]);
      
      // Fetch ratings for all builders
      const builderIds = [...new Set(allJobs.map((j: any) => j.builder_id))];
      const ratings = await fetchProfileRatings(builderIds);
      setBuilderRatings(ratings);
    } catch (error) {
      logger.error('Error fetching jobs:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredJobs = jobs.filter(job =>
    job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    job.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    job.location.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <PortalLayout type="subcontractor">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Browse Jobs</h1>
          <p className="text-muted-foreground">Find work that matches your trade</p>
        </div>

        <Tabs defaultValue="available" className="space-y-6">
          <TabsList>
            <TabsTrigger value="available">Available Jobs</TabsTrigger>
            <TabsTrigger value="site-visits">Site Visits</TabsTrigger>
          </TabsList>

          <TabsContent value="available" className="space-y-6">
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search jobs..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                  <Select value={tradeFilter} onValueChange={setTradeFilter}>
                    <SelectTrigger className="w-full md:w-48">
                      <Filter className="h-4 w-4 mr-2" />
                      <SelectValue placeholder="Trade Type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Trades</SelectItem>
                      {Object.entries(TRADE_TYPE_LABELS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={stateFilter} onValueChange={setStateFilter}>
                    <SelectTrigger className="w-full md:w-36">
                      <MapPin className="h-4 w-4 mr-2" />
                      <SelectValue placeholder="State" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All States</SelectItem>
                      {AUSTRALIAN_STATES.map(state => (
                        <SelectItem key={state} value={state}>{state}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {loading ? (
              <div className="grid gap-4">
                {[1, 2, 3, 4].map(i => (
                  <Card key={i}>
                    <CardContent className="pt-6">
                      <div className="h-24 bg-muted animate-pulse rounded-lg" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : filteredJobs.length === 0 ? (
              <Card>
                <CardContent className="pt-6">
                  <p className="text-center py-12 text-muted-foreground">
                    No jobs found matching your criteria
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-4">
                {filteredJobs.map(job => {
                  const siteVisit = siteVisits.get(job.id);
                  const myBid = myBids.get(job.id);
                  
                  return (
                  <Card key={job.id} className="hover:border-primary/50 transition-colors">
                    <CardContent className="pt-6">
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="space-y-2 flex-1">
                          <div className="flex items-start gap-3">
                            <div>
                              <Link 
                                to={`/subcontractor/jobs/${job.id}`}
                                className="text-lg font-semibold text-foreground hover:text-primary transition-colors"
                              >
                                {job.title}
                              </Link>
                              <div className="flex flex-wrap items-center gap-2 mt-1">
                                <Badge variant="secondary">{TRADE_TYPE_LABELS[job.trade_type]}</Badge>
                                {job.is_private && (
                                  <Badge 
                                    variant="outline"
                                    className="bg-purple-500/10 text-purple-600 border-purple-500/20"
                                  >
                                    <Lock className="h-3 w-3 mr-1" />
                                    Invite Only
                                  </Badge>
                                )}
                                {myBid && (
                                  <Badge 
                                    variant="outline"
                                    className={
                                      myBid.status === 'accepted' 
                                        ? 'bg-green-500/10 text-green-600 border-green-500/20' 
                                        : myBid.status === 'rejected'
                                        ? 'bg-destructive/10 text-destructive border-destructive/20'
                                        : 'bg-accent/10 text-accent border-accent/20'
                                    }
                                  >
                                    <CheckCircle className="h-3 w-3 mr-1" />
                                    Bid {myBid.status.charAt(0).toUpperCase() + myBid.status.slice(1)}
                                  </Badge>
                                )}
                                {siteVisit && (
                                  <Badge 
                                    variant="outline"
                                    className={
                                      siteVisit.status === 'accepted' 
                                        ? 'bg-green-500/10 text-green-600 border-green-500/20' 
                                        : siteVisit.status === 'rejected'
                                        ? 'bg-destructive/10 text-destructive border-destructive/20'
                                        : 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                                    }
                                  >
                                    <Eye className="h-3 w-3 mr-1" />
                                    Site Visit {siteVisit.status.charAt(0).toUpperCase() + siteVisit.status.slice(1)}
                                  </Badge>
                                )}
                                <span className="text-sm text-muted-foreground">
                                  Posted {formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}
                                </span>
                              </div>
                            </div>
                          </div>
                          <p className="text-muted-foreground line-clamp-2">{job.description}</p>
                          <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                            {job.builder && (
                              <span className="flex items-center gap-1">
                                <Building className="h-4 w-4" />
                                <button
                                  onClick={() => navigate(`/subcontractor/builder/${job.builder_id}`)}
                                  className="inline-flex items-center gap-2 cursor-pointer"
                                >
                                  <span className="hover:underline">
                                    {job.builder.full_name}
                                  </span>
                                  <ProfileRatingBadge
                                    avgRating={builderRatings.get(job.builder_id)?.avgRating || 0}
                                    totalReviews={builderRatings.get(job.builder_id)?.totalReviews || 0}
                                    size="sm"
                                    showCount={false}
                                    profileId={job.builder_id}
                                    profileName={job.builder.company_name || job.builder.full_name}
                                  />
                                </button>
                              </span>
                            )}
                            <span className="flex items-center gap-1">
                              <MapPin className="h-4 w-4" />
                              {[job.street_name, job.suburb, job.state].filter(Boolean).join(', ') || job.location}
                            </span>
                            {job.start_date && (
                              <span className="flex items-center gap-1">
                                <Calendar className="h-4 w-4" />
                                Starts {new Date(job.start_date).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex md:flex-col gap-2">
                          <Button asChild>
                            <Link to={`/subcontractor/jobs/${job.id}`}>View & Bid</Link>
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="site-visits">
            <SubcontractorSiteVisitsTab />
          </TabsContent>
        </Tabs>
      </div>
    </PortalLayout>
  );
}
