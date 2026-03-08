'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { XCircle, AlertTriangle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { createNotification, getUserIdFromProfileId } from '@/lib/notifications';

interface JobCancellationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: string;
  jobTitle: string;
  jobStatus: string;
  cancellerProfileId: string;
  cancellerRole: 'builder' | 'subcontractor';
  otherPartyProfileId?: string;
  otherPartyName?: string;
  hasPaidMilestones?: boolean;
  onSuccess?: () => void;
}

type CancellationReason = 
  | 'project_cancelled'
  | 'budget_constraints'
  | 'timeline_issues'
  | 'found_alternative'
  | 'unresponsive_party'
  | 'quality_concerns'
  | 'personal_reasons'
  | 'other';

const CANCELLATION_REASONS: { value: CancellationReason; label: string }[] = [
  { value: 'project_cancelled', label: 'Project cancelled by client' },
  { value: 'budget_constraints', label: 'Budget constraints' },
  { value: 'timeline_issues', label: 'Timeline/scheduling issues' },
  { value: 'found_alternative', label: 'Found alternative solution' },
  { value: 'unresponsive_party', label: 'Other party unresponsive' },
  { value: 'quality_concerns', label: 'Quality concerns' },
  { value: 'personal_reasons', label: 'Personal/business reasons' },
  { value: 'other', label: 'Other reason' },
];

export function JobCancellationDialog({
  open,
  onOpenChange,
  jobId,
  jobTitle,
  jobStatus,
  cancellerProfileId,
  cancellerRole,
  otherPartyProfileId,
  otherPartyName,
  hasPaidMilestones = false,
  onSuccess,
}: JobCancellationDialogProps) {
  const [reason, setReason] = useState<CancellationReason | ''>('');
  const [additionalDetails, setAdditionalDetails] = useState('');
  const [acknowledgeConsequences, setAcknowledgeConsequences] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isInProgress = jobStatus === 'in_progress';

  const handleSubmit = async () => {
    if (!reason) {
      toast.error('Please select a cancellation reason');
      return;
    }
    if (!acknowledgeConsequences) {
      toast.error('Please acknowledge the cancellation consequences');
      return;
    }

    setIsSubmitting(true);
    try {
      // Create issue record for tracking
      const { error: issueError } = await supabase.from('job_issues').insert({
        job_id: jobId,
        reporter_id: cancellerProfileId,
        reported_party_id: null, // Cancellation isn't blaming anyone
        issue_type: 'cancellation',
        title: `Job cancelled: ${jobTitle}`,
        description: `Cancelled by: ${cancellerRole}\nReason: ${CANCELLATION_REASONS.find(r => r.value === reason)?.label}\n\n${additionalDetails || 'No additional details provided.'}`,
        status: 'closed', // Cancellations are immediately closed
      });

      if (issueError) throw issueError;

      // Update job status to cancelled
      const { error: jobError } = await supabase
        .from('jobs')
        .update({ status: 'cancelled' })
        .eq('id', jobId);

      if (jobError) throw jobError;

      // Notify the other party if there is one
      if (otherPartyProfileId) {
        const otherPartyUserId = await getUserIdFromProfileId(otherPartyProfileId);
        if (otherPartyUserId) {
          await createNotification({
            userId: otherPartyUserId,
            type: 'job_updated',
            title: 'Job Cancelled',
            message: `The job "${jobTitle}" has been cancelled by the ${cancellerRole}.`,
            link: cancellerRole === 'builder' ? `/subcontractor/jobs/${jobId}` : `/builder/jobs/${jobId}`,
            jobId,
          });
        }
      }

      toast.success('Job cancelled successfully', {
        description: hasPaidMilestones 
          ? 'Any outstanding payments will be handled separately.' 
          : 'The job has been closed.',
      });
      onOpenChange(false);
      setReason('');
      setAdditionalDetails('');
      setAcknowledgeConsequences(false);
      onSuccess?.();
    } catch (error) {
      console.error('Error cancelling job:', error);
      toast.error('Failed to cancel job. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <XCircle className="h-5 w-5 text-destructive" />
            Cancel Job
          </DialogTitle>
          <DialogDescription>
            You are about to cancel the job "{jobTitle}".
            {otherPartyName && ` ${otherPartyName} will be notified of this cancellation.`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {isInProgress && (
            <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm">
              <div className="flex gap-2">
                <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-destructive">Warning: Work in Progress</p>
                  <p className="text-muted-foreground mt-1">
                    This job is currently in progress. Cancelling may have financial and reputational implications.
                    {hasPaidMilestones && ' There are already paid milestones on this job.'}
                  </p>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <Label>Reason for Cancellation *</Label>
            <Select value={reason} onValueChange={(v) => setReason(v as CancellationReason)}>
              <SelectTrigger>
                <SelectValue placeholder="Select a reason" />
              </SelectTrigger>
              <SelectContent>
                {CANCELLATION_REASONS.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="details">Additional Details (Optional)</Label>
            <Textarea
              id="details"
              value={additionalDetails}
              onChange={(e) => setAdditionalDetails(e.target.value)}
              placeholder="Provide any additional context that might be helpful..."
              rows={3}
            />
          </div>

          <div className="rounded-lg bg-muted p-4 text-sm space-y-2">
            <p className="font-medium">What happens when you cancel:</p>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              <li>The job will be marked as cancelled</li>
              <li>{otherPartyName ? `${otherPartyName} will be notified` : 'All bidders will be notified'}</li>
              <li>This action will be recorded on your account</li>
              {hasPaidMilestones && <li>Paid milestones remain settled; unpaid work may require resolution</li>}
              <li>Frequent cancellations may affect your platform reputation</li>
            </ul>
          </div>

          <div className="flex items-start space-x-2">
            <Checkbox
              id="acknowledge"
              checked={acknowledgeConsequences}
              onCheckedChange={(checked) => setAcknowledgeConsequences(checked === true)}
            />
            <label
              htmlFor="acknowledge"
              className="text-sm leading-tight cursor-pointer"
            >
              I understand the consequences and wish to proceed with the cancellation
            </label>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Keep Job
          </Button>
          <Button 
            onClick={handleSubmit} 
            disabled={isSubmitting || !acknowledgeConsequences} 
            variant="destructive"
          >
            {isSubmitting ? 'Cancelling...' : 'Cancel Job'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
