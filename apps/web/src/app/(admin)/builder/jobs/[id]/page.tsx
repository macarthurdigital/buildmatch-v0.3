'use client'
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useStartConversation } from '@/hooks/useChat';
import PortalLayout from '@/components/portal/PortalLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { MapPin, Calendar, Clock, Shield, ArrowLeft, User, Star, Check, X, CreditCard, MessageSquare, FileEdit, CheckCircle, XCircle } from 'lucide-react';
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
import { type Job, type Bid, type Profile, type SubcontractorProfile, TRADE_TYPE_LABELS, type Review } from '@/lib/types';
import ReviewPromptCard from '@/components/reviews/ReviewPromptCard';
import ProfileRatingBadge from '@/components/reviews/ProfileRatingBadge';
import SubcontractorProfileDialog from '@/components/profile/SubcontractorProfileDialog';
import { format, formatDistanceToNow } from 'date-fns';
import { logger } from '@/lib/logger';
import { createNotification, getUserIdFromProfileId } from '@/lib/notifications';
import MilestoneSetupDialog, { type Milestone } from '@/components/milestones/MilestoneSetupDialog';
import MilestoneList, { type JobMilestone } from '@/components/milestones/MilestoneList';
import ProposedMilestonesList, { type BidMilestone } from '@/components/milestones/ProposedMilestonesList';
import BuilderSiteVisitCard from '@/components/site-visits/BuilderSiteVisitCard';
import { type SiteVisitRequest } from '@/components/site-visits/SiteVisitStatus';
import TimeLogList, { type TimeLog } from '@/components/time-tracking/TimeLogList';
import { calculateGST, formatCurrency } from '@/lib/gst';
import { GSTBreakdownDisplay, GSTRegistrationBadge } from '@/components/gst-breakdown';
import { fetchProfileRatings } from '@/hooks/useProfileRating';
import { TrustSafetyActions } from '@/components/trust-safety/TrustSafetyActions';
import { EscalationBanner } from '@/components/trust-safety/EscalationBanner';
import VariationRequestDialog from '@/components/variations/VariationRequestDialog';
import VariationList, { type JobVariation } from '@/components/variations/VariationList';
import VariationSummary from '@/components/variations/VariationSummary';

type BidWithSubcontractor = Bid & { 
  subcontractor: Profile & { subcontractor_profile?: (SubcontractorProfile & { is_gst_registered?: boolean })[] };
  pricing_type?: string;
  hourly_rate?: number;
  estimated_hours?: number;
  is_gst_inclusive?: boolean;
  bid_milestones?: BidMilestone[];
};

type SiteVisitWithSubcontractor = SiteVisitRequest & {
  subcontractor?: {
    id: string;
    full_name: string;
    company_name: string | null;
  };
};

export default function BuilderJobDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { profile } = useAuth();
  const [job, setJob] = useState<Job | null>(null);
  const [bids, setBids] = useState<BidWithSubcontractor[]>([]);
  const [milestones, setMilestones] = useState<JobMilestone[]>([]);
  const [siteVisits, setSiteVisits] = useState<SiteVisitWithSubcontractor[]>([]);
  const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);
  const [completionRequest, setCompletionRequest] = useState<any | null>(null);
  const [approvingCompletion, setApprovingCompletion] = useState(false);
  const [subcontractorRatings, setSubcontractorRatings] = useState<Map<string, { avgRating: number; totalReviews: number }>>(new Map());
  const [loading, setLoading] = useState(true);
  const [milestoneDialogOpen, setMilestoneDialogOpen] = useState(false);
  const [selectedBid, setSelectedBid] = useState<BidWithSubcontractor | null>(null);
  const [processingMilestone, setProcessingMilestone] = useState(false);
  const [processingSiteVisit, setProcessingSiteVisit] = useState(false);
  const [processingTimeLog, setProcessingTimeLog] = useState(false);
  const [myReview, setMyReview] = useState<Review | null>(null);
  const [otherReview, setOtherReview] = useState<Review | null>(null);
  const [variations, setVariations] = useState<JobVariation[]>([]);
  const [variationDialogOpen, setVariationDialogOpen] = useState(false);

  useEffect(() => {
    if (id && profile) fetchJobDetails();
  }, [id, profile]);

  const fetchJobDetails = async () => {
    if (!id) return;
    try {
      const { data: jobData } = await supabase
        .from('jobs')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (jobData) setJob(jobData as Job);

      // SECURITY: Only select public-safe fields from subcontractor profiles
      // Do NOT select: email, phone, abn, referred_by (sensitive fields)
      const { data: bidsData } = await supabase
        .from('bids')
        .select('*, subcontractor:profiles!bids_subcontractor_id_fkey(id, full_name, company_name, role, subcontractor_profile:subcontractor_profiles(id, trades, years_experience, hourly_rate, bio, service_areas, is_gst_registered)), bid_milestones(*)')
        .eq('job_id', id)
        .order('created_at', { ascending: false });

      if (bidsData) {
        setBids(bidsData as unknown as BidWithSubcontractor[]);
        
        // Fetch ratings for all subcontractors
        const subcontractorIds = bidsData.map((b: any) => b.subcontractor_id);
        const ratings = await fetchProfileRatings(subcontractorIds);
        setSubcontractorRatings(ratings);
      }

      // Fetch milestones
      const { data: milestonesData } = await supabase
        .from('job_milestones')
        .select('*')
        .eq('job_id', id)
        .order('order_index', { ascending: true });

      if (milestonesData) setMilestones(milestonesData as JobMilestone[]);

      // Fetch site visit requests
      const { data: visitsData } = await supabase
        .from('site_visit_requests')
        .select('*, subcontractor:profiles!site_visit_requests_subcontractor_id_fkey(id, full_name, company_name)')
        .eq('job_id', id)
        .order('created_at', { ascending: false });

      if (visitsData) setSiteVisits(visitsData as unknown as SiteVisitWithSubcontractor[]);

      // Fetch time logs for hourly jobs
      const { data: timeLogsData } = await supabase
        .from('time_logs')
        .select('*')
        .eq('job_id', id)
        .order('work_date', { ascending: false });

      if (timeLogsData) setTimeLogs(timeLogsData as TimeLog[]);

      // Fetch hourly job completion request (if any)
      const { data: completionData } = await supabase
        .from('job_completion_requests')
        .select('*')
        .eq('job_id', id)
        .maybeSingle();
      setCompletionRequest(completionData || null);

      // Fetch reviews for this job
      if (profile) {
        const { data: reviewsData } = await supabase
          .from('reviews')
          .select('*')
          .eq('job_id', id);

        if (reviewsData) {
          const mine = reviewsData.find(r => r.reviewer_id === profile.id);
          const other = reviewsData.find(r => r.reviewee_id === profile.id);
          setMyReview(mine as Review || null);
          setOtherReview(other as Review || null);
        }
      }

      // Fetch variations for this job
      const { data: variationsData } = await supabase
        .from('job_variations')
        .select('*, requester:profiles!job_variations_requested_by_fkey(full_name, company_name), milestone:job_milestones!job_variations_milestone_id_fkey(id, title, amount)')
        .eq('job_id', id)
        .order('created_at', { ascending: false });

      if (variationsData) setVariations(variationsData as JobVariation[]);
    } catch (error) {
      logger.error('Error fetching job:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAcceptBid = async (bid: BidWithSubcontractor) => {
    // For hourly bids, accept directly without milestone setup
    if (bid.pricing_type === 'hourly') {
      try {
        const { data, error } = await supabase.rpc('accept_bid', {
          _bid_id: bid.id,
          _job_id: id
        });

        if (error) throw error;
        
        const result = data as { success: boolean; error?: string };
        if (!result.success) {
          throw new Error(result.error || 'Failed to accept bid');
        }

        // Notify subcontractor their bid was accepted
        const subUserId = await getUserIdFromProfileId(bid.subcontractor_id);
        if (subUserId && job) {
          await createNotification({
            userId: subUserId,
            type: 'bid_accepted',
            title: 'Bid Accepted! 🎉',
            message: `Your hourly bid for "${job.title}" has been accepted. You can now log your timesheets.`,
            link: `/subcontractor/jobs/${id}`,
            jobId: id,
          });
        }

        toast({ 
          title: 'Bid Accepted',
          description: `Hourly contract started at $${bid.hourly_rate}/hr. The subcontractor can now log timesheets.`
        });
        
        fetchJobDetails();
      } catch (error: any) {
        logger.error('Error accepting hourly bid:', error);
        toast({ title: 'Error', description: error.message || 'Something went wrong', variant: 'destructive' });
      }
    } else {
      // For fixed-price bids, open milestone setup dialog
      setSelectedBid(bid);
      setMilestoneDialogOpen(true);
    }
  };

  const handleCreateMilestones = async (milestonesToCreate: Milestone[]) => {
    if (!selectedBid || !id) return;

    try {
      // First accept the bid
      const { data, error } = await supabase.rpc('accept_bid', {
        _bid_id: selectedBid.id,
        _job_id: id
      });

      if (error) throw error;
      
      const result = data as { success: boolean; error?: string };
      if (!result.success) {
        throw new Error(result.error || 'Failed to accept bid');
      }

      // Use proposed milestones from bid if available, otherwise use dialog milestones
      const proposedMilestones = selectedBid.bid_milestones || [];
      const finalMilestones = proposedMilestones.length > 0 
        ? proposedMilestones.map((m, i) => ({
            job_id: id,
            title: m.title,
            description: m.description || null,
            amount: m.amount,
            order_index: m.order_index ?? i,
            status: 'pending'
          }))
        : milestonesToCreate.map(m => ({
            job_id: id,
            title: m.title,
            description: m.description || null,
            amount: m.amount,
            order_index: m.order_index,
            status: 'pending'
          }));

      const { error: milestoneError } = await supabase
        .from('job_milestones')
        .insert(finalMilestones);

      if (milestoneError) throw milestoneError;

      // Notify subcontractor their bid was accepted
      const subUserId = await getUserIdFromProfileId(selectedBid.subcontractor_id);
      if (subUserId && job) {
        await createNotification({
          userId: subUserId,
          type: 'bid_accepted',
          title: 'Bid Accepted! 🎉',
          message: `Your bid for "${job.title}" has been accepted. Check the payment milestones.`,
          link: `/subcontractor/jobs/${id}`,
          jobId: id,
        });
      }

      toast({ 
        title: 'Bid Accepted',
        description: `Payment milestones created. ${finalMilestones.length} milestones set up.`
      });
      
      setMilestoneDialogOpen(false);
      setSelectedBid(null);
      fetchJobDetails();
    } catch (error: any) {
      logger.error('Error accepting bid:', error);
      toast({ title: 'Error', description: error.message || 'Something went wrong', variant: 'destructive' });
      throw error;
    }
  };

  const handleRejectBid = async (bidId: string) => {
    try {
      // Get bid info for notification
      const bidToReject = bids.find(b => b.id === bidId);
      
      const { error: bidError } = await supabase
        .from('bids')
        .update({ status: 'rejected' })
        .eq('id', bidId);

      if (bidError) throw bidError;

      // Notify subcontractor their bid was rejected
      if (bidToReject && job) {
        const subUserId = await getUserIdFromProfileId(bidToReject.subcontractor_id);
        if (subUserId) {
          await createNotification({
            userId: subUserId,
            type: 'bid_rejected',
            title: 'Bid Not Selected',
            message: `Your bid for "${job.title}" was not selected. Keep bidding on other jobs!`,
            link: `/subcontractor/jobs/${id}`,
            jobId: id,
          });
        }
      }

      toast({ 
        title: 'Bid Rejected',
        description: 'The bid has been rejected'
      });
      
      fetchJobDetails();
    } catch (error: any) {
      logger.error('Error rejecting bid:', error);
      toast({ title: 'Error', description: error.message || 'Something went wrong', variant: 'destructive' });
    }
  };

  const handleApproveMilestone = async (milestone: JobMilestone) => {
    setProcessingMilestone(true);
    try {
      const { error } = await supabase
        .from('job_milestones')
        .update({ 
          status: 'approved', 
          approved_at: new Date().toISOString()
        })
        .eq('id', milestone.id);

      if (error) throw error;

      // Notify subcontractor that milestone was approved
      const acceptedBid = bids.find(b => b.status === 'accepted');
      if (acceptedBid && job) {
        const subUserId = await getUserIdFromProfileId(acceptedBid.subcontractor_id);
        if (subUserId) {
          await createNotification({
            userId: subUserId,
            type: 'milestone_approved',
            title: 'Milestone Approved! ✅',
            message: `"${milestone.title}" for "${job.title}" has been approved. Payment will be released soon.`,
            link: `/subcontractor/jobs/${id}`,
            jobId: id,
          });
        }
      }

      toast({ 
        title: 'Work Approved',
        description: `"${milestone.title}" approved. Click "Pay Now" to release payment.`
      });
      
      fetchJobDetails();
    } catch (error: any) {
      logger.error('Error approving milestone:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setProcessingMilestone(false);
    }
  };

  const handleDisputeMilestone = async (milestone: JobMilestone) => {
    setProcessingMilestone(true);
    try {
      const { error } = await supabase
        .from('job_milestones')
        .update({ 
          status: 'disputed'
        })
        .eq('id', milestone.id);

      if (error) throw error;

      // Notify subcontractor about the dispute
      const acceptedBid = bids.find(b => b.status === 'accepted');
      if (acceptedBid && job) {
        const subUserId = await getUserIdFromProfileId(acceptedBid.subcontractor_id);
        if (subUserId) {
          await createNotification({
            userId: subUserId,
            type: 'milestone_disputed',
            title: 'Milestone Disputed ⚠️',
            message: `The builder has raised a dispute for "${milestone.title}" on "${job.title}". Please contact them to resolve.`,
            link: `/subcontractor/jobs/${id}`,
            jobId: id,
          });
        }
      }

      toast({ 
        title: 'Dispute Raised',
        description: `Please contact the subcontractor to resolve the issue with "${milestone.title}"`
      });
      
      fetchJobDetails();
    } catch (error: any) {
      logger.error('Error disputing milestone:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setProcessingMilestone(false);
    }
  };

  const handlePayMilestone = async (milestone: JobMilestone) => {
    setProcessingMilestone(true);
    try {
      const { error } = await supabase
        .from('job_milestones')
        .update({ 
          status: 'paid', 
          paid_at: new Date().toISOString()
        })
        .eq('id', milestone.id);

      if (error) throw error;

      // Check if all milestones are paid
      const allPaid = milestones.every(m => 
        m.id === milestone.id ? true : m.status === 'paid'
      );

      // If all paid, mark job as completed
      if (allPaid && id) {
        await supabase
          .from('jobs')
          .update({ status: 'completed' })
          .eq('id', id);
      }

      // Notify subcontractor about payment
      const acceptedBid = bids.find(b => b.status === 'accepted');
      if (acceptedBid && job) {
        const subUserId = await getUserIdFromProfileId(acceptedBid.subcontractor_id);
        if (subUserId) {
          await createNotification({
            userId: subUserId,
            type: 'milestone_paid',
            title: 'Payment Received! 💰',
            message: `$${milestone.amount.toLocaleString()} has been released for "${milestone.title}" on "${job.title}".${allPaid ? ' Job completed!' : ''}`,
            link: `/subcontractor/jobs/${id}`,
            jobId: id,
          });
        }
      }

      toast({ 
        title: 'Payment Released',
        description: `$${milestone.amount.toLocaleString()} paid for "${milestone.title}"`
      });
      
      fetchJobDetails();
    } catch (error: any) {
      logger.error('Error paying milestone:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setProcessingMilestone(false);
    }
  };

  // Site visit handlers
  const handleAcceptSiteVisit = async (requestId: string, acceptedDate: string, notes: string) => {
    setProcessingSiteVisit(true);
    try {
      // Get the site visit request to find subcontractor
      const visitRequest = siteVisits.find(sv => sv.id === requestId);
      
      const { error } = await supabase
        .from('site_visit_requests')
        .update({
          status: 'accepted',
          accepted_date: acceptedDate,
          builder_notes: notes || null,
        })
        .eq('id', requestId);

      if (error) throw error;

      // Notify subcontractor
      if (visitRequest && job) {
        const subUserId = await getUserIdFromProfileId(visitRequest.subcontractor_id);
        if (subUserId) {
          await createNotification({
            userId: subUserId,
            type: 'site_visit_accepted',
            title: 'Site Visit Confirmed! 📅',
            message: `Your site visit for "${job.title}" is confirmed for ${format(new Date(acceptedDate), 'MMMM d, yyyy')}.`,
            link: `/subcontractor/jobs/${id}`,
            jobId: id,
          });
        }
      }

      toast({
        title: 'Site Visit Confirmed',
        description: `Visit scheduled for ${format(new Date(acceptedDate), 'MMMM d, yyyy')}`,
      });

      fetchJobDetails();
    } catch (error: any) {
      logger.error('Error accepting site visit:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setProcessingSiteVisit(false);
    }
  };

  const handleRejectSiteVisit = async (requestId: string, notes: string) => {
    setProcessingSiteVisit(true);
    try {
      // Get the site visit request to find subcontractor
      const visitRequest = siteVisits.find(sv => sv.id === requestId);
      
      const { error } = await supabase
        .from('site_visit_requests')
        .update({
          status: 'rejected',
          builder_notes: notes || null,
        })
        .eq('id', requestId);

      if (error) throw error;

      // Notify subcontractor
      if (visitRequest && job) {
        const subUserId = await getUserIdFromProfileId(visitRequest.subcontractor_id);
        if (subUserId) {
          await createNotification({
            userId: subUserId,
            type: 'site_visit_rejected',
            title: 'Site Visit Update',
            message: `Your site visit request for "${job.title}" was declined.${notes ? ` Reason: ${notes}` : ''}`,
            link: `/subcontractor/jobs/${id}`,
            jobId: id,
          });
        }
      }

      toast({ title: 'Site Visit Declined' });
      fetchJobDetails();
    } catch (error: any) {
      logger.error('Error rejecting site visit:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setProcessingSiteVisit(false);
    }
  };

  // Time log handlers
  const handleApproveTimeLog = async (log: TimeLog) => {
    setProcessingTimeLog(true);
    try {
      const { error } = await supabase
        .from('time_logs')
        .update({ status: 'approved' })
        .eq('id', log.id);

      if (error) throw error;

      // Notify subcontractor about approval
      const subUserId = await getUserIdFromProfileId(log.subcontractor_id);
      if (subUserId && job) {
        // hours_worked is stored as the TOTAL hours across all workers
        const totalHours = log.hours_worked;
        await createNotification({
          userId: subUserId,
          type: 'time_log_approved',
          title: 'Timesheet Approved ✅',
          message: `Your timesheet for ${totalHours} worker-hours on "${job.title}" has been approved`,
          link: `/subcontractor/jobs/${id}`,
          jobId: id,
        });
      }

      toast({ title: 'Time Approved', description: `${log.hours_worked} hours approved` });
      fetchJobDetails();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setProcessingTimeLog(false);
    }
  };

  const handleRejectTimeLog = async (log: TimeLog) => {
    setProcessingTimeLog(true);
    try {
      const { error } = await supabase
        .from('time_logs')
        .update({ status: 'rejected' })
        .eq('id', log.id);

      if (error) throw error;

      // Notify subcontractor about rejection
      const subUserId = await getUserIdFromProfileId(log.subcontractor_id);
      if (subUserId && job) {
        await createNotification({
          userId: subUserId,
          type: 'time_log_rejected',
          title: 'Timesheet Needs Attention',
          message: `Your timesheet for "${job.title}" was not approved. Please contact the builder for details.`,
          link: `/subcontractor/jobs/${id}`,
          jobId: id,
        });
      }

      toast({ title: 'Time Rejected' });
      fetchJobDetails();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setProcessingTimeLog(false);
    }
  };

  const handleApproveHourlyJobCompletion = async () => {
    if (!id || !profile || !job) return;
    if (!completionRequest || completionRequest.status !== 'requested') return;

    const hasPending = timeLogs.some((l) => l.status === 'pending');
    if (hasPending) {
      toast({
        title: 'Approve pending timesheets first',
        description: 'There are still timesheets awaiting approval for this job.',
        variant: 'destructive',
      });
      return;
    }

    setApprovingCompletion(true);
    try {
      const now = new Date().toISOString();

      const { error: reqError } = await supabase
        .from('job_completion_requests')
        .update({ status: 'approved', approved_at: now, approved_by: profile.id })
        .eq('job_id', id);
      if (reqError) throw reqError;

      const { error: jobError } = await supabase
        .from('jobs')
        .update({ status: 'completed', end_date: now })
        .eq('id', id);
      if (jobError) throw jobError;

      const acceptedBid = bids.find((b) => b.status === 'accepted');
      if (acceptedBid) {
        const subUserId = await getUserIdFromProfileId(acceptedBid.subcontractor_id);
        if (subUserId) {
          await createNotification({
            userId: subUserId,
            type: 'job_completion_approved',
            title: 'Job completed ✅',
            message: `The builder has completed "${job.title}". Thanks for your work.`,
            link: `/subcontractor/jobs/${id}`,
            jobId: id,
          });
        }
      }

      toast({ title: 'Job completed', description: 'The job has been closed out.' });
      fetchJobDetails();
    } catch (e: any) {
      logger.error('Failed to approve hourly job completion', e);
      toast({ title: 'Error', description: e.message || 'Could not complete job', variant: 'destructive' });
    } finally {
      setApprovingCompletion(false);
    }
  };

  if (loading) {
    return (
      <PortalLayout type="builder">
        <div className="space-y-6">
          <div className="h-8 w-48 bg-muted animate-pulse rounded" />
          <Card><CardContent className="pt-6"><div className="h-64 bg-muted animate-pulse rounded-lg" /></CardContent></Card>
        </div>
      </PortalLayout>
    );
  }

  if (!job) {
    return (
      <PortalLayout type="builder">
        <div className="text-center py-12">
          <p className="text-muted-foreground">Job not found</p>
          <Button asChild className="mt-4"><Link href={"/builder/jobs" as const}>Back to Jobs</Link></Button>
        </div>
      </PortalLayout>
    );
  }

  const pendingBids = bids.filter(b => b.status === 'pending');
  const acceptedBid = bids.find(b => b.status === 'accepted');

  return (
    <PortalLayout type="builder">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => router.push("/builder/jobs" as Parameters<typeof router.push>[0])} className="gap-2">
            <ArrowLeft className="h-4 w-4" /> Back to Jobs
          </Button>
          <div className="flex gap-2">
            {profile && (job.status === 'open' || job.status === 'in_progress') && (
              <TrustSafetyActions
                jobId={job.id}
                jobTitle={job.title}
                jobStatus={job.status}
                currentUserProfileId={profile.id}
                currentUserRole="builder"
                otherPartyProfileId={acceptedBid?.subcontractor_id}
                otherPartyName={acceptedBid?.subcontractor?.full_name || acceptedBid?.subcontractor?.company_name || ''}
                hasPaidMilestones={milestones.some(m => m.status === 'paid')}
                onJobCancelled={() => router.push("/builder/jobs" as Parameters<typeof router.push>[0])}
                onIssueReported={fetchJobDetails}
              />
            )}
            <Button variant="outline" asChild>
              <Link href={`/builder/jobs/${id}/edit`}>Edit Job</Link>
            </Button>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-2xl">{job.title}</CardTitle>
                    <CardDescription className="flex items-center gap-2 mt-2">
                      <Badge variant="secondary">{TRADE_TYPE_LABELS[job.trade_type]}</Badge>
                      <Badge variant={job.status === 'open' ? 'default' : job.status === 'in_progress' ? 'secondary' : 'outline'}>
                        {job.status.charAt(0).toUpperCase() + job.status.slice(1).replace('_', ' ')}
                      </Badge>
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h3 className="font-semibold mb-2">Description</h3>
                  <p className="text-muted-foreground whitespace-pre-wrap">{job.description}</p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="flex items-center gap-3 p-3 bg-secondary/50 rounded-lg">
                    <MapPin className="h-5 w-5 text-primary" />
                    <div>
                      <p className="text-sm text-muted-foreground">Location</p>
                      <p className="font-medium">{job.suburb ? `${job.suburb}, ` : ''}{job.state || job.location}</p>
                    </div>
                  </div>

                  {job.start_date && (
                    <div className="flex items-center gap-3 p-3 bg-secondary/50 rounded-lg">
                      <Calendar className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-sm text-muted-foreground">Start Date</p>
                        <p className="font-medium">{format(new Date(job.start_date), 'dd MMM yyyy')}</p>
                      </div>
                    </div>
                  )}

                  {job.insurance_required && (
                    <div className="flex items-center gap-3 p-3 bg-secondary/50 rounded-lg">
                      <Shield className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-sm text-muted-foreground">Insurance</p>
                        <p className="font-medium">Required</p>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Milestones Section - Show only for fixed-price jobs with accepted bid */}
            {acceptedBid && acceptedBid.pricing_type !== 'hourly' && milestones.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Payment Milestones</CardTitle>
                  <CardDescription>
                    Review completed work and release payments for {acceptedBid.subcontractor.full_name}. 
                    You have 48 hours to approve or dispute each milestone.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <MilestoneList
                    milestones={milestones}
                    userType="builder"
                    onApprove={handleApproveMilestone}
                    onDispute={handleDisputeMilestone}
                    onPay={handlePayMilestone}
                    loading={processingMilestone}
                  />
                </CardContent>
              </Card>
            )}

            {/* Time Logs Section - Show for accepted hourly jobs */}
            {acceptedBid && (acceptedBid as any).pricing_type === 'hourly' && (acceptedBid as any).hourly_rate && (
              <div className="space-y-4">
                {job.status === 'in_progress' && completionRequest?.status === 'requested' && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Job marked complete</CardTitle>
                      <CardDescription>
                        The subcontractor marked this hourly job as complete. Approve any pending timesheets, then close out the job.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="text-sm text-muted-foreground">
                        {timeLogs.some((l) => l.status === 'pending')
                          ? 'There are timesheets still awaiting your approval.'
                          : 'All timesheets are approved.'}
                      </div>
                      <Button
                        onClick={handleApproveHourlyJobCompletion}
                        disabled={approvingCompletion || timeLogs.some((l) => l.status === 'pending')}
                      >
                        {approvingCompletion ? 'Completing…' : 'Complete Job'}
                      </Button>
                    </CardContent>
                  </Card>
                )}

                <TimeLogList
                  logs={timeLogs}
                  hourlyRate={(acceptedBid as any).hourly_rate}
                  userType="builder"
                  onApprove={handleApproveTimeLog}
                  onReject={handleRejectTimeLog}
                  loading={processingTimeLog}
                />
              </div>
            )}

            {/* Variations Section - Show for in-progress jobs */}
            {job.status === 'in_progress' && acceptedBid && (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <FileEdit className="h-5 w-5" />
                        Variations & Change Orders
                      </CardTitle>
                      <CardDescription>
                        Request scope changes or approve variation requests from the subcontractor
                      </CardDescription>
                    </div>
                    <Button onClick={() => setVariationDialogOpen(true)}>
                      Request Variation
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {variations.length > 0 && (
                    <VariationSummary
                      variations={variations}
                      originalTotal={acceptedBid.amount}
                      currentTotal={acceptedBid.amount + (job.variation_total || 0)}
                    />
                  )}
                  <VariationList
                    variations={variations}
                    currentUserId={profile!.id}
                    jobTitle={job.title}
                    isBuilder={true}
                    onRefresh={fetchJobDetails}
                  />
                </CardContent>
              </Card>
            )}

            {/* Review Prompt - Show when job is completed */}
            {job.status === 'completed' && acceptedBid && (
              <ReviewPromptCard
                jobId={job.id}
                jobTitle={job.title}
                otherPartyName={acceptedBid.subcontractor.full_name}
                userType="builder"
                hasSubmittedReview={!!myReview}
                isReviewVisible={myReview?.is_visible ?? false}
                otherPartySubmitted={!!otherReview}
              />
            )}

            {/* Escalation Banner - Show for in-progress jobs */}
            {job.status === 'in_progress' && acceptedBid && (
              <EscalationBanner issueType="dispute" />
            )}

            {/* Site Visit Requests Section */}
            {siteVisits.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Calendar className="h-5 w-5" />
                    Site Visit Requests ({siteVisits.filter(v => v.status === 'pending').length} pending)
                  </CardTitle>
                  <CardDescription>
                    Subcontractors want to inspect the site before bidding
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {siteVisits.map((visit) => (
                    <BuilderSiteVisitCard
                      key={visit.id}
                      request={visit}
                      onAccept={handleAcceptSiteVisit}
                      onReject={handleRejectSiteVisit}
                      loading={processingSiteVisit}
                    />
                  ))}
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Bids ({bids.length})</CardTitle>
              </CardHeader>
              <CardContent>
                {bids.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground">No bids received yet</p>
                ) : (
                  <div className="space-y-4">
                    {acceptedBid && (
                      <div className="p-4 border-2 border-primary rounded-lg bg-primary/5">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <Check className="h-5 w-5 text-primary" />
                            <span className="font-semibold text-primary">Accepted Bid</span>
                          </div>
                        </div>
                        <BidCard bid={acceptedBid} jobId={id} isAccepted rating={subcontractorRatings.get(acceptedBid.subcontractor_id)} />
                      </div>
                    )}

                    {pendingBids.length > 0 && (
                      <div className="space-y-3">
                        <h4 className="font-medium text-muted-foreground">Pending Bids</h4>
                        {pendingBids.map(bid => (
                          <BidCard 
                            key={bid.id} 
                            bid={bid}
                            jobId={id}
                            onAccept={() => handleAcceptBid(bid)}
                            onReject={() => handleRejectBid(bid.id)}
                            showActions={job.status === 'open'}
                            rating={subcontractorRatings.get(bid.subcontractor_id)}
                          />
                        ))}
                      </div>
                    )}

                    {bids.filter(b => b.status === 'rejected').length > 0 && (
                      <div className="space-y-3">
                        <h4 className="font-medium text-muted-foreground">Rejected Bids</h4>
                        {bids.filter(b => b.status === 'rejected').map(bid => (
                          <BidCard key={bid.id} bid={bid} jobId={id} isRejected rating={subcontractorRatings.get(bid.subcontractor_id)} />
                        ))}
                      </div>
                    )}

                    {bids.filter(b => b.status === 'withdrawn').length > 0 && (
                      <div className="space-y-3">
                        <h4 className="font-medium text-muted-foreground">Withdrawn Bids</h4>
                        {bids.filter(b => b.status === 'withdrawn').map(bid => (
                          <BidCard key={bid.id} bid={bid} jobId={id} isWithdrawn rating={subcontractorRatings.get(bid.subcontractor_id)} />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Job Statistics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Total Bids</span>
                  <span className="font-semibold">{bids.length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Pending</span>
                  <span className="font-semibold">{pendingBids.length}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Posted</span>
                  <span className="font-semibold">{formatDistanceToNow(new Date(job.created_at), { addSuffix: true })}</span>
                </div>
                {acceptedBid?.pricing_type !== 'hourly' && milestones.length > 0 && (
                  <>
                    <div className="border-t pt-4 mt-4">
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Milestones</span>
                        <span className="font-semibold">{milestones.length}</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Paid</span>
                      <span className="font-semibold text-green-600">
                        ${milestones.filter(m => m.status === 'paid').reduce((sum, m) => sum + m.amount, 0).toLocaleString()}
                      </span>
                    </div>
                  </>
                )}
                {acceptedBid?.pricing_type === 'hourly' && timeLogs.length > 0 && (
                  <>
                    <div className="border-t pt-4 mt-4">
                      <div className="flex justify-between items-center">
                        <span className="text-muted-foreground">Time Logs</span>
                        <span className="font-semibold">{timeLogs.length}</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-muted-foreground">Approved $</span>
                      <span className="font-semibold text-green-600">
                        ${timeLogs
                          .filter(l => l.status === 'approved')
                          .reduce((sum, l) => {
                            if (l.total_amount != null) return sum + l.total_amount;
                            if (Array.isArray(l.worker_details)) {
                              return sum + (l.worker_details as any[]).reduce((s, w) => s + (w.rate || 0) * (w.hours || 0), 0);
                            }
                            return sum + l.hours_worked * (acceptedBid?.hourly_rate || 0);
                          }, 0)
                          .toLocaleString()}
                      </span>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {selectedBid && (
        <MilestoneSetupDialog
          open={milestoneDialogOpen}
          onOpenChange={(open) => {
            setMilestoneDialogOpen(open);
            if (!open) setSelectedBid(null);
          }}
          totalAmount={selectedBid.amount}
          onConfirm={handleCreateMilestones}
          subcontractorName={selectedBid.subcontractor.full_name}
        />
      )}

      {acceptedBid && profile && (
        <VariationRequestDialog
          open={variationDialogOpen}
          onOpenChange={setVariationDialogOpen}
          jobId={job.id}
          jobTitle={job.title}
          requesterId={profile.id}
          otherPartyId={acceptedBid.subcontractor_id}
          currentTotal={acceptedBid.amount + (job.variation_total || 0)}
          milestones={milestones.map(m => ({ id: m.id, title: m.title, amount: m.amount, order_index: m.order_index }))}
          onSuccess={fetchJobDetails}
        />
      )}
    </PortalLayout>
  );
}

function BidCard({ 
  bid, 
  jobId,
  onAccept, 
  onReject, 
  showActions = false,
  isAccepted = false,
  isRejected = false,
  isWithdrawn = false,
  rating
}: { 
  bid: BidWithSubcontractor;
  jobId?: string;
  onAccept?: () => void;
  onReject?: () => void;
  showActions?: boolean;
  isAccepted?: boolean;
  isRejected?: boolean;
  isWithdrawn?: boolean;
  rating?: { avgRating: number; totalReviews: number };
}) {
  const router = useRouter();
  const { startConversation } = useStartConversation();
  const subProfile = bid.subcontractor.subcontractor_profile?.[0];
  const [expanded, setExpanded] = useState(false);

  const handleMessage = async () => {
    const conversationId = await startConversation(bid.subcontractor_id, jobId);
    if (conversationId) {
      router.push(`/builder/messages?conversation=${conversationId}` as Parameters<typeof router.push>[0]);
    }
  };
  
  return (
    <Card className={`p-3 sm:p-4 border-border transition-all ${isRejected || isWithdrawn ? 'opacity-60' : ''} ${isAccepted ? 'ring-2 ring-accent/50 bg-accent/5' : ''}`}>
      {isWithdrawn && (
        <Badge variant="outline" className="mb-2 text-muted-foreground text-xs">Withdrawn</Badge>
      )}
      
      {/* Compact Header - Always Visible */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="flex-1 min-w-0">
          {/* Name Row with Rating */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1">
            <SubcontractorProfileDialog
              profileId={bid.subcontractor_id}
              profileName={bid.subcontractor.full_name}
              companyName={bid.subcontractor.company_name}
              trigger={
                <button className="font-medium text-foreground hover:text-primary hover:underline transition-colors text-left text-sm sm:text-base truncate max-w-[180px] sm:max-w-none">
                  {bid.subcontractor.full_name}
                </button>
              }
            />
            <div className="flex items-center gap-1 text-amber-500">
              <Star className="w-3 h-3 fill-current" />
              <span className="text-xs">{rating?.avgRating?.toFixed(1) || '—'}</span>
            </div>
            {rating && rating.totalReviews > 0 && (
              <span className="text-xs text-muted-foreground">({rating.totalReviews})</span>
            )}
            {(!rating || rating.totalReviews === 0) && (
              <Badge variant="secondary" className="text-xs px-1.5 py-0">New</Badge>
            )}
            {isAccepted && (
              <Badge className="bg-accent/10 text-accent border-accent/20 text-xs">Accepted</Badge>
            )}
          </div>
          
          {/* Company Name */}
          {bid.subcontractor.company_name && (
            <p className="text-xs sm:text-sm text-muted-foreground mb-2 truncate">{bid.subcontractor.company_name}</p>
          )}
          
          {/* Price & Days - Compact Row */}
          <div className="flex items-center gap-3 sm:gap-4 text-xs sm:text-sm">
            {subProfile?.is_gst_registered ? (
              <span className="font-semibold text-foreground">
                {formatCurrency(calculateGST(bid.amount, bid.is_gst_inclusive ?? true, true).incGst)}
                <span className="text-muted-foreground font-normal ml-1">(inc GST)</span>
              </span>
            ) : (
              <span className="font-semibold text-foreground">{formatCurrency(bid.amount)}</span>
            )}
            {bid.estimated_days && (
              <span className="flex items-center gap-1 text-muted-foreground">
                <Clock className="w-3 h-3" />
                {bid.estimated_days} days
              </span>
            )}
          </div>
        </div>
        
        {/* Action Buttons */}
        <div className="flex gap-2 sm:ml-4">
          <Button size="sm" variant="outline" className="text-xs h-8 flex-1 sm:flex-none" onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Hide' : 'View'}
          </Button>
          {showActions && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" className="text-xs h-8 flex-1 sm:flex-none bg-emerald-600 text-white hover:bg-emerald-700">
                  <CheckCircle className="w-3 h-3 mr-1" />
                  Accept
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Accept this bid?</AlertDialogTitle>
                  <AlertDialogDescription>
                    You're about to accept the bid from <strong>{bid.subcontractor.full_name}</strong> for <strong>{formatCurrency(bid.amount)}</strong>. 
                    This will notify the subcontractor and begin the project setup process.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction className="bg-emerald-600 text-white hover:bg-emerald-700" onClick={onAccept}>
                    Yes, Accept Bid
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      {/* Expanded Details */}
      {expanded && (
        <div className="mt-3 pt-3 border-t border-border space-y-3">
          {/* Message */}
          {bid.message && (
            <p className="text-sm text-muted-foreground">{bid.message}</p>
          )}

          {/* GST Details */}
          {subProfile?.is_gst_registered && (
            <div className="flex items-center gap-2">
              <GSTBreakdownDisplay
                breakdown={calculateGST(bid.amount, bid.is_gst_inclusive ?? true, true)}
                compact
              />
              <GSTRegistrationBadge isRegistered={true} showTooltip={false} />
            </div>
          )}

          {/* Proposed Milestones - Fixed Price */}
          {bid.pricing_type !== 'hourly' && bid.bid_milestones && bid.bid_milestones.length > 0 && (
            <div className="pt-2 border-t border-border/50">
              <ProposedMilestonesList 
                milestones={bid.bid_milestones} 
                totalAmount={bid.amount} 
              />
            </div>
          )}

          {/* Hourly Rate Info */}
          {bid.pricing_type === 'hourly' && bid.hourly_rate && (
            <div className="p-3 bg-secondary/50 rounded-lg text-sm space-y-1">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">${bid.hourly_rate}/hr</span>
                {(bid as any).estimated_workers && (bid as any).estimated_workers > 1 && (
                  <span className="text-muted-foreground">× {(bid as any).estimated_workers} workers</span>
                )}
              </div>
              {bid.estimated_hours && (
                <div className="text-xs text-muted-foreground">
                  Est. {bid.estimated_hours} hours{(bid as any).estimated_workers > 1 ? ` × ${(bid as any).estimated_workers} workers = ${bid.estimated_hours * ((bid as any).estimated_workers || 1)} total worker-hours` : ''}
                </div>
              )}
              <div className="text-xs font-medium pt-1 border-t border-border/50">
                Estimate: ${(bid.hourly_rate * (bid.estimated_hours || 0) * ((bid as any).estimated_workers || 1)).toLocaleString()}
              </div>
            </div>
          )}

          {/* Experience Badges */}
          {subProfile && (
            <div className="flex flex-wrap gap-2 text-xs">
              {subProfile.years_experience && (
                <Badge variant="outline">{subProfile.years_experience} yrs exp</Badge>
              )}
            </div>
          )}

          {/* Action Row */}
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(bid.created_at), { addSuffix: true })}
            </span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="text-xs h-8" onClick={handleMessage}>
                <MessageSquare className="h-3 w-3 mr-1" /> Message
              </Button>
              {showActions && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm" className="text-xs h-8 bg-red-600 text-white hover:bg-red-700">
                      <XCircle className="h-3 w-3 mr-1" /> Reject
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Reject this bid?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to reject the bid from <strong>{bid.subcontractor.full_name}</strong>? 
                        They will be notified that their bid was not accepted.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction className="bg-red-600 text-white hover:bg-red-700" onClick={onReject}>
                        Yes, Reject Bid
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
