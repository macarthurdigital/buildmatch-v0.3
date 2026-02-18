'use client'
import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { AlertCircle, Flag } from 'lucide-react';
import type { JobMilestone } from './MilestoneList';
import { DisputeDialog } from '@/components/trust-safety/DisputeDialog';

interface MilestoneDisputeDialogProps {
  milestone: JobMilestone | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: string;
  jobTitle: string;
  reporterId: string;
  reportedPartyId?: string;
  reportedPartyName?: string;
  onSuccess?: () => void;
}

export default function MilestoneDisputeDialog({
  milestone,
  open,
  onOpenChange,
  jobId,
  jobTitle,
  reporterId,
  reportedPartyId,
  reportedPartyName,
  onSuccess,
}: MilestoneDisputeDialogProps) {
  const [showDisputeForm, setShowDisputeForm] = useState(false);

  const handleProceed = () => {
    onOpenChange(false);
    setShowDisputeForm(true);
  };

  const handleDisputeSuccess = () => {
    setShowDisputeForm(false);
    onSuccess?.();
  };

  const handleClose = () => {
    onOpenChange(false);
    setShowDisputeForm(false);
  };

  return (
    <>
      {/* Confirmation Dialog */}
      <AlertDialog open={open} onOpenChange={onOpenChange}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-orange-500" />
              Raise a Dispute?
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-4 text-left">
                <div className="p-4 bg-muted/50 rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="font-medium text-foreground">{milestone?.title}</span>
                    <span className="text-lg font-bold text-primary">
                      ${milestone?.amount.toLocaleString()}
                    </span>
                  </div>
                  {milestone?.description && (
                    <p className="text-sm text-muted-foreground mt-1">{milestone.description}</p>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="flex items-start gap-3 p-3 bg-orange-500/10 rounded-lg">
                    <Flag className="h-5 w-5 text-orange-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-foreground text-sm">What happens next?</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        You'll be asked to describe the issue and our dispute resolution team will review it within 48 hours.
                      </p>
                    </div>
                  </div>

                  <p className="text-sm text-muted-foreground">
                    BuildMatch provides a structured, transparent process to help resolve milestone disputes fairly, using documented evidence from the job.
                  </p>

                  <p className="text-xs text-muted-foreground">
                    Before raising a dispute, consider contacting the subcontractor directly to resolve the issue. Disputes should be used when direct communication has failed.
                  </p>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter className="gap-2 sm:gap-0">
            <Button 
              variant="outline" 
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleProceed}
              className="bg-orange-600 hover:bg-orange-700"
            >
              <Flag className="h-4 w-4 mr-2" />
              Continue to Dispute
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Full Dispute Dialog */}
      <DisputeDialog
        open={showDisputeForm}
        onOpenChange={(isOpen) => {
          setShowDisputeForm(isOpen);
          if (!isOpen) handleClose();
        }}
        jobId={jobId}
        jobTitle={jobTitle}
        reporterId={reporterId}
        reportedPartyId={reportedPartyId}
        reportedPartyName={reportedPartyName}
        milestoneId={milestone?.id}
        milestoneTitle={milestone?.title}
        milestoneAmount={milestone?.amount}
        disputeType="fixed"
        onSuccess={handleDisputeSuccess}
      />
    </>
  );
}
