'use client';

import { useState } from 'react';
import { format } from 'date-fns';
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
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CalendarIcon, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { createNotification, getUserIdFromProfileId } from '@/lib/notifications';

interface ReportNoShowDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: string;
  jobTitle: string;
  reporterId: string;
  reportedPartyId: string;
  reportedPartyName: string;
  onSuccess?: () => void;
}

export function ReportNoShowDialog({
  open,
  onOpenChange,
  jobId,
  jobTitle,
  reporterId,
  reportedPartyId,
  reportedPartyName,
  onSuccess,
}: ReportNoShowDialogProps) {
  const [noShowDate, setNoShowDate] = useState<Date>();
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!noShowDate) {
      toast.error('Please select the date of the no-show');
      return;
    }
    if (!description.trim()) {
      toast.error('Please provide details about the no-show');
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.from('job_issues').insert({
        job_id: jobId,
        reporter_id: reporterId,
        reported_party_id: reportedPartyId,
        issue_type: 'no_show',
        title: `No-show reported for ${jobTitle}`,
        description: `No-show date: ${format(noShowDate, 'PPP')}\n\n${description}`,
      });

      if (error) throw error;

      // Send notification to the reported party
      try {
        const reportedPartyUserId = await getUserIdFromProfileId(reportedPartyId);
        if (reportedPartyUserId) {
          await createNotification({
            userId: reportedPartyUserId,
            type: 'no_show_reported',
            title: 'No-Show Report Filed',
            message: `A no-show has been reported for "${jobTitle}". You have 5 days to respond with your side of the story.`,
            link: `/subcontractor/projects/${jobId}`,
            jobId: jobId,
          });
        }
      } catch (notifError) {
        console.error('Failed to send no-show notification:', notifError);
        // Don't fail the whole operation if notification fails
      }

      toast.success('No-show report submitted', {
        description: 'Our team will review this and follow up within 24-48 hours.',
      });
      onOpenChange(false);
      setNoShowDate(undefined);
      setDescription('');
      onSuccess?.();
    } catch (error) {
      console.error('Error submitting no-show report:', error);
      toast.error('Failed to submit report. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Report No-Show
          </DialogTitle>
          <DialogDescription>
            Report that {reportedPartyName} did not show up for scheduled work on "{jobTitle}".
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Date of No-Show *</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    'w-full justify-start text-left font-normal',
                    !noShowDate && 'text-muted-foreground'
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {noShowDate ? format(noShowDate, 'PPP') : 'Select date'}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={noShowDate}
                  onSelect={setNoShowDate}
                  disabled={(date) => date > new Date()}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">What happened? *</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Please describe the situation. Include any communication attempts and the impact on your project..."
              rows={4}
            />
          </div>

          <div className="rounded-lg bg-muted p-4 text-sm">
            <p className="font-medium mb-2">What happens next?</p>
            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
              <li>Our team will review your report within 24-48 hours</li>
              <li>We'll contact the other party for their response</li>
              <li>If verified, this may affect their platform reputation</li>
              <li>You'll receive updates via email and notifications</li>
            </ul>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting} variant="destructive">
            {isSubmitting ? 'Submitting...' : 'Submit Report'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
