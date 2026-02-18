import { useEffect, useState } from 'react';
import { useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useStartConversation } from '@/hooks/useChat';
import PortalLayout from '@/components/portal/PortalLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { MapPin, Calendar, Clock, Shield, ArrowLeft, User, Star, Check, X, CreditCard, MessageSquare, FileEdit, CheckCircle, XCircle, UserPlus, Lock, BarChart3, FileText, Link2 } from 'lucide-react';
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
import { Job, Bid, Profile, SubcontractorProfile, TRADE_TYPE_LABELS, Review } from '@/lib/types';
import ReviewPromptCard from '@/components/reviews/ReviewPromptCard';
import ProfileRatingBadge from '@/components/reviews/ProfileRatingBadge';

import { format, formatDistanceToNow } from 'date-fns';
import { logger } from '@/lib/logger';
import { createNotification, getUserIdFromProfileId } from '@/lib/notifications';
import MilestoneList, { JobMilestone } from '@/components/milestones/MilestoneList';
import MilestoneApprovalDialog from '@/components/milestones/MilestoneApprovalDialog';
import MilestoneDisputeDialog from '@/components/milestones/MilestoneDisputeDialog';
import ProposedMilestonesList, { BidMilestone } from '@/components/milestones/ProposedMilestonesList';
import BuilderSiteVisitCard from '@/components/site-visits/BuilderSiteVisitCard';
import { SiteVisitRequest } from '@/components/site-visits/SiteVisitStatus';
import TimeLogList, { TimeLog } from '@/components/time-tracking/TimeLogList';
import TimeLogRejectDialog from '@/components/time-tracking/TimeLogRejectDialog';
import { calculateGST, formatCurrency } from '@/lib/gst';
import { GSTBreakdownDisplay, GSTRegistrationBadge } from '@/components/ui/gst-breakdown';
import { fetchProfileRatings } from '@/hooks/useProfileRating';
import { TrustSafetyActions } from '@/components/trust-safety/TrustSafetyActions';
import { EscalationBanner } from '@/components/trust-safety/EscalationBanner';
import VariationRequestDialog from '@/components/variations/VariationRequestDialog';
import VariationList, { JobVariation } from '@/components/variations/VariationList';
import VariationSummary from '@/components/variations/VariationSummary';
import { useJobDisputes } from '@/hooks/useJobDisputes';
import DisputeStatusCard from '@/components/disputes/DisputeStatusCard';
import JobActivityLog from '@/components/jobs/JobActivityLog';
import InviteContactsDialog from '@/components/jobs/InviteContactsDialog';
import ShareableLinkGenerator from '@/components/invites/ShareableLinkGenerator';
import { useJobRealtimeUpdates } from '@/hooks/useJobRealtimeUpdates';
import TenderComparisonDialog from '@/components/bids/TenderComparisonDialog';
import JobDocumentsSection from '@/components/jobs/JobDocumentsSection';

import JobDefectsSection from '@/components/defects/JobDefectsSection';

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
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { startConversation } = useStartConversation();
  const [job, setJob] = useState<Job | null>(null);
  const [bids, setBids] = useState<BidWithSubcontractor[]>([]);
  const [milestones, setMilestones] = useState<JobMilestone[]>([]);
  const [siteVisits, setSiteVisits] = useState<SiteVisitWithSubcontractor[]>([]);
  const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);
  const [completionRequest, setCompletionRequest] = useState<any | null>(null);
  const [approvingCompletion, setApprovingCompletion] = useState(false);
  const [subcontractorRatings, setSubcontractorRatings] = useState<Map<string, { avgRating: number; totalReviews: number }>>(new Map());
  const [loading, setLoading] = useState(true);
  const [processingBid, setProcessingBid] = useState<string | null>(null);
  const [processingMilestone, setProcessingMilestone] = useState(false);
  const [processingSiteVisit, setProcessingSiteVisit] = useState(false);
  const [processingTimeLog, setProcessingTimeLog] = useState(false);
  const [myReview, setMyReview] = useState<Review | null>(null);
  const [otherReview, setOtherReview] = useState<Review | null>(null);
  const [variations, setVariations] = useState<JobVariation[]>([]);
  const [variationDialogOpen, setVariationDialogOpen] = useState(false);
  const [milestoneApprovalOpen, setMilestoneApprovalOpen] = useState(false);
  const [selectedMilestoneForApproval, setSelectedMilestoneForApproval] = useState<JobMilestone | null>(null);
  const [milestoneDisputeOpen, setMilestoneDisputeOpen] = useState(false);
  const [selectedMilestoneForDispute, setSelectedMilestoneForDispute] = useState<JobMilestone | null>(null);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [comparisonDialogOpen, setComparisonDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [selectedTimeLogForReject, setSelectedTimeLogForReject] = useState<TimeLog | null>(null);
  
  // Fetch disputes for this job
  const { disputes, refetch: refetchDisputes } = useJobDisputes(id);
  
  // Memoize fetch function for realtime updates
  const refreshJobData = useCallback(() => {
    fetchJobDetails();
    refetchDisputes();
  }, [id, profile]);

  // Subscribe to realtime updates for this job
  useJobRealtimeUpdates(id, refreshJobData, !loading && !!job);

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
        .select('*, subcontractor:profiles!bids_subcontractor_id_fkey(id, full_name, company_name, role, is_gst_registered, subcontractor_profile:subcontractor_profiles(id, trades, years_experience, hourly_rate, bio, service_areas, is_gst_registered)), bid_milestones(*)')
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
    try {
      // Accept the bid
      const { data, error } = await supabase.rpc('accept_bid', {
        _bid_id: bid.id,
        _job_id: id
      });

      if (error) throw error;
      
      const result = data as { success: boolean; error?: string };
      if (!result.success) {
        throw new Error(result.error || 'Failed to accept bid');
      }

      // For fixed-price bids with proposed milestones, create them automatically
      if (bid.pricing_type !== 'hourly' && bid.bid_milestones && bid.bid_milestones.length > 0) {
        const milestonesToCreate = bid.bid_milestones.map((m, i) => ({
          job_id: id,
          title: m.title,
          description: m.description || null,
          amount: m.amount,
          order_index: m.order_index ?? i,
          status: 'pending'
        }));

        const { error: milestoneError } = await supabase
          .from('job_milestones')
          .insert(milestonesToCreate);

        if (milestoneError) throw milestoneError;
      }

      // Capture builder IP for contract PDF legal tracking
      let builderIp = '';
      try {
        const ipRes = await fetch('https://api.ipify.org?format=json');
        const ipData = await ipRes.json();
        builderIp = ipData.ip || '';
      } catch { /* IP capture is best-effort */ }

      // Generate contract summary PDF in the background
      supabase.functions.invoke('generate-contract-pdf', {
        body: { job_id: id, bid_id: bid.id, acceptance_ip_address: builderIp }
      }).then(({ error: pdfError }) => {
        if (pdfError) {
          logger.error('Contract PDF generation failed:', pdfError);
        } else {
          logger.info('Contract PDF generated successfully');
        }
      });

      // Notify subcontractor their bid was accepted
      const subUserId = await getUserIdFromProfileId(bid.subcontractor_id);
      if (subUserId && job) {
        const isHourly = bid.pricing_type === 'hourly';
        await createNotification({
          userId: subUserId,
          type: 'bid_accepted',
          title: 'Bid Accepted! 🎉',
          message: isHourly 
            ? `Your hourly bid for "${job.title}" has been accepted. You can now log your timesheets.`
            : `Your bid for "${job.title}" has been accepted. Check the payment milestones.`,
          link: `/subcontractor/jobs/${id}`,
          jobId: id,
        });
      }

      const isHourly = bid.pricing_type === 'hourly';
      const milestoneCount = bid.bid_milestones?.length || 0;
      toast({ 
        title: 'Bid Accepted',
        description: isHourly 
          ? `Hourly contract started at $${bid.hourly_rate}/hr. The subcontractor can now log timesheets.`
          : `Contract started with ${milestoneCount} payment milestone${milestoneCount !== 1 ? 's' : ''}.`
      });
      
      fetchJobDetails();
    } catch (error: any) {
      logger.error('Error accepting bid:', error);
      toast({ title: 'Error', description: error.message || 'Something went wrong', variant: 'destructive' });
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

  // Combined approve and pay milestone handler
  const handleOpenMilestoneApproval = (milestone: JobMilestone) => {
    setSelectedMilestoneForApproval(milestone);
    setMilestoneApprovalOpen(true);
  };

  const handleApproveAndPayMilestone = async (milestone: JobMilestone) => {
    setProcessingMilestone(true);
    try {
      // Approve and pay in one step
      const { error } = await supabase
        .from('job_milestones')
        .update({ 
          status: 'paid',
          approved_at: new Date().toISOString(),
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
        const todayStr = new Date().toISOString().split('T')[0];
        const endDateStr = job.start_date && job.start_date > todayStr ? job.start_date : todayStr;
        await supabase
          .from('jobs')
          .update({ status: 'completed' as any, end_date: endDateStr })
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
        description: `$${milestone.amount.toLocaleString()} approved and paid for "${milestone.title}"`
      });
      
      fetchJobDetails();
    } catch (error: any) {
      logger.error('Error approving/paying milestone:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      throw error; // Re-throw so dialog knows it failed
    } finally {
      setProcessingMilestone(false);
    }
  };

  const handleOpenMilestoneDispute = (milestone: JobMilestone) => {
    setSelectedMilestoneForDispute(milestone);
    setMilestoneDisputeOpen(true);
  };

  const handleDisputeSuccess = () => {
    setMilestoneDisputeOpen(false);
    setSelectedMilestoneForDispute(null);
    fetchJobDetails();
    refetchDisputes();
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

  // Determine contact access level for a subcontractor based on site visit/bid status
  const getContactAccessLevel = (subcontractorId: string): 'limited' | 'partial' | 'full' => {
    // If bid is accepted, full access
    const acceptedBid = bids.find(b => b.status === 'accepted');
    if (acceptedBid && acceptedBid.subcontractor_id === subcontractorId) return 'full';
    // If a confirmed site visit exists for this sub, partial access
    const confirmedVisit = siteVisits.find(
      sv => sv.subcontractor_id === subcontractorId && sv.status === 'accepted'
    );
    if (confirmedVisit) return 'partial';
    return 'limited';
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

  const handleOpenRejectDialog = (log: TimeLog) => {
    setSelectedTimeLogForReject(log);
    setRejectDialogOpen(true);
  };

  const handleRejectTimeLog = async (log: TimeLog, reason: string, notes: string) => {
    setProcessingTimeLog(true);
    try {
      const { error } = await supabase
        .from('time_logs')
        .update({ 
          status: 'rejected',
          rejection_reason: reason,
          rejection_notes: notes || null,
        } as any)
        .eq('id', log.id);

      if (error) throw error;

      // Notify subcontractor about rejection with reason
      const subUserId = await getUserIdFromProfileId(log.subcontractor_id);
      if (subUserId && job) {
        const reasonLabels: Record<string, string> = {
          incorrect_hours: 'Incorrect hours logged',
          incorrect_rate: 'Incorrect rate applied',
          work_not_completed: 'Work not completed as described',
          missing_timesheet: 'Missing or invalid timesheet',
          wrong_date: 'Wrong date or duplicate entry',
          not_authorised: 'Work not authorised',
          other: 'Other',
        };
        const reasonLabel = reasonLabels[reason] || reason;
        await createNotification({
          userId: subUserId,
          type: 'time_log_rejected',
          title: 'Timesheet Rejected',
          message: `Your timesheet for "${job.title}" was rejected: ${reasonLabel}.${notes ? ` Notes: ${notes}` : ''} Please review and resubmit.`,
          link: `/subcontractor/jobs/${id}`,
          jobId: id,
        });
      }

      toast({ title: 'Timesheet Rejected', description: 'The subcontractor has been notified with your feedback.' });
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

      const today = new Date().toISOString().split('T')[0];
      const endDate = job.start_date && job.start_date > today ? job.start_date : today;
      const { error: jobError } = await supabase
        .from('jobs')
        .update({ status: 'completed', end_date: endDate })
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
          <Button asChild className="mt-4"><Link to="/builder/jobs">Back to Jobs</Link></Button>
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
          <Button variant="ghost" onClick={() => navigate('/builder/jobs')} className="gap-2">
            <ArrowLeft className="h-4 w-4" /> Back to Jobs
          </Button>
          <div className="flex gap-2">
            {job.status === 'in_progress' && acceptedBid && (
              <Button 
                onClick={async () => {
                  const conversationId = await startConversation(acceptedBid.subcontractor_id, id);
                  if (conversationId) {
                    navigate(`/builder/messages?conversation=${conversationId}`);
                  }
                }}
              >
                <MessageSquare className="h-4 w-4 mr-2" />
                Message Subcontractor
              </Button>
            )}
            {job.status === 'open' && (
              <Button variant="outline" onClick={() => setInviteDialogOpen(true)}>
                <UserPlus className="h-4 w-4 mr-2" />
                Invite Contacts
              </Button>
            )}
            {profile && (job.status === 'open' || job.status === 'in_progress') && (
              <TrustSafetyActions
                jobId={job.id}
                jobTitle={job.title}
                jobStatus={job.status}
                currentUserProfileId={profile.id}
                currentUserRole="builder"
                otherPartyProfileId={acceptedBid?.subcontractor_id}
                otherPartyName={acceptedBid?.subcontractor?.full_name || acceptedBid?.subcontractor?.company_name}
                hasPaidMilestones={milestones.some(m => m.status === 'paid')}
                onJobCancelled={() => navigate('/builder/jobs')}
                onIssueReported={fetchJobDetails}
              />
            )}
            <Button variant="outline" asChild>
              <Link to={`/builder/jobs/${id}/edit`}>Edit Job</Link>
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
                    <CardDescription className="flex items-center gap-2 mt-2 flex-wrap">
                      <Badge variant="secondary">{TRADE_TYPE_LABELS[job.trade_type]}</Badge>
                      <Badge variant={job.status === 'open' ? 'default' : job.status === 'in_progress' ? 'secondary' : 'outline'}>
                        {job.status.charAt(0).toUpperCase() + job.status.slice(1).replace('_', ' ')}
                      </Badge>
                      {job.is_private && (
                        <Badge variant="outline" className="border-primary/50 text-primary">
                          <Lock className="h-3 w-3 mr-1" />
                          Invite Only
                        </Badge>
                      )}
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

            {/* Project Documents Section */}
            <JobDocumentsSection jobId={job.id} isBuilder={true} projectId={job.project_id || undefined} />

            {/* Milestones Section - Show only for fixed-price jobs with accepted bid */}
            {acceptedBid && acceptedBid.pricing_type !== 'hourly' && milestones.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Payment Milestones</CardTitle>
                  <CardDescription>
                    Review completed work and release payments for {acceptedBid.subcontractor.full_name}.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <MilestoneList
                    milestones={milestones}
                    userType="builder"
                    onApproveAndPay={handleOpenMilestoneApproval}
                    onDispute={handleOpenMilestoneDispute}
                    disputes={disputes}
                    currentUserId={profile?.id}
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
                  onReject={handleOpenRejectDialog}
                  loading={processingTimeLog}
                />

                <TimeLogRejectDialog
                  open={rejectDialogOpen}
                  onOpenChange={setRejectDialogOpen}
                  log={selectedTimeLogForReject}
                  onConfirm={handleRejectTimeLog}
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

            {/* Defects Section - Show for in-progress or completed jobs */}
            {(job.status === 'in_progress' || job.status === 'completed') && (
              <JobDefectsSection jobId={job.id} />
            )}

            {/* Activity Log - Show for in-progress or completed jobs with disputes/variations */}
            {(job.status === 'in_progress' || job.status === 'completed') && acceptedBid && (
              <JobActivityLog jobId={job.id} />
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
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Bids ({bids.length})</CardTitle>
                  {pendingBids.length >= 2 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setComparisonDialogOpen(true)}
                    >
                      <BarChart3 className="h-4 w-4 mr-1.5" />
                      Compare Bids
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {bids.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground">No bids received yet</p>
                ) : (
                  <div className="space-y-4">
                    {acceptedBid && (
                      <AcceptedBidSection 
                        acceptedBid={acceptedBid} 
                        jobId={id} 
                        rating={subcontractorRatings.get(acceptedBid.subcontractor_id)}
                        jobStatus={job.status}
                      />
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
                            contactAccessLevel={getContactAccessLevel(bid.subcontractor_id)}
                          />
                        ))}
                      </div>
                    )}

                    {bids.filter(b => b.status === 'rejected').length > 0 && (
                      <div className="space-y-3">
                        <h4 className="font-medium text-muted-foreground">Rejected Bids</h4>
                        {bids.filter(b => b.status === 'rejected').map(bid => (
                          <BidCard key={bid.id} bid={bid} jobId={id} isRejected rating={subcontractorRatings.get(bid.subcontractor_id)} contactAccessLevel={getContactAccessLevel(bid.subcontractor_id)} />
                        ))}
                      </div>
                    )}

                    {bids.filter(b => b.status === 'withdrawn').length > 0 && (
                      <div className="space-y-3">
                        <h4 className="font-medium text-muted-foreground">Withdrawn Bids</h4>
                        {bids.filter(b => b.status === 'withdrawn').map(bid => (
                          <BidCard key={bid.id} bid={bid} jobId={id} isWithdrawn rating={subcontractorRatings.get(bid.subcontractor_id)} contactAccessLevel={getContactAccessLevel(bid.subcontractor_id)} />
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


      {acceptedBid && profile && (
        <VariationRequestDialog
          open={variationDialogOpen}
          onOpenChange={setVariationDialogOpen}
          jobId={job.id}
          jobTitle={job.title}
          requesterId={profile.id}
          otherPartyId={acceptedBid.subcontractor_id}
          otherPartyRole="subcontractor"
          currentTotal={acceptedBid.amount + (job.variation_total || 0)}
          milestones={milestones.map(m => ({ id: m.id, title: m.title, amount: m.amount, order_index: m.order_index }))}
          onSuccess={fetchJobDetails}
        />
      )}

      <MilestoneApprovalDialog
        milestone={selectedMilestoneForApproval}
        open={milestoneApprovalOpen}
        onOpenChange={setMilestoneApprovalOpen}
        onConfirm={handleApproveAndPayMilestone}
      />

      {job && profile && (
        <MilestoneDisputeDialog
          milestone={selectedMilestoneForDispute}
          open={milestoneDisputeOpen}
          onOpenChange={setMilestoneDisputeOpen}
          jobId={job.id}
          jobTitle={job.title}
          reporterId={profile.id}
          reportedPartyId={acceptedBid?.subcontractor_id}
          reportedPartyName={acceptedBid?.subcontractor?.full_name}
          onSuccess={handleDisputeSuccess}
        />
      )}

      {profile && job && job.status === 'open' && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Link2 className="h-5 w-5" />
              Invite Off-Platform Subcontractors
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ShareableLinkGenerator inviteType="job" jobId={job.id} />
          </CardContent>
        </Card>
      )}

      {profile && job && (
        <InviteContactsDialog
          open={inviteDialogOpen}
          onOpenChange={setInviteDialogOpen}
          jobId={job.id}
          jobTitle={job.title}
          builderId={profile.id}
          onSuccess={fetchJobDetails}
        />
      )}

      <TenderComparisonDialog
        open={comparisonDialogOpen}
        onOpenChange={setComparisonDialogOpen}
        bids={bids as any}
        ratings={subcontractorRatings}
        insuranceRequired={job.insurance_required}
      />
    </PortalLayout>
  );
}

function AcceptedBidSection({ 
  acceptedBid, 
  jobId, 
  rating,
  jobStatus 
}: { 
  acceptedBid: BidWithSubcontractor; 
  jobId?: string;
  rating?: { avgRating: number; totalReviews: number };
  jobStatus?: string;
}) {
  const navigate = useNavigate();
  const { startConversation } = useStartConversation();

  const handleMessage = async () => {
    const conversationId = await startConversation(acceptedBid.subcontractor_id, jobId);
    if (conversationId) {
      navigate(`/builder/messages?conversation=${conversationId}`);
    }
  };

  const handleWorkWithAgain = () => {
    // Navigate to post job with subcontractor info as query params for easy re-hire
    const params = new URLSearchParams({
      invite_sub: acceptedBid.subcontractor_id,
      invite_name: acceptedBid.subcontractor.full_name || '',
    });
    navigate(`/builder/post-job?${params.toString()}`);
  };

  const showWorkWithAgain = jobStatus === 'completed' || jobStatus === 'in_progress';

  return (
    <div className="p-4 border-2 border-primary rounded-lg bg-primary/5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Check className="h-5 w-5 text-primary" />
          <span className="font-semibold text-primary">Accepted Bid</span>
        </div>
        <div className="flex items-center gap-2">
          {showWorkWithAgain && (
            <Button size="sm" variant="default" className="bg-emerald-600 hover:bg-emerald-700 text-white" onClick={handleWorkWithAgain}>
              <UserPlus className="h-4 w-4 mr-2" />
              Work With Again
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={handleMessage}>
            <MessageSquare className="h-4 w-4 mr-2" />
            Message
          </Button>
        </div>
      </div>
      <BidCard bid={acceptedBid} jobId={jobId} isAccepted rating={rating} contactAccessLevel="full" />
    </div>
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
  rating,
  contactAccessLevel = 'limited'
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
  contactAccessLevel?: 'limited' | 'partial' | 'full';
}) {
  const navigate = useNavigate();
  const { startConversation } = useStartConversation();
  const subProfile = bid.subcontractor.subcontractor_profile?.[0];
  const isSubGstRegistered = subProfile?.is_gst_registered ?? (bid.subcontractor as any).is_gst_registered ?? false;
  const [expanded, setExpanded] = useState(false);
  const [previewingContract, setPreviewingContract] = useState(false);

  const handlePreviewContract = async () => {
    if (!jobId) return;
    setPreviewingContract(true);
    try {
      const body: any = {
        job_id: jobId,
        bid_id: bid.id,
      };
      const { data, error } = await supabase.functions.invoke('generate-contract-pdf', { body });
      if (error) throw error;
      let pdfUrl: string;
      if (data?.document_url) {
        pdfUrl = data.document_url;
      } else if (data?.pdf_base64) {
        const byteChars = atob(data.pdf_base64);
        const byteArray = new Uint8Array(byteChars.length);
        for (let i = 0; i < byteChars.length; i++) byteArray[i] = byteChars.charCodeAt(i);
        const blob = new Blob([byteArray], { type: 'application/pdf' });
        pdfUrl = URL.createObjectURL(blob);
      } else {
        throw new Error('No document returned');
      }
      const link = document.createElement('a');
      link.href = pdfUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message || 'Failed to preview contract', variant: 'destructive' });
    } finally {
      setPreviewingContract(false);
    }
  };

  const handleMessage = async () => {
    const conversationId = await startConversation(bid.subcontractor_id, jobId);
    if (conversationId) {
      navigate(`/builder/messages?conversation=${conversationId}`);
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
            <button 
              className="font-medium text-foreground hover:text-primary hover:underline transition-colors text-left text-sm sm:text-base truncate max-w-[180px] sm:max-w-none"
              onClick={() => navigate(`/builder/subcontractor/${bid.subcontractor_id}`)}
            >
              {bid.subcontractor.full_name}
            </button>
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
            {isSubGstRegistered ? (
              <span className="font-semibold text-foreground">
                {formatCurrency(calculateGST(bid.amount, bid.is_gst_inclusive ?? true, true).incGst)}
                <span className="text-muted-foreground font-normal ml-1">inc. GST</span>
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
                  <AlertDialogDescription asChild>
                    <div className="space-y-3">
                      <p className="text-sm text-muted-foreground">
                        You're about to accept the bid from <strong className="text-foreground">{bid.subcontractor.full_name}</strong>. This will notify the subcontractor and begin the project setup process.
                      </p>
                      {(() => {
                        const isGstReg = isSubGstRegistered;
                        const gst = calculateGST(bid.amount, bid.is_gst_inclusive ?? true, isGstReg);
                        return (
                          <div className="rounded-md border p-3 bg-muted/50 space-y-1">
                            {gst.gstApplies ? (
                              <>
                                <div className="flex justify-between text-sm">
                                  <span className="text-muted-foreground">Subtotal (ex. GST)</span>
                                  <span className="font-medium text-foreground">{formatCurrency(gst.exGst)}</span>
                                </div>
                                <div className="flex justify-between text-sm">
                                  <span className="text-muted-foreground">GST (10%)</span>
                                  <span className="font-medium text-foreground">{formatCurrency(gst.gstAmount)}</span>
                                </div>
                                <div className="flex justify-between text-sm font-semibold border-t pt-1">
                                  <span>Total (inc. GST)</span>
                                  <span>{formatCurrency(gst.incGst)}</span>
                                </div>
                              </>
                            ) : (
                              <div className="flex justify-between text-sm font-semibold">
                                <span>Total</span>
                                <span>{formatCurrency(gst.exGst)}</span>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="w-full"
                        disabled={previewingContract}
                        onClick={(e) => {
                          e.preventDefault();
                          handlePreviewContract();
                        }}
                      >
                        <FileText className="h-4 w-4 mr-2" />
                        {previewingContract ? 'Generating Preview...' : 'Preview Draft Contract'}
                      </Button>
                      <p className="text-xs text-muted-foreground border-t pt-3">
                        By clicking "Yes, Accept Bid", you confirm that you have reviewed the Subcontractor Agreement and agree to be bound by its terms. This engagement will be contracted and paid exclusively through BuildMatch in accordance with the{" "}
                        <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline text-primary hover:text-primary/80">Master Terms of Service</a>.
                      </p>
                    </div>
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

          {/* Exclusions Warning */}
          {(bid as any).exclusions && (
            <div className="p-2.5 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-800">
              <p className="text-xs font-medium text-amber-700 dark:text-amber-400 mb-1">⚠️ Exclusions</p>
              <p className="text-sm text-amber-700 dark:text-amber-400 whitespace-pre-wrap">{(bid as any).exclusions}</p>
            </div>
          )}

          {/* Inclusions */}
          {(bid as any).inclusions && (
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/30 rounded-lg border border-emerald-200 dark:border-emerald-800">
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400 mb-1">✓ Inclusions</p>
              <p className="text-sm text-emerald-700 dark:text-emerald-400 whitespace-pre-wrap">{(bid as any).inclusions}</p>
            </div>
          )}
          {isSubGstRegistered && (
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
