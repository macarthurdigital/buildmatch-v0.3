'use client'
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
import { AlertCircle, Upload } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface DisputeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: string;
  jobTitle: string;
  reporterId: string;
  reportedPartyId?: string;
  reportedPartyName?: string;
  milestoneTitle?: string;
  onSuccess?: () => void;
}

type DisputeCategory = 'quality' | 'payment' | 'communication' | 'safety' | 'other';

const DISPUTE_CATEGORIES: { value: DisputeCategory; label: string; description: string }[] = [
  { value: 'quality', label: 'Work Quality', description: 'Issues with the quality of work delivered' },
  { value: 'payment', label: 'Payment Issue', description: 'Disputes about payment terms or amounts' },
  { value: 'communication', label: 'Communication', description: 'Lack of communication or misunderstandings' },
  { value: 'safety', label: 'Safety Concern', description: 'Safety violations or concerns on site' },
  { value: 'other', label: 'Other', description: 'Other issues not listed above' },
];

export function DisputeDialog({
  open,
  onOpenChange,
  jobId,
  jobTitle,
  reporterId,
  reportedPartyId,
  reportedPartyName,
  milestoneTitle,
  onSuccess,
}: DisputeDialogProps) {
  const [category, setCategory] = useState<DisputeCategory | ''>('');
  const [description, setDescription] = useState('');
  const [desiredOutcome, setDesiredOutcome] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!category) {
      toast.error('Please select a dispute category');
      return;
    }
    if (!description.trim()) {
      toast.error('Please describe the issue');
      return;
    }

    setIsSubmitting(true);
    try {
      const title = milestoneTitle 
        ? `Dispute: ${milestoneTitle} - ${jobTitle}`
        : `Dispute raised for ${jobTitle}`;

      const fullDescription = `Category: ${DISPUTE_CATEGORIES.find(c => c.value === category)?.label}\n\n${description}${desiredOutcome ? `\n\nDesired Outcome:\n${desiredOutcome}` : ''}`;

      const { error } = await supabase.from('job_issues').insert({
        job_id: jobId,
        reporter_id: reporterId,
        reported_party_id: reportedPartyId || null,
        issue_type: category === 'other' ? 'dispute' : category,
        title,
        description: fullDescription,
      });

      if (error) throw error;

      toast.success('Dispute submitted successfully', {
        description: 'Our dispute resolution team will review this within 48 hours.',
      });
      onOpenChange(false);
      setCategory('');
      setDescription('');
      setDesiredOutcome('');
      onSuccess?.();
    } catch (error) {
      console.error('Error submitting dispute:', error);
      toast.error('Failed to submit dispute. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[550px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-orange-500" />
            Raise a Dispute
          </DialogTitle>
          <DialogDescription>
            {milestoneTitle 
              ? `File a dispute for milestone "${milestoneTitle}" on job "${jobTitle}".`
              : `File a dispute for job "${jobTitle}".`}
            {reportedPartyName && ` This will be regarding ${reportedPartyName}.`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Dispute Category *</Label>
            <Select value={category} onValueChange={(v) => setCategory(v as DisputeCategory)}>
              <SelectTrigger>
                <SelectValue placeholder="Select the type of issue" />
              </SelectTrigger>
              <SelectContent>
                {DISPUTE_CATEGORIES.map((cat) => (
                  <SelectItem key={cat.value} value={cat.value}>
                    <div>
                      <div className="font-medium">{cat.label}</div>
                      <div className="text-xs text-muted-foreground">{cat.description}</div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Describe the Issue *</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Please provide a detailed description of the issue, including relevant dates, communications, and any evidence you have..."
              rows={4}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="outcome">Desired Outcome (Optional)</Label>
            <Textarea
              id="outcome"
              value={desiredOutcome}
              onChange={(e) => setDesiredOutcome(e.target.value)}
              placeholder="What resolution would you like to see? (e.g., work to be redone, partial refund, etc.)"
              rows={2}
            />
          </div>

          <div className="rounded-lg border border-orange-200 bg-orange-50 p-4 text-sm dark:border-orange-900 dark:bg-orange-950">
            <p className="font-medium text-orange-800 dark:text-orange-200 mb-2">Dispute Resolution Process</p>
            <ol className="list-decimal list-inside space-y-1 text-orange-700 dark:text-orange-300">
              <li>Our team reviews your dispute within 48 hours</li>
              <li>Both parties will be contacted for their perspective</li>
              <li>Evidence and documentation will be reviewed</li>
              <li>A fair resolution will be proposed</li>
              <li>If unresolved, escalation options are available</li>
            </ol>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isSubmitting} className="bg-orange-600 hover:bg-orange-700">
            {isSubmitting ? 'Submitting...' : 'Submit Dispute'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
