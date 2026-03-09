import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { format } from 'date-fns';
import { 
  AlertTriangle, 
  DollarSign, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Scale, 
  FileEdit,
  ArrowRight,
  MessageSquare,
  Gavel
} from 'lucide-react';
import { logger } from '@/lib/logger';

interface ActivityEntry {
  id: string;
  type: 'dispute_raised' | 'dispute_response' | 'dispute_resolved' | 'dispute_mediation' | 'dispute_arbitration' |
        'amount_proposed' | 'amount_accepted' | 'amount_counter' |
        'variation_created' | 'variation_approved' | 'variation_rejected' |
        'milestone_changed';
  timestamp: string;
  title: string;
  description: string;
  oldValue?: number;
  newValue?: number;
  actor?: string;
  icon: React.ReactNode;
  variant: 'default' | 'warning' | 'success' | 'error' | 'info';
}

interface JobActivityLogProps {
  jobId: string;
}

export default function JobActivityLog({ jobId }: JobActivityLogProps) {
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (jobId) {
      fetchActivityLog();
    }
  }, [jobId]);

  const fetchActivityLog = async () => {
    setLoading(true);
    const entries: ActivityEntry[] = [];

    try {
      // Fetch disputes with their history
      const { data: disputes, error: disputeError } = await supabase
        .from('job_issues')
        .select(`
          *,
          reporter:profiles!job_issues_reporter_id_fkey(full_name, company_name),
          reported_party:profiles!job_issues_reported_party_id_fkey(full_name, company_name),
          milestone:job_milestones!job_issues_milestone_id_fkey(title, amount)
        `)
        .eq('job_id', jobId)
        .order('created_at', { ascending: false });

      if (disputeError) throw disputeError;

      // Process disputes into activity entries
      disputes?.forEach((dispute: any) => {
        const reporterName = dispute.reporter?.company_name || dispute.reporter?.full_name || 'Unknown';
        const reportedName = dispute.reported_party?.company_name || dispute.reported_party?.full_name || 'Unknown';

        // Dispute raised
        entries.push({
          id: `dispute-raised-${dispute.id}`,
          type: 'dispute_raised',
          timestamp: dispute.created_at,
          title: 'Dispute Raised',
          description: `${reporterName} raised a dispute: "${dispute.title}"${dispute.milestone ? ` on milestone "${dispute.milestone.title}"` : ''}`,
          icon: <AlertTriangle className="h-4 w-4" />,
          variant: 'warning',
          actor: reporterName,
        });

        // Proposed amount (if any)
        if (dispute.proposed_amount !== null && dispute.proposed_at) {
          const originalAmount = dispute.milestone?.amount;
          entries.push({
            id: `amount-proposed-${dispute.id}`,
            type: 'amount_proposed',
            timestamp: dispute.proposed_at,
            title: 'Adjusted Amount Proposed',
            description: originalAmount 
              ? `Proposed changing milestone from $${originalAmount.toLocaleString()} to $${dispute.proposed_amount.toLocaleString()}`
              : `Proposed adjusted amount: $${dispute.proposed_amount.toLocaleString()}`,
            oldValue: originalAmount,
            newValue: dispute.proposed_amount,
            icon: <DollarSign className="h-4 w-4" />,
            variant: 'info',
            actor: reporterName,
          });
        }

        // Response received
        if (dispute.responded_at && dispute.response_type) {
          if (dispute.response_type === 'accepted') {
            entries.push({
              id: `dispute-accepted-${dispute.id}`,
              type: 'amount_accepted',
              timestamp: dispute.responded_at,
              title: dispute.proposed_amount ? 'Proposed Amount Accepted' : 'Dispute Accepted',
              description: dispute.proposed_amount 
                ? `${reportedName} accepted the adjusted amount of $${dispute.proposed_amount.toLocaleString()}`
                : `${reportedName} accepted the dispute`,
              newValue: dispute.proposed_amount,
              icon: <CheckCircle className="h-4 w-4" />,
              variant: 'success',
              actor: reportedName,
            });
          } else if (dispute.response_type === 'declined') {
            // Check if it was a counter-proposal
            if (dispute.status === 'awaiting_counter_response') {
              entries.push({
                id: `amount-counter-${dispute.id}`,
                type: 'amount_counter',
                timestamp: dispute.responded_at,
                title: 'Counter-Proposal Submitted',
                description: `${reportedName} counter-proposed $${dispute.proposed_amount?.toLocaleString()}`,
                newValue: dispute.proposed_amount,
                icon: <MessageSquare className="h-4 w-4" />,
                variant: 'info',
                actor: reportedName,
              });
            } else {
              entries.push({
                id: `dispute-declined-${dispute.id}`,
                type: 'dispute_response',
                timestamp: dispute.responded_at,
                title: 'Dispute Declined',
                description: `${reportedName} declined the ${dispute.proposed_amount ? 'proposed amount' : 'dispute'}`,
                icon: <XCircle className="h-4 w-4" />,
                variant: 'error',
                actor: reportedName,
              });
            }
          }
        }

        // Mediation started
        if (dispute.mediation_started_at) {
          entries.push({
            id: `mediation-${dispute.id}`,
            type: 'dispute_mediation',
            timestamp: dispute.mediation_started_at,
            title: 'Mediation Started',
            description: 'Case escalated to mediation for review',
            icon: <Scale className="h-4 w-4" />,
            variant: 'warning',
          });
        }

        // Arbitration started
        if (dispute.arbitration_started_at) {
          entries.push({
            id: `arbitration-${dispute.id}`,
            type: 'dispute_arbitration',
            timestamp: dispute.arbitration_started_at,
            title: 'Arbitration Started',
            description: 'Case escalated to binding arbitration',
            icon: <Gavel className="h-4 w-4" />,
            variant: 'warning',
          });
        }

        // Dispute resolved
        if (dispute.resolved_at && dispute.status === 'resolved') {
          entries.push({
            id: `dispute-resolved-${dispute.id}`,
            type: 'dispute_resolved',
            timestamp: dispute.resolved_at,
            title: 'Dispute Resolved',
            description: dispute.resolution || 'Dispute has been resolved',
            icon: <CheckCircle className="h-4 w-4" />,
            variant: 'success',
          });
        }
      });

      // Fetch variation history
      const { data: variationHistory, error: variationError } = await supabase
        .from('job_variation_history')
        .select(`
          *,
          performer:profiles!job_variation_history_performed_by_fkey(full_name, company_name),
          variation:job_variations!job_variation_history_variation_id_fkey(
            title,
            amount_change,
            milestone:job_milestones!job_variations_milestone_id_fkey(title)
          )
        `)
        .eq('variation_id', jobId) // This won't work - need to join through variations
        .order('created_at', { ascending: false });

      // Actually need to fetch variations first, then their history
      const { data: variations, error: varError } = await supabase
        .from('job_variations')
        .select(`
          id,
          title,
          amount_change,
          days_change,
          status,
          created_at,
          reviewed_at,
          requester:profiles!job_variations_requested_by_fkey(full_name, company_name),
          reviewer:profiles!job_variations_reviewed_by_fkey(full_name, company_name),
          milestone:job_milestones!job_variations_milestone_id_fkey(title, amount)
        `)
        .eq('job_id', jobId)
        .order('created_at', { ascending: false });

      if (varError) throw varError;

      variations?.forEach((variation: any) => {
        const requesterName = variation.requester?.company_name || variation.requester?.full_name || 'Unknown';
        const reviewerName = variation.reviewer?.company_name || variation.reviewer?.full_name;

        // Variation created
        entries.push({
          id: `variation-created-${variation.id}`,
          type: 'variation_created',
          timestamp: variation.created_at,
          title: 'Variation Proposed & Signed',
          description: `${requesterName} proposed and signed "${variation.title}"${variation.milestone ? ` on milestone "${variation.milestone.title}"` : ''}`,
          newValue: variation.amount_change,
          icon: <FileEdit className="h-4 w-4" />,
          variant: 'info',
          actor: requesterName,
        });

        // Variation reviewed
        if (variation.reviewed_at && variation.status !== 'pending') {
          const approved = variation.status === 'approved';
          const milestoneInfo = variation.milestone 
            ? ` (Milestone "${variation.milestone.title}" adjusted by $${Math.abs(variation.amount_change).toLocaleString()})`
            : '';
          
          entries.push({
            id: `variation-reviewed-${variation.id}`,
            type: approved ? 'variation_approved' : 'variation_rejected',
            timestamp: variation.reviewed_at,
            title: approved ? 'Variation Fully Approved' : 'Variation Rejected',
            description: approved
              ? `${reviewerName || 'Unknown'} gave final approval to "${variation.title}"${milestoneInfo}`
              : `${reviewerName || 'Unknown'} rejected "${variation.title}"`,
            oldValue: variation.milestone?.amount,
            newValue: approved && variation.milestone ? variation.milestone.amount + variation.amount_change : undefined,
            icon: approved ? <CheckCircle className="h-4 w-4" /> : <XCircle className="h-4 w-4" />,
            variant: approved ? 'success' : 'error',
            actor: reviewerName,
          });
        }
      });

      // Sort all entries by timestamp (most recent first)
      entries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      setActivities(entries);
    } catch (error) {
      logger.error('Error fetching activity log:', error);
    } finally {
      setLoading(false);
    }
  };

  const getVariantStyles = (variant: ActivityEntry['variant']) => {
    switch (variant) {
      case 'warning':
        return 'bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300';
      case 'success':
        return 'bg-green-50 dark:bg-green-950 border-green-200 dark:border-green-800 text-green-700 dark:text-green-300';
      case 'error':
        return 'bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300';
      case 'info':
        return 'bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300';
      default:
        return 'bg-muted/50 border-border text-muted-foreground';
    }
  };

  const getIconColor = (variant: ActivityEntry['variant']) => {
    switch (variant) {
      case 'warning':
        return 'text-amber-600';
      case 'success':
        return 'text-green-600';
      case 'error':
        return 'text-red-600';
      case 'info':
        return 'text-blue-600';
      default:
        return 'text-muted-foreground';
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Activity Log
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-muted animate-pulse rounded" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (activities.length === 0) {
    return null; // Don't show the card if there's no activity
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Clock className="h-4 w-4" />
          Dispute & Change Log
          <Badge variant="secondary" className="ml-auto">
            {activities.length} {activities.length === 1 ? 'event' : 'events'}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className={activities.length > 5 ? "max-h-[420px]" : ""}>
          <div className="relative">
            {/* Timeline line */}
            <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-border" />

            <div className="space-y-3">
              {activities.map((activity, index) => (
                <div key={activity.id} className="relative pl-10">
                  {/* Timeline dot */}
                  <div className={`absolute left-2 top-3 w-4 h-4 rounded-full bg-background border-2 border-border flex items-center justify-center ${getIconColor(activity.variant)}`}>
                    {activity.icon}
                  </div>

                  <div className={`rounded-lg border p-3 ${getVariantStyles(activity.variant)}`}>
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <span className="font-medium text-sm">{activity.title}</span>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {format(new Date(activity.timestamp), 'MMM d, h:mm a')}
                      </span>
                    </div>
                    
                    <p className="text-sm opacity-90">{activity.description}</p>

                    {/* Show amount change if applicable */}
                    {activity.oldValue !== undefined && activity.newValue !== undefined && (
                      <div className="flex items-center gap-2 mt-2 text-xs font-medium">
                        <span className="line-through opacity-60">${activity.oldValue.toLocaleString()}</span>
                        <ArrowRight className="h-3 w-3" />
                        <span>${activity.newValue.toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
