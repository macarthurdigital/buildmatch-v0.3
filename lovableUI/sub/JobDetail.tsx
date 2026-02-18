import { useEffect, useState, useMemo } from 'react';
import { useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useStartConversation } from '@/hooks/useChat';
// Job attachments bucket is now public - no need for signed URLs
import { useProfileRating } from '@/hooks/useProfileRating';
import PortalLayout from '@/components/portal/PortalLayout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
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
import { MapPin, Calendar, Clock, Shield, ArrowLeft, Building, MessageSquare, Upload, FileText, X, Image as ImageIcon, DollarSign, FileEdit, AlertTriangle, Check, Info, ExternalLink } from 'lucide-react';
import { Job, Bid, TRADE_TYPE_LABELS, Review } from '@/lib/types';
import { format } from 'date-fns';
import { logger } from '@/lib/logger';
import { createNotification, getUserIdFromProfileId } from '@/lib/notifications';
import MilestoneList, { JobMilestone } from '@/components/milestones/MilestoneList';
import MilestoneCompleteDialog from '@/components/milestones/MilestoneCompleteDialog';
import ProposedMilestonesForm, { ProposedMilestone } from '@/components/milestones/ProposedMilestonesForm';
import SiteVisitRequestDialog from '@/components/site-visits/SiteVisitRequestDialog';
import SiteVisitStatus, { SiteVisitRequest } from '@/components/site-visits/SiteVisitStatus';
import TimeLogForm from '@/components/time-tracking/TimeLogForm';
import TimeLogList, { TimeLog } from '@/components/time-tracking/TimeLogList';
import { calculateGST, calculateCommissionWithGST, formatCurrency } from '@/lib/gst';
import { GSTRegistrationBadge } from '@/components/ui/gst-breakdown';
import { PayoutSummary, type PayoutSummaryBreakdownItem } from '@/components/ui/payout-summary';
import ReviewPromptCard from '@/components/reviews/ReviewPromptCard';
import ProfileRatingBadge from '@/components/reviews/ProfileRatingBadge';

import { getCommissionRate } from '@/lib/commission';
import { TrustSafetyActions } from '@/components/trust-safety/TrustSafetyActions';
import { EscalationBanner } from '@/components/trust-safety/EscalationBanner';
import VariationRequestDialog from '@/components/variations/VariationRequestDialog';
import VariationList, { JobVariation } from '@/components/variations/VariationList';
import VariationSummary from '@/components/variations/VariationSummary';
import { useJobDisputes } from '@/hooks/useJobDisputes';
import DisputeResponseDialog from '@/components/disputes/DisputeResponseDialog';
import type { DisputeDetails } from '@/components/disputes/DisputeStatusCard';
import OpenIssuesSection from '@/components/disputes/OpenIssuesSection';
import JobActivityLog from '@/components/jobs/JobActivityLog';
import { useJobRealtimeUpdates } from '@/hooks/useJobRealtimeUpdates';
import JobDocumentsSection from '@/components/jobs/JobDocumentsSection';

import SubcontractorDefectsSection from '@/components/defects/SubcontractorDefectsSection';

export default function SubcontractorJobDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const { startConversation } = useStartConversation();
  const [job, setJob] = useState<Job | null>(null);
  
  // Get builder rating
  const builderRating = useProfileRating(job?.builder_id);
  const [existingBid, setExistingBid] = useState<(Bid & { pricing_type?: string; hourly_rate?: number; estimated_hours?: number }) | null>(null);
  const [milestones, setMilestones] = useState<JobMilestone[]>([]);
  const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);
  const [siteVisitRequests, setSiteVisitRequests] = useState<SiteVisitRequest[]>([]);
  const [completionRequest, setCompletionRequest] = useState<any | null>(null);
  const [requestingCompletion, setRequestingCompletion] = useState(false);
  const [showCompletionConfirm, setShowCompletionConfirm] = useState(false);
  const [submittingTimeLog, setSubmittingTimeLog] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [bidAmount, setBidAmount] = useState('');
  const [bidMessage, setBidMessage] = useState('');
  const [bidExclusions, setBidExclusions] = useState('');
  const [bidInclusions, setBidInclusions] = useState('');
  const [estimatedDays, setEstimatedDays] = useState('');
  const [hasWorkedWithBuilder, setHasWorkedWithBuilder] = useState(false);
  const [swmsFile, setSwmsFile] = useState<File | null>(null);
  const [swmsUrl, setSwmsUrl] = useState<string | null>(null);
  const [uploadingSwms, setUploadingSwms] = useState(false);
  const [processingMilestone, setProcessingMilestone] = useState(false);
  const [signedImageUrls, setSignedImageUrls] = useState<string[]>([]);
  
  // Hourly rate state
  const [pricingType, setPricingType] = useState<'fixed' | 'hourly'>('fixed');
  const [hourlyRate, setHourlyRate] = useState('');
  const [estimatedHours, setEstimatedHours] = useState('');
  const [estimatedWorkers, setEstimatedWorkers] = useState('1');
  const [durationType, setDurationType] = useState<'hours' | 'days' | 'weeks'>('hours');
  const [isGstInclusive, setIsGstInclusive] = useState(true);
  const [quoteValidityDays, setQuoteValidityDays] = useState<string>('30');
  const [bidInsurancePL, setBidInsurancePL] = useState(false);
  const [bidInsuranceWC, setBidInsuranceWC] = useState(false);
  const [profileInsurancePL, setProfileInsurancePL] = useState(false);
  const [profileInsuranceWC, setProfileInsuranceWC] = useState(false);
  const [isGstRegistered, setIsGstRegistered] = useState(false);
  const [completedJobsWithBuilder, setCompletedJobsWithBuilder] = useState(0);
  
  // Insurance detail state for bid form display
  const [insuranceDetails, setInsuranceDetails] = useState<{
    plPolicyNumber: string | null;
    plExpiry: string | null;
    plUrl: string | null;
    wcPolicyNumber: string | null;
    wcExpiry: string | null;
    wcUrl: string | null;
    piHeld: boolean;
    piPolicyNumber: string | null;
    piExpiry: string | null;
    piUrl: string | null;
  }>({
    plPolicyNumber: null, plExpiry: null, plUrl: null,
    wcPolicyNumber: null, wcExpiry: null, wcUrl: null,
    piHeld: false, piPolicyNumber: null, piExpiry: null, piUrl: null,
  });
  const [insuranceWarrantyAccepted, setInsuranceWarrantyAccepted] = useState(false);
  
  // Proposed milestones state
  const [proposedMilestones, setProposedMilestones] = useState<ProposedMilestone[]>([]);
  
  // Site visit state
  const [siteVisitDialogOpen, setSiteVisitDialogOpen] = useState(false);
  const [submittingSiteVisit, setSubmittingSiteVisit] = useState(false);
  
  // Review state
  const [myReview, setMyReview] = useState<Review | null>(null);
  const [otherReview, setOtherReview] = useState<Review | null>(null);
  
  // Confirmation dialog state
  const [showBidConfirmDialog, setShowBidConfirmDialog] = useState(false);
  
  // Milestone complete dialog state
  const [milestoneToComplete, setMilestoneToComplete] = useState<JobMilestone | null>(null);
  const [showMilestoneCompleteDialog, setShowMilestoneCompleteDialog] = useState(false);

  // Variations state
  const [variations, setVariations] = useState<JobVariation[]>([]);
  const [variationDialogOpen, setVariationDialogOpen] = useState(false);

  // Disputes state
  const { disputes, refetch: refetchDisputes } = useJobDisputes(id);
  const [disputeResponseDialogOpen, setDisputeResponseDialogOpen] = useState(false);
  const [selectedDispute, setSelectedDispute] = useState<DisputeDetails | null>(null);
  const [previewingContract, setPreviewingContract] = useState(false);
  const [hasPreviewedContract, setHasPreviewedContract] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Memoize fetch function for realtime updates
  const refreshJobData = useCallback(() => {
    fetchJobDetails();
    refetchDisputes();
  }, [id, profile]);

  // Subscribe to realtime updates for this job
  useJobRealtimeUpdates(id, refreshJobData, !loading && !!job);

  useEffect(() => {
    if (id) fetchJobDetails();
  }, [id, profile]);

  const fetchJobDetails = async () => {
    if (!id) return;
    try {
      // SECURITY: Only select public-safe fields from builder profile
      // Do NOT select: email, phone, abn, referred_by (sensitive fields)
      const { data: jobData } = await supabase
        .from('jobs')
        .select('*, builder:profiles!jobs_builder_id_fkey(id, full_name, company_name, role)')
        .eq('id', id)
        .maybeSingle();

      if (jobData) {
        setJob(jobData as Job);
        
        // Job attachments bucket is now public - use images directly
        if (jobData.images && jobData.images.length > 0) {
          setSignedImageUrls(jobData.images);
        }
      }

      if (profile && jobData) {
        // Fetch subcontractor's GST registration status
        const { data: subProfile } = await supabase
          .from('subcontractor_profiles')
          .select('is_gst_registered, insurance_public_liability, insurance_workers_comp, insurance_policy_number, insurance_expiry, insurance_public_liability_url, insurance_workers_comp_url, insurance_workers_comp_expiry, insurance_workers_comp_policy_number, pi_insurance_held, pi_insurance_policy_number, pi_insurance_expiry, pi_insurance_url')
          .eq('profile_id', profile.id)
          .maybeSingle();
        
        if (subProfile) {
          setIsGstRegistered((subProfile as any).is_gst_registered || false);
          const sp = subProfile as any;
          setProfileInsurancePL(sp.insurance_public_liability || false);
          setProfileInsuranceWC(sp.insurance_workers_comp || false);
          setBidInsurancePL(sp.insurance_public_liability || false);
          setBidInsuranceWC(sp.insurance_workers_comp || false);
          setInsuranceDetails({
            plPolicyNumber: sp.insurance_policy_number || null,
            plExpiry: sp.insurance_expiry || null,
            plUrl: sp.insurance_public_liability_url || null,
            wcPolicyNumber: sp.insurance_workers_comp_policy_number || null,
            wcExpiry: sp.insurance_workers_comp_expiry || null,
            wcUrl: sp.insurance_workers_comp_url || null,
            piHeld: sp.pi_insurance_held || false,
            piPolicyNumber: sp.pi_insurance_policy_number || null,
            piExpiry: sp.pi_insurance_expiry || null,
            piUrl: sp.pi_insurance_url || null,
          });
        }

        // Count how many completed jobs this subcontractor has with this builder (repeat tier at 3+)
        const { data: previousJobs } = await supabase
          .from('bids')
          .select('id, job:jobs!inner(builder_id, status)')
          .eq('subcontractor_id', profile.id)
          .eq('status', 'accepted');
        
        if (previousJobs) {
          const completedCount = previousJobs.filter(
            (bid: any) => bid.job?.builder_id === jobData.builder_id && bid.job?.status === 'completed'
          ).length;
          setCompletedJobsWithBuilder(completedCount);
          setHasWorkedWithBuilder(completedCount > 0);
        }

        // Fetch all site visit requests for this job
        const { data: visitData } = await supabase
          .from('site_visit_requests')
          .select('*')
          .eq('job_id', id)
          .eq('subcontractor_id', profile.id)
          .order('created_at', { ascending: false });

        if (visitData) {
          setSiteVisitRequests(visitData as SiteVisitRequest[]);
        }

        const { data: bidData } = await supabase
          .from('bids')
          .select('*')
          .eq('job_id', id)
          .eq('subcontractor_id', profile.id)
          .maybeSingle();

        // Only set existing bid if it's not withdrawn (allows re-bidding)
        if (bidData && bidData.status !== 'withdrawn') {
          const bid = bidData as any;
          setExistingBid(bid);
          setBidAmount(bid.amount.toString());
          setBidMessage(bid.message || '');
          setBidExclusions(bid.exclusions || '');
          setBidInclusions(bid.inclusions || '');
          setEstimatedDays(bid.estimated_days?.toString() || '');
          setSwmsUrl(bid.swms_url || null);
          setPricingType(bid.pricing_type || 'fixed');
          setHourlyRate(bid.hourly_rate?.toString() || '');
          setEstimatedHours(bid.estimated_hours?.toString() || '');
          setIsGstInclusive((bid as any).is_gst_inclusive ?? true);
          setQuoteValidityDays(bid.quote_validity_days?.toString() || '30');
          if (bid.bid_insurance_public_liability != null) setBidInsurancePL(bid.bid_insurance_public_liability);
          if (bid.bid_insurance_workers_comp != null) setBidInsuranceWC(bid.bid_insurance_workers_comp);

          // Fetch proposed milestones for this bid
          const { data: bidMilestonesData } = await supabase
            .from('bid_milestones')
            .select('*')
            .eq('bid_id', bid.id)
            .order('order_index', { ascending: true });

          if (bidMilestonesData && bidMilestonesData.length > 0) {
            setProposedMilestones(bidMilestonesData.map((m: any) => ({
              id: m.id,
              title: m.title,
              description: m.description || '',
              amount: m.amount,
              order_index: m.order_index
            })));
          }

          // Fetch milestones if bid is accepted
          if (bidData.status === 'accepted') {
            const { data: milestonesData } = await supabase
              .from('job_milestones')
              .select('*')
              .eq('job_id', id)
              .order('order_index', { ascending: true });

            if (milestonesData) setMilestones(milestonesData as JobMilestone[]);

            // Fetch time logs for hourly jobs
            if (bid.pricing_type === 'hourly') {
              const { data: timeLogsData } = await supabase
                .from('time_logs')
                .select('*')
                .eq('bid_id', bid.id)
                .order('work_date', { ascending: false });

              if (timeLogsData) setTimeLogs(timeLogsData as TimeLog[]);

              // Fetch job completion request (hourly jobs only)
              const { data: completionData } = await supabase
                .from('job_completion_requests')
                .select('*')
                .eq('job_id', id)
                .maybeSingle();
              setCompletionRequest(completionData || null);
            }
          }
        }
      }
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

      // Fetch variations for this job (only if bid is accepted)
      if (profile) {
        const { data: variationsData } = await supabase
          .from('job_variations')
          .select('*, requester:profiles!job_variations_requested_by_fkey(full_name, company_name), milestone:job_milestones!job_variations_milestone_id_fkey(id, title, amount)')
          .eq('job_id', id)
          .order('created_at', { ascending: false });

        if (variationsData) setVariations(variationsData as JobVariation[]);
      }
    } catch (error) {
      logger.error('Error fetching job:', error);
      toast({ title: 'Error', description: 'Failed to load job details', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleRequestHourlyJobCompletion = async () => {
    if (!profile || !id || !job) return;
    if (!existingBid || existingBid.status !== 'accepted' || existingBid.pricing_type !== 'hourly') return;

    setRequestingCompletion(true);
    try {
      const { data, error } = await supabase
        .from('job_completion_requests')
        .upsert(
          {
            job_id: id,
            subcontractor_id: profile.id,
            status: 'requested',
            requested_at: new Date().toISOString(),
          } as any,
          { onConflict: 'job_id' }
        )
        .select('*')
        .maybeSingle();

      if (error) throw error;
      setCompletionRequest(data || null);

      const builderUserId = await getUserIdFromProfileId(job.builder_id);
      if (builderUserId) {
        await createNotification({
          userId: builderUserId,
          type: 'job_completion_requested',
          title: 'Job marked complete',
          message: `The subcontractor marked "${job.title}" as complete. Please approve the final timesheets and close out the job.`,
          link: `/builder/jobs/${id}`,
          jobId: id,
        });
      }

      setShowCompletionConfirm(false);
      toast({ title: 'Sent to builder', description: 'The builder has been notified to approve and close out the job.' });
    } catch (e: any) {
      logger.error('Failed to request hourly job completion', e);
      toast({ title: 'Error', description: e.message || 'Could not send completion request', variant: 'destructive' });
    } finally {
      setRequestingCompletion(false);
    }
  };

  // Calculate commission rate and amounts based on pricing type and bid value
  const hourlyRateNum = parseFloat(hourlyRate) || 0;
  const estimatedHoursNum = parseFloat(estimatedHours) || 0;
  const estimatedWorkersNum = parseInt(estimatedWorkers) || 1;
  
  // Convert duration to total hours for calculation
  const durationMultiplier = durationType === 'weeks' ? 40 : durationType === 'days' ? 8 : 1;
  const totalEstimatedHours = estimatedHoursNum * durationMultiplier;
  const totalEstimatedAmount = hourlyRateNum * totalEstimatedHours * estimatedWorkersNum;
  
  const bidAmountNum = pricingType === 'hourly' 
    ? totalEstimatedAmount
    : parseFloat(bidAmount) || 0;
  
  // Calculate GST breakdown for the bid amount
  const gstBreakdown = calculateGST(bidAmountNum, isGstInclusive, isGstRegistered);
  
  // Commission tiers (with optional referral discount multiplier on the next job)
  const commissionRule = getCommissionRate({
    amountExGst: gstBreakdown.exGst,
    completedJobsWithBuilder,
    discountMultiplier: profile?.next_commission_discount_multiplier ?? null,
  });
  const commissionRate = commissionRule.finalRate;
  const commissionCalc = calculateCommissionWithGST(gstBreakdown.exGst, commissionRate);

  // Minimal, confidence-building summary numbers (must reconcile):
  const payoutBuilderPaysIncGst = gstBreakdown.incGst;
  const payoutFeeIncGst = commissionCalc.commissionIncGst;
  const payoutYouGetPaidNet = Math.round((payoutBuilderPaysIncGst - payoutFeeIncGst) * 100) / 100;

  const payoutBreakdownItems: PayoutSummaryBreakdownItem[] = useMemo(() => {
    const items: PayoutSummaryBreakdownItem[] = [];

    items.push({
      label: 'BuildMatch fee rate',
      value: `${parseFloat((commissionRate * 100).toFixed(1))}%`,
      hint:
        commissionRule.reason === 'large_job'
          ? 'Reduced rate for high-value jobs'
          : commissionRule.reason === 'repeat_3_plus'
            ? 'Reduced rate for repeat builders'
            : 'Standard rate',
    });

    if (isGstRegistered) {
      items.push({ label: 'Your quote (before GST)', value: gstBreakdown.exGst });
      items.push({ label: 'GST (10%)', value: gstBreakdown.gstAmount });
    }

    items.push({ label: 'Builder pays (incl GST)', value: payoutBuilderPaysIncGst });
    items.push({ label: 'BuildMatch fee (incl GST)', value: payoutFeeIncGst });
    items.push({ label: 'You get paid (net)', value: payoutYouGetPaidNet });

    return items;
  }, [
    commissionRate,
    commissionRule.reason,
    gstBreakdown.exGst,
    gstBreakdown.gstAmount,
    isGstRegistered,
    payoutBuilderPaysIncGst,
    payoutFeeIncGst,
    payoutYouGetPaidNet,
  ]);

  const uploadSwmsFile = async (): Promise<string | null> => {
    if (!swmsFile || !profile) return swmsUrl;
    
    setUploadingSwms(true);
    try {
      const fileExt = swmsFile.name.split('.').pop();
      const fileName = `${profile.user_id}/${Date.now()}-swms.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('swms-documents')
        .upload(fileName, swmsFile);
      
      if (uploadError) throw uploadError;
      
      // Return the file path for storage - signed URLs will be generated when viewing
      // Format: bucket_base_url/swms-documents/user_id/filename
      const { data: urlData } = supabase.storage
        .from('swms-documents')
        .getPublicUrl(fileName);
      
      // Store the path rather than public URL (bucket is private, needs signed URL to view)
      return urlData.publicUrl;
    } catch (error: any) {
      toast({ title: 'Error', description: 'Failed to upload SWMS document', variant: 'destructive' });
      return null;
    } finally {
      setUploadingSwms(false);
    }
  };

  const [showScopeSkipDialog, setShowScopeSkipDialog] = useState(false);

  const handlePreviewContract = async () => {
    if (!profile || !id) return;
    setPreviewingContract(true);
    try {
      let body: any;
      if (existingBid) {
        body = { job_id: id, bid_id: existingBid.id, draft: true };
      } else {
        // Inline preview using current form data
        const amount = pricingType === 'hourly' ? totalEstimatedAmount : parseFloat(bidAmount) || 0;
        if (amount <= 0) {
          toast({ title: 'Enter a price', description: 'Please enter your bid amount before previewing the contract.', variant: 'destructive' });
          setPreviewingContract(false);
          return;
        }
        body = {
          job_id: id,
          draft: true,
          preview_data: {
            subcontractor_id: profile.id,
            amount,
            pricing_type: pricingType,
            hourly_rate: pricingType === 'hourly' ? hourlyRateNum : null,
            estimated_hours: pricingType === 'hourly' ? totalEstimatedHours : null,
            estimated_workers: pricingType === 'hourly' ? estimatedWorkersNum : null,
            duration_type: pricingType === 'hourly' ? durationType : null,
            is_gst_inclusive: isGstInclusive,
            quote_validity_days: parseInt(quoteValidityDays) || 30,
            inclusions: bidInclusions || null,
            exclusions: bidExclusions || null,
            message: bidMessage || null,
            bid_insurance_public_liability: bidInsurancePL,
            bid_insurance_workers_comp: bidInsuranceWC,
            milestones: pricingType === 'fixed' ? proposedMilestones.map(m => ({
              title: m.title,
              description: m.description,
              amount: m.amount,
            })) : [],
          },
        };
      }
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
      setHasPreviewedContract(true);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message || 'Failed to preview contract', variant: 'destructive' });
    } finally {
      setPreviewingContract(false);
    }
  };

  const handleBidFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bidInclusions.trim() && !bidExclusions.trim()) {
      setShowScopeSkipDialog(true);
      return;
    }
    setShowBidConfirmDialog(true);
  };

  const handleSubmitBid = async () => {
    if (!profile || !id) return;

    // Validate milestones for fixed price bids
    if (pricingType === 'fixed') {
      const milestoneTotal = proposedMilestones.reduce((sum, m) => sum + (m.amount || 0), 0);
      const bidTotal = parseFloat(bidAmount) || 0;
      if (Math.abs(milestoneTotal - bidTotal) >= 0.01) {
        toast({
          title: 'Invalid Milestones',
          description: 'Milestone amounts must equal your bid total.',
          variant: 'destructive'
        });
        return;
      }
      const emptyTitles = proposedMilestones.some(m => !m.title.trim());
      if (emptyTitles) {
        toast({
          title: 'Missing Milestone Titles',
          description: 'All milestones must have a title.',
          variant: 'destructive'
        });
        return;
      }
    }

    setSubmitting(true);
    try {
      // Upload SWMS if a new file was selected
      let finalSwmsUrl = swmsUrl;
      if (swmsFile) {
        finalSwmsUrl = await uploadSwmsFile();
      }

      // Capture IP address for legal tracking
      let clientIp = '';
      try {
        const ipRes = await fetch('https://api.ipify.org?format=json');
        const ipData = await ipRes.json();
        clientIp = ipData.ip || '';
      } catch { /* IP capture is best-effort */ }

      const bidData = {
        job_id: id,
        subcontractor_id: profile.id,
        amount: pricingType === 'hourly' ? totalEstimatedAmount : parseFloat(bidAmount),
        message: bidMessage || null,
        exclusions: bidExclusions || null,
        inclusions: bidInclusions || null,
        estimated_days: estimatedDays ? parseInt(estimatedDays) : null,
        swms_url: finalSwmsUrl,
        pricing_type: pricingType,
        hourly_rate: pricingType === 'hourly' ? hourlyRateNum : null,
        estimated_hours: pricingType === 'hourly' ? totalEstimatedHours : null,
        estimated_workers: pricingType === 'hourly' ? estimatedWorkersNum : null,
        duration_type: pricingType === 'hourly' ? durationType : null,
        is_gst_inclusive: isGstInclusive,
        quote_validity_days: parseInt(quoteValidityDays) || 30,
        submission_ip_address: clientIp || null,
        bid_insurance_public_liability: bidInsurancePL,
        bid_insurance_workers_comp: bidInsuranceWC,
      };

      let bidId = existingBid?.id;

      if (existingBid) {
        const { error } = await supabase
          .from('bids')
          .update(bidData)
          .eq('id', existingBid.id);
        if (error) throw error;

        // Notify builder about updated bid
        if (job?.builder_id) {
          const builderUserId = await getUserIdFromProfileId(job.builder_id);
          if (builderUserId) {
            await createNotification({
              userId: builderUserId,
              type: 'bid_received',
              title: 'Bid Updated ✏️',
              message: `A subcontractor updated their bid to $${bidData.amount.toLocaleString()} for "${job.title}"`,
              link: `/builder/jobs/${id}`,
              jobId: id,
            });
          }
        }
      } else {
        // Check for a withdrawn bid to reactivate instead of creating new
        const { data: withdrawnBid } = await supabase
          .from('bids')
          .select('id')
          .eq('job_id', id)
          .eq('subcontractor_id', profile.id)
          .eq('status', 'withdrawn')
          .maybeSingle();

        if (withdrawnBid) {
          // Reactivate the withdrawn bid with new data
          const { error } = await supabase
            .from('bids')
            .update({ ...bidData, status: 'pending' })
            .eq('id', withdrawnBid.id);
          if (error) throw error;
          bidId = withdrawnBid.id;
        } else {
          // Create new bid
          const { data: newBid, error } = await supabase
            .from('bids')
            .insert(bidData)
            .select('id')
            .single();
          if (error) throw error;
          bidId = newBid.id;
        }
        
        // Notify builder about new bid
        if (job?.builder_id) {
          const builderUserId = await getUserIdFromProfileId(job.builder_id);
          if (builderUserId) {
            await createNotification({
              userId: builderUserId,
              type: 'bid_received',
              title: 'New Bid Received! 💰',
              message: `You received a new bid of $${bidData.amount.toLocaleString()} for "${job.title}"`,
              link: `/builder/jobs/${id}`,
              jobId: id,
            });
          }
        }
      }

      // Save proposed milestones for fixed price bids
      if (pricingType === 'fixed' && bidId && proposedMilestones.length > 0) {
        // Delete existing milestones first
        await supabase
          .from('bid_milestones')
          .delete()
          .eq('bid_id', bidId);

        // Insert new milestones
        const milestonesToInsert = proposedMilestones.map((m, index) => ({
          bid_id: bidId,
          title: m.title,
          description: m.description || null,
          amount: m.amount,
          order_index: index
        }));

        const { error: milestoneError } = await supabase
          .from('bid_milestones')
          .insert(milestonesToInsert);

        if (milestoneError) throw milestoneError;
      }

      toast({ 
        title: 'Success', 
        description: existingBid ? 'Your bid has been updated' : 'Your bid has been submitted' 
      });

      setSwmsFile(null);
      fetchJobDetails();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message || 'Failed to submit bid', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdrawBid = async () => {
    if (!existingBid) return;
    
    try {
      const { error } = await supabase
        .from('bids')
        .update({ status: 'withdrawn' })
        .eq('id', existingBid.id);
      if (error) throw error;
      toast({ title: 'Bid Withdrawn', description: 'Your bid has been withdrawn. You can submit a new bid if you wish.' });
      // Reset bid form state for re-bidding
      setExistingBid(null);
      setBidAmount('');
      setBidMessage('');
      setBidExclusions('');
      setBidInclusions('');
      setEstimatedDays('');
      setSwmsUrl(null);
      setSwmsFile(null);
      setPricingType('fixed');
      setHourlyRate('');
      setEstimatedHours('');
      setEstimatedWorkers('1');
      setDurationType('hours');
      setIsGstInclusive(true);
      setProposedMilestones([]);
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  // Opens the milestone complete dialog
  const handleOpenMilestoneComplete = (milestone: JobMilestone) => {
    setMilestoneToComplete(milestone);
    setShowMilestoneCompleteDialog(true);
  };

  // Handles the actual milestone completion with photos
  const handleMarkMilestoneComplete = async (milestone: JobMilestone, photoUrls: string[], submissionNotes: string) => {
    setProcessingMilestone(true);
    try {
      const { error } = await supabase
        .from('job_milestones')
        .update({ 
          status: 'work_complete', 
          requested_at: new Date().toISOString(),
          progress_photos: photoUrls.length > 0 ? photoUrls : null,
          submission_notes: submissionNotes || null
        })
        .eq('id', milestone.id);

      if (error) throw error;

      // Notify builder about milestone completion
      if (job?.builder_id) {
        const builderUserId = await getUserIdFromProfileId(job.builder_id);
        if (builderUserId) {
          await createNotification({
            userId: builderUserId,
            type: 'milestone_complete',
            title: 'Milestone Work Completed 🔨',
            message: `Work on "${milestone.title}" for "${job.title}" is complete and ready for review`,
            link: `/builder/jobs/${id}`,
              jobId: id,
          });
        }
      }

      toast({ 
        title: 'Milestone Marked Complete',
        description: `"${milestone.title}" sent to builder for review. The builder has 7 days to approve & pay to maintain their 5★ "Pays on Time" rating.`
      });
      
      fetchJobDetails();
    } catch (error: any) {
      logger.error('Error marking milestone complete:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
      throw error; // Re-throw so dialog can handle it
    } finally {
      setProcessingMilestone(false);
    }
  };

  // Site visit request handlers
  const handleSubmitSiteVisit = async (dates: Date[], notes: string, timeSlots?: Record<string, string>) => {
    if (!profile || !id) return;
    
    setSubmittingSiteVisit(true);
    try {
      const dateStrings = dates.map(d => format(d, 'yyyy-MM-dd'));
      
      // Always create a new request
      const { error } = await supabase
        .from('site_visit_requests')
        .insert({
          job_id: id,
          subcontractor_id: profile.id,
          proposed_dates: dateStrings,
          subcontractor_notes: notes || null,
          time_slots: timeSlots || {},
        });
      if (error) throw error;
      
      // Notify builder about site visit request
      if (job?.builder_id) {
        const builderUserId = await getUserIdFromProfileId(job.builder_id);
        if (builderUserId) {
          await createNotification({
            userId: builderUserId,
            type: 'site_visit_requested',
            title: 'Site Visit Requested 📅',
            message: `A subcontractor wants to visit the site for "${job.title}"`,
            link: `/builder/jobs/${id}`,
            jobId: id,
          });
        }
      }
      toast({ title: 'Submitted', description: 'Site visit request sent to builder' });
      
      setSiteVisitDialogOpen(false);
      fetchJobDetails();
    } catch (error: any) {
      logger.error('Error submitting site visit:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setSubmittingSiteVisit(false);
    }
  };

  const handleCancelSiteVisit = async (requestId: string) => {
    try {
      const { error } = await supabase
        .from('site_visit_requests')
        .delete()
        .eq('id', requestId);
      if (error) throw error;
      toast({ title: 'Cancelled', description: 'Site visit request cancelled' });
      fetchJobDetails();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

  // Time log handlers
  const handleSubmitTimeLog = async (data: {
    hours_worked: number;
    workers_count: number;
    work_date: Date;
    description: string;
    timesheet_file?: File;
    attachment_files?: File[];
    total_amount?: number;
    worker_details?: { id: string; rate: string; hours: string }[];
  }) => {
    if (!profile || !id || !existingBid) return;

    if (submittingTimeLog) return;
    setSubmittingTimeLog(true);

    try {
      let timesheetUrl = null;
      const workDateStr = format(data.work_date, 'yyyy-MM-dd');
      
      // Upload timesheet if provided
      if (data.timesheet_file) {
        const fileExt = data.timesheet_file.name.split('.').pop();
        const fileName = `${profile.user_id}/${Date.now()}-timesheet.${fileExt}`;
        
        const { error: uploadError } = await supabase.storage
          .from('swms-documents')
          .upload(fileName, data.timesheet_file);
        
        if (!uploadError) {
          const { data: urlData } = supabase.storage
            .from('swms-documents')
            .getPublicUrl(fileName);
          timesheetUrl = urlData.publicUrl;
        }
      }

      // Upload additional attachment files (receipts, etc.)
      const attachmentUrls: string[] = [];
      if (data.attachment_files && data.attachment_files.length > 0) {
        for (const file of data.attachment_files) {
          const fileExt = file.name.split('.').pop();
          const fileName = `${profile.user_id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${fileExt}`;
          
          const { error: uploadError } = await supabase.storage
            .from('swms-documents')
            .upload(fileName, file);
          
          if (!uploadError) {
            const { data: urlData } = supabase.storage
              .from('swms-documents')
              .getPublicUrl(fileName);
            attachmentUrls.push(urlData.publicUrl);
          }
        }
      }

      // Combine timesheet URL into attachments array
      const allAttachments = [
        ...(timesheetUrl ? [timesheetUrl] : []),
        ...attachmentUrls,
      ];
      
      // Calculate actual totals from worker details if provided
      let totalHours = data.hours_worked;
      let totalAmount = data.total_amount || 0;
      let workerDetailsJson = null;
      let workersCount = data.workers_count;
      
      if (data.worker_details && data.worker_details.length > 0) {
        totalHours = data.worker_details.reduce((sum, w) => sum + (parseFloat(w.hours) || 0), 0);
        totalAmount = data.worker_details.reduce((sum, w) => {
          const rate = parseFloat(w.rate) || 0;
          const hours = parseFloat(w.hours) || 0;
          return sum + (rate * hours);
        }, 0);
        workerDetailsJson = data.worker_details.map((w, index) => {
          const workerName = (w as any).name ? String((w as any).name).trim() : '';
          return {
            id: w.id,
            name: workerName || `Worker ${index + 1}`,
            rate: parseFloat(w.rate) || 0,
            hours: parseFloat(w.hours) || 0,
          };
        });

        workersCount = workerDetailsJson.length;
      }

      // Ensure there is only ONE pending submission for this bid + date.
      const { data: pendingSameDay, error: pendingFetchError } = await supabase
        .from('time_logs')
        .select('id, created_at')
        .eq('bid_id', existingBid.id)
        .eq('subcontractor_id', profile.id)
        .eq('work_date', workDateStr)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (pendingFetchError) throw pendingFetchError;

      let didInsert = false;
      const payload = {
        hours_worked: totalHours,
        workers_count: workersCount,
        work_date: workDateStr,
        description: data.description || null,
        timesheet_url: timesheetUrl,
        total_amount: totalAmount,
        worker_details: workerDetailsJson,
        attachments: allAttachments.length > 0 ? allAttachments : [],
        updated_at: new Date().toISOString(),
      } as any;

      if (pendingSameDay && pendingSameDay.length > 0) {
        const keepId = pendingSameDay[0].id;

        // Clean up any older duplicates (if they exist)
        const duplicateIds = pendingSameDay.slice(1).map((x: any) => x.id);
        if (duplicateIds.length > 0) {
          const { error: deleteDupError } = await supabase
            .from('time_logs')
            .delete()
            .in('id', duplicateIds);
          if (deleteDupError) throw deleteDupError;
        }

        const { error: updateError } = await supabase
          .from('time_logs')
          .update(payload)
          .eq('id', keepId);
        if (updateError) throw updateError;
      } else {
        const { error: insertError } = await supabase
          .from('time_logs')
          .insert({
            bid_id: existingBid.id,
            job_id: id,
            subcontractor_id: profile.id,
            ...payload,
          });
        if (insertError) throw insertError;
        didInsert = true;
      }
      
      // Notify builder about new time log
      if (didInsert && job?.builder_id) {
        const builderUserId = await getUserIdFromProfileId(job.builder_id);
        if (builderUserId) {
          const logMessage = workersCount > 1 
            ? `${workersCount} workers, ${totalHours} total hours ($${totalAmount.toLocaleString()})`
            : `${totalHours} hours ($${totalAmount.toLocaleString()})`;
          await createNotification({
            userId: builderUserId,
            type: 'time_log_submitted',
            title: 'Timesheet Submitted ⏱️',
            message: `${profile.full_name} logged ${logMessage} for "${job.title}" - requires your approval`,
            link: `/builder/jobs/${id}`,
             jobId: id,
          });
        }
      }
      
      const logMessage = workersCount > 1 
        ? `${workersCount} workers, ${totalHours} total hours ($${totalAmount.toLocaleString()}) ${didInsert ? 'submitted' : 'updated'}`
        : `${totalHours} hours ($${totalAmount.toLocaleString()}) ${didInsert ? 'submitted' : 'updated'}`;
      toast({ title: 'Time Logged', description: logMessage });
      fetchJobDetails();
    } catch (error: any) {
      logger.error('Error logging time:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setSubmittingTimeLog(false);
    }
  };

  if (loading) {
    return (
      <PortalLayout type="subcontractor">
        <div className="space-y-6">
          <div className="h-8 w-48 bg-muted animate-pulse rounded" />
          <Card><CardContent className="pt-6"><div className="h-64 bg-muted animate-pulse rounded-lg" /></CardContent></Card>
        </div>
      </PortalLayout>
    );
  }

  if (!job) {
    return (
      <PortalLayout type="subcontractor">
        <div className="text-center py-12">
          <p className="text-muted-foreground">Job not found</p>
          <Button asChild className="mt-4"><Link to="/subcontractor/jobs">Back to Jobs</Link></Button>
        </div>
      </PortalLayout>
    );
  }

  const bidAccepted = existingBid?.status === 'accepted';
  const builderAccessLevel: 'limited' | 'partial' | 'full' = bidAccepted 
    ? 'full' 
    : siteVisitRequests.some(sv => sv.status === 'accepted') 
      ? 'partial' 
      : 'limited';

  return (
    <PortalLayout type="subcontractor">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate('/subcontractor/jobs')} className="gap-2">
            <ArrowLeft className="h-4 w-4" /> Back to Jobs
          </Button>
          <div className="flex gap-2">
            {job.status === 'in_progress' && bidAccepted && job.builder && (
              <Button 
                onClick={async () => {
                  const conversationId = await startConversation(job.builder!.id, id);
                  if (conversationId) {
                    navigate(`/subcontractor/messages?conversation=${conversationId}`);
                  }
                }}
              >
                <MessageSquare className="h-4 w-4 mr-2" />
                Message Builder
              </Button>
            )}
            {profile && bidAccepted && (job.status === 'open' || job.status === 'in_progress') && (
              <TrustSafetyActions
                jobId={job.id}
                jobTitle={job.title}
                jobStatus={job.status}
                currentUserProfileId={profile.id}
                currentUserRole="subcontractor"
                otherPartyProfileId={job.builder_id}
                otherPartyName={(job as any).builder?.full_name || (job as any).builder?.company_name}
                hasPaidMilestones={milestones.some(m => m.status === 'paid')}
                onJobCancelled={() => navigate('/subcontractor/jobs')}
                onIssueReported={fetchJobDetails}
              />
            )}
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
                      <Badge variant={job.status === 'open' ? 'default' : 'secondary'}>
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

                {job.site_access_details && (
                  <div>
                    <h3 className="font-semibold mb-2">Site Access Details</h3>
                    <p className="text-muted-foreground">{job.site_access_details}</p>
                  </div>
                )}

                {signedImageUrls.length > 0 && (
                  <div>
                    <h3 className="font-semibold mb-2 flex items-center gap-2">
                      <ImageIcon className="h-4 w-4" />
                      Job Photos & Documents
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {signedImageUrls.map((url, index) => (
                        <a
                          key={index}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="relative aspect-square rounded-lg overflow-hidden border hover:border-primary transition-colors"
                        >
                          {url.match(/\.(jpg|jpeg|png|gif|webp)/i) || url.includes('image') ? (
                            <img
                              src={url}
                              alt={`Job attachment ${index + 1}`}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-secondary/50">
                              <FileText className="h-8 w-8 text-muted-foreground mb-1" />
                              <span className="text-xs text-muted-foreground">Document</span>
                            </div>
                          )}
                        </a>
                      ))}
                    </div>
                  </div>
                )}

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

                  {job.end_date && (
                    <div className="flex items-center gap-3 p-3 bg-secondary/50 rounded-lg">
                      <Clock className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-sm text-muted-foreground">End Date</p>
                        <p className="font-medium">{format(new Date(job.end_date), 'dd MMM yyyy')}</p>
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

                  {(job as any).payment_terms_days && (job as any).payment_terms_days > 30 && (
                    <div className="flex items-center gap-3 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg">
                      <Clock className="h-5 w-5 text-amber-600" />
                      <div>
                        <p className="text-sm text-muted-foreground">Payment Terms</p>
                        <p className="font-medium text-amber-700">{(job as any).payment_terms_days} Days</p>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Open Issues Section - Show issues requiring response */}
            {profile && bidAccepted && (
              <OpenIssuesSection
                disputes={disputes}
                currentUserId={profile.id}
                onRespond={(dispute) => {
                  setSelectedDispute(dispute);
                  setDisputeResponseDialogOpen(true);
                }}
              />
            )}

            {/* Project Documents Section - Show when bid is accepted */}
            {bidAccepted && (
              <JobDocumentsSection jobId={job.id} isBuilder={false} />
            )}

            {/* Defects Section - Show published defects for this job */}
            {bidAccepted && (
              <SubcontractorDefectsSection jobId={job.id} />
            )}

            {/* Milestones Section - Show when bid is accepted */}
            {bidAccepted && milestones.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Payment Milestones</CardTitle>
                  <CardDescription>
                    Mark milestones complete as you finish the work. Builder reviews and pays each milestone.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <MilestoneList
                    milestones={milestones}
                    userType="subcontractor"
                    onMarkComplete={handleOpenMilestoneComplete}
                    disputes={disputes}
                    currentUserId={profile?.id}
                    onRespondToDispute={(dispute) => {
                      setSelectedDispute(dispute);
                      setDisputeResponseDialogOpen(true);
                    }}
                    loading={processingMilestone}
                  />
                </CardContent>
              </Card>
            )}

            {/* Time Logs Section - Show for accepted hourly jobs */}
            {bidAccepted && existingBid?.pricing_type === 'hourly' && existingBid.hourly_rate && (
              <>
                <TimeLogList
                  logs={timeLogs}
                  hourlyRate={existingBid.hourly_rate}
                  userType="subcontractor"
                />
                <TimeLogForm
                  hourlyRate={existingBid.hourly_rate}
                  onSubmit={handleSubmitTimeLog}
                  loading={submittingTimeLog}
                />

                {job.status === 'in_progress' && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Finish the job</CardTitle>
                      <CardDescription>
                        When the work is finished, mark the job complete so the builder can approve any final timesheets and close it out.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="text-sm text-muted-foreground">
                        {completionRequest?.status === 'approved'
                          ? 'Approved by builder.'
                          : completionRequest?.status === 'requested'
                            ? 'Waiting for builder approval.'
                            : 'Not marked complete yet.'}
                      </div>
                      <Button
                        onClick={() => setShowCompletionConfirm(true)}
                        disabled={requestingCompletion || completionRequest?.status === 'requested' || completionRequest?.status === 'approved'}
                      >
                        {completionRequest?.status === 'requested'
                          ? 'Sent'
                          : requestingCompletion
                            ? 'Sending…'
                            : 'Mark job complete'}
                      </Button>

                      <AlertDialog open={showCompletionConfirm} onOpenChange={setShowCompletionConfirm}>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Mark Job Complete?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will notify the builder that all work is finished. They will review any final timesheets and close out the job. This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={handleRequestHourlyJobCompletion}
                              disabled={requestingCompletion}
                            >
                              {requestingCompletion ? 'Sending…' : 'Confirm'}
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </CardContent>
                  </Card>
                )}
              </>
            )}

            {/* Variations Section - Show for in-progress jobs */}
            {job.status === 'in_progress' && bidAccepted && existingBid && (
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <FileEdit className="h-5 w-5" />
                        Variations & Change Orders
                      </CardTitle>
                      <CardDescription>
                        Request scope changes or review variation requests from the builder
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
                      originalTotal={existingBid.amount}
                      currentTotal={existingBid.amount + (job.variation_total || 0)}
                    />
                  )}
                  <VariationList
                    variations={variations}
                    currentUserId={profile!.id}
                    jobTitle={job.title}
                    isBuilder={false}
                    onRefresh={fetchJobDetails}
                  />
                </CardContent>
              </Card>
            )}

            {/* Activity Log - Show for in-progress or completed jobs with disputes/variations */}
            {(job.status === 'in_progress' || job.status === 'completed') && bidAccepted && (
              <JobActivityLog jobId={job.id} />
            )}

            {/* Escalation Banner - Show for in-progress jobs */}
            {job.status === 'in_progress' && bidAccepted && (
              <EscalationBanner issueType="dispute" />
            )}

            {/* Site Visits */}
            {(job.status === 'open' || job.status === 'in_progress') && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Calendar className="h-5 w-5" />
                    Site Visits
                  </CardTitle>
                  <CardDescription>
                    Request a site inspection — before bidding, before starting, or anytime during the job.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Show existing requests */}
                  {siteVisitRequests.map((request) => (
                    <SiteVisitStatus
                      key={request.id}
                      request={request}
                      onCancel={request.status === 'pending' ? () => handleCancelSiteVisit(request.id) : undefined}
                    />
                  ))}

                  {/* Always allow requesting a new visit if no pending one exists */}
                  {!siteVisitRequests.some(r => r.status === 'pending') && (
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => setSiteVisitDialogOpen(true)}
                    >
                      <Calendar className="h-4 w-4 mr-2" />
                      Request Site Visit
                    </Button>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Review Prompt - Show when job is completed */}
            {job.status === 'completed' && bidAccepted && job.builder && (
              <ReviewPromptCard
                jobId={job.id}
                jobTitle={job.title}
                otherPartyName={job.builder.company_name || job.builder.full_name}
                userType="subcontractor"
                hasSubmittedReview={!!myReview}
                isReviewVisible={myReview?.is_visible ?? false}
                otherPartySubmitted={!!otherReview}
              />
            )}

            {job.builder && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Posted By</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4">
                    <div className="h-12 w-12 bg-primary/10 rounded-full flex items-center justify-center">
                      <Building className="h-6 w-6 text-primary" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          onClick={() => navigate(`/subcontractor/builder/${job.builder_id}`)}
                          className="inline-flex items-center gap-2 cursor-pointer"
                        >
                          <p className="font-medium hover:underline">
                            {builderAccessLevel === 'limited' ? job.builder.full_name : (job.builder.company_name || job.builder.full_name)}
                          </p>
                          <ProfileRatingBadge
                            avgRating={builderRating.avgRating}
                            totalReviews={builderRating.totalReviews}
                            size="sm"
                            profileId={job.builder_id}
                            profileName={builderAccessLevel === 'limited' ? job.builder.full_name : (job.builder.company_name || job.builder.full_name)}
                          />
                        </button>
                      </div>
                      <p className="text-sm text-muted-foreground">{job.builder.full_name}</p>
                    </div>
                  </div>
                  <Button 
                    variant="outline" 
                    className="w-full mt-4"
                    onClick={async () => {
                      if (job.builder) {
                        const conversationId = await startConversation(job.builder.id, id);
                        if (conversationId) {
                          navigate(`/subcontractor/messages?conversation=${conversationId}`);
                        }
                      }
                    }}
                  >
                    <MessageSquare className="h-4 w-4 mr-2" />
                    Message Builder
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  {existingBid ? 'Your Bid' : 'Submit a Bid'}
                </CardTitle>
                {existingBid && (
                  <Badge variant={existingBid.status === 'pending' ? 'secondary' : existingBid.status === 'accepted' ? 'default' : 'destructive'}>
                    {existingBid.status.charAt(0).toUpperCase() + existingBid.status.slice(1)}
                  </Badge>
                )}
              </CardHeader>
              <CardContent>
                {job.status !== 'open' && !bidAccepted ? (
                  <p className="text-muted-foreground text-center py-4">This job is no longer accepting bids</p>
                ) : bidAccepted ? (
                  <div className="text-center py-4 space-y-3">
                    <p className="text-primary font-medium">🎉 Congratulations! Your bid was accepted.</p>
                    {existingBid?.pricing_type === 'hourly' ? (
                      <>
                        <p className="text-2xl font-bold">${existingBid?.hourly_rate?.toLocaleString()}/hr</p>
                        <p className="text-sm text-muted-foreground">Submit timesheets to log your hours</p>
                      </>
                    ) : (
                      <>
                        <p className="text-2xl font-bold">${existingBid?.amount.toLocaleString()}</p>
                        <p className="text-sm text-muted-foreground">
                          {milestones.length > 0 
                            ? `${milestones.filter(m => m.status === 'paid').length} of ${milestones.length} milestones paid`
                            : 'Waiting for builder to set up payment milestones'}
                        </p>
                      </>
                    )}
                  </div>
                ) : existingBid?.status === 'withdrawn' ? (
                  <p className="text-muted-foreground text-center py-4">You have withdrawn your bid for this job</p>
                ) : (
                  <form onSubmit={handleBidFormSubmit} className="space-y-4">
                    {/* Pricing Type Toggle */}
                    <div className="space-y-2">
                      <Label>Pricing Type</Label>
                      <RadioGroup value={pricingType} onValueChange={(v) => setPricingType(v as 'fixed' | 'hourly')} className="flex gap-4">
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="fixed" id="fixed" />
                          <Label htmlFor="fixed" className="cursor-pointer">Fixed Price</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="hourly" id="hourly" />
                          <Label htmlFor="hourly" className="cursor-pointer">Hourly Rate</Label>
                        </div>
                      </RadioGroup>
                    </div>

                    {pricingType === 'fixed' ? (
                      <div className="space-y-2">
                        <Label htmlFor="amount">Your Bid Amount ($)</Label>
                        <Input
                          id="amount"
                          type="number"
                          placeholder="Enter your bid amount"
                          value={bidAmount}
                          onChange={(e) => setBidAmount(e.target.value)}
                          required
                          min="1"
                        />
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {/* Hourly Rate */}
                        <div className="space-y-2">
                          <Label htmlFor="hourlyRate">Hourly Rate ($ per worker)</Label>
                          <Input
                            id="hourlyRate"
                            type="number"
                            placeholder="e.g. 75"
                            value={hourlyRate}
                            onChange={(e) => setHourlyRate(e.target.value)}
                            required
                            min="1"
                          />
                        </div>
                        
                        {/* Workers */}
                        <div className="space-y-2">
                          <Label htmlFor="workers">Number of Workers</Label>
                          <Input
                            id="workers"
                            type="number"
                            placeholder="e.g. 3"
                            value={estimatedWorkers}
                            onChange={(e) => setEstimatedWorkers(e.target.value)}
                            required
                            min="1"
                          />
                        </div>
                        
                        {/* Duration */}
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-2">
                            <Label htmlFor="estDuration">Estimated Duration</Label>
                            <Input
                              id="estDuration"
                              type="number"
                              placeholder="e.g. 40"
                              value={estimatedHours}
                              onChange={(e) => setEstimatedHours(e.target.value)}
                              required
                              min="1"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>Unit</Label>
                            <Select value={durationType} onValueChange={(v) => setDurationType(v as 'hours' | 'days' | 'weeks')}>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="hours">Hours</SelectItem>
                                <SelectItem value="days">Days (8hrs)</SelectItem>
                                <SelectItem value="weeks">Weeks (40hrs)</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        
                        {/* Estimate Breakdown */}
                        {hourlyRateNum > 0 && estimatedHoursNum > 0 && (
                          <div className="p-3 bg-primary/10 rounded-lg border border-primary/20">
                            <p className="text-sm font-medium mb-2">Estimate</p>
                            <div className="text-xs text-muted-foreground space-y-1">
                              <div className="flex justify-between">
                                <span>Rate per hour</span>
                                <span className="tabular-nums">${hourlyRateNum.toLocaleString()}/hr</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Workers</span>
                                <span className="tabular-nums">× {estimatedWorkersNum}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Duration</span>
                                <span className="tabular-nums">{estimatedHoursNum} {durationType} ({totalEstimatedHours} hrs)</span>
                              </div>
                              <div className="flex justify-between pt-1 border-t mt-1 text-sm font-medium text-foreground">
                                <span>Total Estimate</span>
                                <span className="tabular-nums">${totalEstimatedAmount.toLocaleString()}</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {bidAmountNum > 0 && (
                      <div className="space-y-4">
                        {/* GST Toggle for GST Registered businesses */}
                        {isGstRegistered && (
                          <div className="flex items-center justify-between p-3 bg-primary/10 rounded-lg border border-primary/20">
                            <div className="space-y-1">
                              <Label htmlFor="gst-inclusive" className="text-sm font-medium">Amount includes GST</Label>
                              <p className="text-xs text-muted-foreground">
                                {isGstInclusive ? 'Your quote includes 10% GST' : 'GST will be added to your quote'}
                              </p>
                            </div>
                            <Switch
                              id="gst-inclusive"
                              checked={isGstInclusive}
                              onCheckedChange={setIsGstInclusive}
                            />
                          </div>
                        )}

                        {/* Highlight reduced commission when applicable */}
                        {commissionRule.reason !== 'standard' && (
                          <div className="flex items-center gap-2 rounded-lg border border-green-500/30 bg-green-500/10 p-3">
                            <span className="text-green-600 text-sm font-semibold">
                              🎉 Lower fee: {parseFloat((commissionRate * 100).toFixed(1))}%
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {commissionRule.reason === 'large_job'
                                ? `Reduced from 10% — high-value job discount (≥$75k)`
                                : `Reduced from 10% — repeat builder loyalty discount (3+ jobs)`}
                            </span>
                          </div>
                        )}

                        {/* Pricing summary (default view) + expandable breakdown */}
                        <PayoutSummary
                          builderPaysIncGst={payoutBuilderPaysIncGst}
                          buildMatchFeeIncGst={payoutFeeIncGst}
                          youGetPaidNet={payoutYouGetPaidNet}
                          breakdownItems={payoutBreakdownItems}
                        />

                        {!isGstRegistered && (
                          <div className="flex items-center gap-2 p-3 bg-secondary/30 rounded-lg">
                            <GSTRegistrationBadge isRegistered={false} />
                            <span className="text-xs text-muted-foreground">
                              No GST applies to your quotes
                            </span>
                          </div>
                        )}

                        {/* (Commission/GST details are shown inside “View breakdown”) */}

                        {commissionRule.discountApplied && (
                          <p className="text-xs text-muted-foreground">
                            Referral reward applied: {Math.round((1 - commissionRule.finalRate / commissionRule.baseRate) * 100)}% off your commission rate on this job.
                          </p>
                        )}

                        {commissionRule.reason !== 'repeat_3_plus' && commissionRule.reason !== 'large_job' && (
                          <p className="text-xs text-muted-foreground">
                            Complete {Math.max(0, 3 - completedJobsWithBuilder)} more job{Math.max(0, 3 - completedJobsWithBuilder) === 1 ? '' : 's'} with this builder to unlock the 7.5% repeat rate (jobs $75k+ are 5%).
                          </p>
                        )}

                        {/* Proposed Milestones - Only for fixed price */}
                        {pricingType === 'fixed' && (
                          <div className="pt-2 border-t">
                            <ProposedMilestonesForm
                              totalAmount={parseFloat(bidAmount) || 0}
                              milestones={proposedMilestones}
                              onChange={setProposedMilestones}
                            />
                          </div>
                        )}
                      </div>
                    )}
                    {pricingType === 'fixed' && (
                      <div className="space-y-2">
                        <Label htmlFor="days">Estimated Days to Complete</Label>
                        <Input
                          id="days"
                          type="number"
                          placeholder="e.g. 5"
                          value={estimatedDays}
                          onChange={(e) => setEstimatedDays(e.target.value)}
                          min="1"
                        />
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="message">Message to Builder (optional)</Label>
                      <Textarea
                        id="message"
                        placeholder="Describe your experience, approach, or any questions..."
                        value={bidMessage}
                        onChange={(e) => setBidMessage(e.target.value)}
                        rows={3}
                      />
                    </div>

                    <div className="rounded-lg border border-border/60 p-4 space-y-4 bg-muted/20">
                      <p className="text-xs text-muted-foreground italic">
                        Builders prioritise bids with clear scope. Detailed inclusions/exclusions reduce payment disputes.
                      </p>

                      <div className="space-y-2">
                        <Label htmlFor="inclusions">Inclusions (optional)</Label>
                        <Textarea
                          id="inclusions"
                          placeholder="List what's included in your price, e.g. materials, waste removal, clean-up..."
                          value={bidInclusions}
                          onChange={(e) => setBidInclusions(e.target.value)}
                          rows={2}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="exclusions">Exclusions (optional)</Label>
                        <Textarea
                          id="exclusions"
                          placeholder="List anything NOT included in your price, e.g. scaffolding, permits, specific finishes..."
                          value={bidExclusions}
                          onChange={(e) => setBidExclusions(e.target.value)}
                          rows={2}
                        />
                      </div>
                    </div>

                    {/* Quote Validity */}
                    <div className="space-y-2">
                      <Label>Quote Valid For</Label>
                      <Select value={quoteValidityDays} onValueChange={setQuoteValidityDays}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select validity period" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="14">14 days</SelectItem>
                          <SelectItem value="30">30 days</SelectItem>
                          <SelectItem value="60">60 days</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">
                        Your quoted price is valid for this many days from submission.
                      </p>
                    </div>

                    {/* Insurance & Compliance */}
                    {(() => {
                      const today = new Date().toISOString().split('T')[0];
                      const plExpired = insuranceDetails.plExpiry && insuranceDetails.plExpiry < today;
                      const wcExpired = insuranceDetails.wcExpiry && insuranceDetails.wcExpiry < today;
                      const hasExpiredInsurance = (bidInsurancePL && plExpired) || (bidInsuranceWC && wcExpired);

                      return (
                        <div className="rounded-lg border border-border/60 p-4 space-y-4 bg-muted/20">
                          <div className="flex items-center gap-2">
                            <Shield className="h-4 w-4 text-primary" />
                            <Label className="text-sm font-medium">Insurance & Compliance</Label>
                          </div>

                          {hasExpiredInsurance && (
                            <div className="flex items-center gap-2 p-3 bg-destructive/10 border border-destructive/30 rounded-lg">
                              <AlertTriangle className="h-4 w-4 text-destructive shrink-0" />
                              <p className="text-xs text-destructive font-medium">
                                Your insurance has expired. Please update your profile to continue bidding.
                              </p>
                            </div>
                          )}

                          {/* Public Liability */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <Label htmlFor="bid-pl-insurance" className="text-sm cursor-pointer">Public Liability Insurance</Label>
                              <Switch id="bid-pl-insurance" checked={bidInsurancePL} onCheckedChange={setBidInsurancePL} />
                            </div>
                            {bidInsurancePL && (
                              <div className="ml-1 text-xs text-muted-foreground space-y-0.5">
                                <p>
                                  Policy: {insuranceDetails.plPolicyNumber || 'Not provided'}
                                  {insuranceDetails.plExpiry && (
                                    <span className={plExpired ? ' text-destructive font-medium' : ''}>
                                      {' | Expiry: '}{insuranceDetails.plExpiry}{plExpired ? ' (EXPIRED)' : ''}
                                    </span>
                                  )}
                                </p>
                                {insuranceDetails.plUrl && (
                                  <a href={insuranceDetails.plUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">
                                    <ExternalLink className="h-3 w-3" /> View Certificate
                                  </a>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Workers Compensation */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <Label htmlFor="bid-wc-insurance" className="text-sm cursor-pointer">Workers Compensation</Label>
                              <Switch id="bid-wc-insurance" checked={bidInsuranceWC} onCheckedChange={setBidInsuranceWC} />
                            </div>
                            {bidInsuranceWC && (
                              <div className="ml-1 text-xs text-muted-foreground space-y-0.5">
                                <p>
                                  Policy: {insuranceDetails.wcPolicyNumber || 'Not provided'}
                                  {insuranceDetails.wcExpiry && (
                                    <span className={wcExpired ? ' text-destructive font-medium' : ''}>
                                      {' | Expiry: '}{insuranceDetails.wcExpiry}{wcExpired ? ' (EXPIRED)' : ''}
                                    </span>
                                  )}
                                </p>
                                {insuranceDetails.wcUrl && (
                                  <a href={insuranceDetails.wcUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">
                                    <ExternalLink className="h-3 w-3" /> View Certificate
                                  </a>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Professional Indemnity */}
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <Label className="text-sm">Professional Indemnity (PI)</Label>
                              <span className={`text-xs font-medium ${insuranceDetails.piHeld ? 'text-primary' : 'text-muted-foreground'}`}>
                                {insuranceDetails.piHeld ? 'Declared' : 'Not Declared / Held'}
                              </span>
                            </div>
                            {insuranceDetails.piHeld ? (
                              <div className="ml-1 text-xs text-muted-foreground space-y-0.5">
                                <p>
                                  Policy: {insuranceDetails.piPolicyNumber || 'Not provided'}
                                  {insuranceDetails.piExpiry && (
                                    <span>{' | Expiry: '}{insuranceDetails.piExpiry}</span>
                                  )}
                                </p>
                                {insuranceDetails.piUrl && (
                                  <a href={insuranceDetails.piUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-1">
                                    <ExternalLink className="h-3 w-3" /> View Certificate
                                  </a>
                                )}
                              </div>
                            ) : (
                              <p className="ml-1 text-xs text-muted-foreground flex items-center gap-1">
                                <Info className="h-3 w-3 shrink-0" />
                                Note: Professional Indemnity insurance becomes mandatory for NSW registered practitioners from 1 July 2026.
                              </p>
                            )}
                          </div>

                          {job?.insurance_required && !bidInsurancePL && (
                            <p className="text-xs text-amber-600 flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" />
                              This job requires insurance. Your bid may be rejected without it.
                            </p>
                          )}

                          {/* Insurance Warranty Checkbox */}
                          <div className="flex items-start gap-3 pt-2 border-t">
                            <Checkbox
                              id="insurance-warranty"
                              checked={insuranceWarrantyAccepted}
                              onCheckedChange={(checked) => setInsuranceWarrantyAccepted(checked === true)}
                              className="mt-0.5"
                            />
                            <label htmlFor="insurance-warranty" className="text-xs text-muted-foreground cursor-pointer">
                              I warrant that my insurance policies are current, provide adequate coverage for this specific scope of work, and I will maintain this coverage for the duration of the project.
                            </label>
                          </div>
                        </div>
                      );
                    })()}
                    
                    <div className="space-y-2">
                      <Label>Additional Documents (SWMS / Insurance etc.)</Label>
                      <p className="text-xs text-muted-foreground">Attach relevant documents for this job (optional)</p>
                      
                      {(swmsUrl || swmsFile) && (
                        <div className="flex items-center gap-2 p-3 bg-secondary/50 rounded-lg">
                          <FileText className="h-5 w-5 text-primary" />
                          <span className="text-sm flex-1 truncate">
                            {swmsFile ? swmsFile.name : 'Document attached'}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSwmsFile(null);
                              setSwmsUrl(null);
                            }}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                      
                      {!swmsUrl && !swmsFile && (
                        <div className="border-2 border-dashed rounded-lg p-4 text-center">
                          <input
                            type="file"
                            id="swms-upload"
                            accept=".pdf,.doc,.docx"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) setSwmsFile(file);
                            }}
                          />
                          <label htmlFor="swms-upload" className="cursor-pointer">
                            <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                            <p className="text-sm text-muted-foreground">
                              Click to upload document
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              PDF, Word, or image files
                            </p>
                          </label>
                        </div>
                      )}
                    </div>

                    {/* Preview Draft Contract - always available */}
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      disabled={previewingContract}
                      onClick={handlePreviewContract}
                    >
                      <FileText className="h-4 w-4 mr-2" />
                      {previewingContract ? 'Generating Preview...' : 'Preview Draft Contract'}
                    </Button>
                    {!hasPreviewedContract && (
                      <p className="text-xs text-muted-foreground text-center">
                        You must preview the Draft Contract before submitting your bid.
                      </p>
                    )}

                    {/* Terms Acceptance Checkbox */}
                    <div className="flex items-start gap-3 p-3 border rounded-lg bg-secondary/20">
                      <Checkbox
                        id="terms-acceptance"
                        checked={termsAccepted}
                        onCheckedChange={(checked) => setTermsAccepted(checked === true)}
                        disabled={!hasPreviewedContract}
                        className="mt-0.5"
                      />
                      <label htmlFor="terms-acceptance" className={`text-xs cursor-pointer ${!hasPreviewedContract ? 'text-muted-foreground/50' : 'text-muted-foreground'}`}>
                        I have reviewed the Draft Contract and agree that if accepted, this will form a binding contract as per the{" "}
                        <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline text-primary hover:text-primary/80">Terms of Service</a>.
                      </label>
                    </div>

                    {(() => {
                      const today = new Date().toISOString().split('T')[0];
                      const plExpired = bidInsurancePL && insuranceDetails.plExpiry && insuranceDetails.plExpiry < today;
                      const wcExpired = bidInsuranceWC && insuranceDetails.wcExpiry && insuranceDetails.wcExpiry < today;
                      const hasExpiredInsurance = plExpired || wcExpired;
                      return (
                        <Button type="submit" className="w-full" disabled={submitting || !hasPreviewedContract || !termsAccepted || !insuranceWarrantyAccepted || !!hasExpiredInsurance}>
                          {submitting ? 'Submitting...' : existingBid ? 'Update Bid' : 'Submit Bid'}
                        </Button>
                      );
                    })()}
                    {existingBid && existingBid.status === 'pending' && (
                      <Button type="button" variant="outline" className="w-full" onClick={handleWithdrawBid}>
                        Withdraw Bid
                      </Button>
                    )}
                  </form>
                )}

                {/* Scope Skip Warning Dialog */}
                <AlertDialog open={showScopeSkipDialog} onOpenChange={setShowScopeSkipDialog}>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle className="flex items-center gap-2">
                        <AlertTriangle className="h-5 w-5 text-amber-500" />
                        Missing Inclusions & Exclusions
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        Bids with clear inclusions/exclusions are less likely to be disputed and more likely to be accepted. Are you sure you want to skip?
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Go Back & Add Details</AlertDialogCancel>
                      <AlertDialogAction onClick={() => { setShowScopeSkipDialog(false); setShowBidConfirmDialog(true); }}>
                        Submit Without
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>

                {/* Bid Confirmation Dialog */}
                <AlertDialog open={showBidConfirmDialog} onOpenChange={setShowBidConfirmDialog}>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{existingBid ? 'Update Bid?' : 'Submit Bid?'}</AlertDialogTitle>
                      <AlertDialogDescription asChild>
                        <div className="space-y-3">
                          <p>
                            {existingBid 
                              ? 'Are you sure you want to update your bid? The builder will be notified of the changes.'
                              : 'Are you sure you want to submit this bid? You can update your quote until the builder accepts.'}
                          </p>
                          <div className="rounded-md border p-3 bg-muted/50 space-y-1">
                            <p className="text-sm font-medium text-foreground">
                              Total Bid Amount: {formatCurrency(pricingType === 'hourly' ? totalEstimatedAmount : parseFloat(bidAmount) || 0)}
                              {isGstInclusive ? ' (inc. GST)' : ' (+ GST)'}
                              {pricingType === 'hourly' && ' (estimated)'}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Quote valid for {quoteValidityDays} days from submission.
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Note: A BuildMatch fee of {parseFloat((commissionRate * 100).toFixed(1))}% ({formatCurrency(payoutFeeIncGst)}) will be deducted from your final payout.
                            </p>
                          </div>
                          <div className="border-t pt-3 space-y-2">
                            <p className="text-xs text-muted-foreground">
                              By submitting this bid, you agree that if accepted, this will form a binding contract as per the{" "}
                              <button type="button" onClick={() => handlePreviewContract()} disabled={previewingContract} className="underline text-primary hover:text-primary/80 disabled:opacity-50">
                                {previewingContract ? 'Loading...' : 'Draft Agreement'}
                              </button>{" "}
                              and the BuildMatch{" "}
                              <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline text-primary hover:text-primary/80">Terms of Service</a>.
                            </p>
                            <ul className="text-xs text-muted-foreground space-y-1.5">
                              <li className="flex items-start gap-2">
                                <Check className="h-3.5 w-3.5 mt-0.5 text-primary shrink-0" />
                                Contract and receive all payments exclusively via BuildMatch.
                              </li>
                              <li className="flex items-start gap-2">
                                <Check className="h-3.5 w-3.5 mt-0.5 text-primary shrink-0" />
                                The Milestone Schedule as outlined in your bid.
                              </li>
                              <li className="flex items-start gap-2">
                                <Check className="h-3.5 w-3.5 mt-0.5 text-primary shrink-0" />
                                The BuildMatch Master Terms of Service.
                              </li>
                            </ul>
                          </div>
                        </div>
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => { setShowBidConfirmDialog(false); handleSubmitBid(); }}>
                        {existingBid ? 'Confirm Update' : 'Confirm Submission'}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
      {/* Site Visit Request Dialog */}
      {job && (
        <SiteVisitRequestDialog
          open={siteVisitDialogOpen}
          onOpenChange={setSiteVisitDialogOpen}
          onSubmit={handleSubmitSiteVisit}
          jobTitle={job.title}
          jobLocation={`${job.suburb ? job.suburb + ', ' : ''}${job.state || job.location}`}
          loading={submittingSiteVisit}
        />
      )}
      
      {/* Milestone Complete Dialog */}
      <MilestoneCompleteDialog
        milestone={milestoneToComplete}
        open={showMilestoneCompleteDialog}
        onOpenChange={setShowMilestoneCompleteDialog}
        onComplete={handleMarkMilestoneComplete}
      />

      {/* Variation Request Dialog */}
      {job && profile && existingBid && (
        <VariationRequestDialog
          open={variationDialogOpen}
          onOpenChange={setVariationDialogOpen}
          jobId={job.id}
          jobTitle={job.title}
          requesterId={profile.id}
          otherPartyId={job.builder_id}
          otherPartyRole="builder"
          currentTotal={existingBid.amount + (job.variation_total || 0)}
          milestones={milestones.map(m => ({ id: m.id, title: m.title, amount: m.amount, order_index: m.order_index }))}
          onSuccess={fetchJobDetails}
        />
      )}

      {/* Dispute Response Dialog */}
      {selectedDispute && (
        <DisputeResponseDialog
          open={disputeResponseDialogOpen}
          onOpenChange={setDisputeResponseDialogOpen}
          dispute={selectedDispute}
          onSuccess={() => {
            refetchDisputes();
            fetchJobDetails();
          }}
        />
      )}
    </PortalLayout>
  );
}
