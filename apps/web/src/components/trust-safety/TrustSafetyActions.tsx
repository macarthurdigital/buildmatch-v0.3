'use client';

import { useState } from 'react';
import { MoreHorizontal, Flag, XCircle, UserX, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ReportNoShowDialog } from './ReportNoShowDialog';
import { DisputeDialog } from './DisputeDialog';
import { JobCancellationDialog } from './JobCancellationDialog';

interface TrustSafetyActionsProps {
  jobId: string;
  jobTitle: string;
  jobStatus: string;
  currentUserProfileId: string;
  currentUserRole: 'builder' | 'subcontractor';
  otherPartyProfileId?: string;
  otherPartyName?: string;
  hasPaidMilestones?: boolean;
  onJobCancelled?: () => void;
  onIssueReported?: () => void;
}

export function TrustSafetyActions({
  jobId,
  jobTitle,
  jobStatus,
  currentUserProfileId,
  currentUserRole,
  otherPartyProfileId,
  otherPartyName,
  hasPaidMilestones = false,
  onJobCancelled,
  onIssueReported,
}: TrustSafetyActionsProps) {
  const [showNoShowDialog, setShowNoShowDialog] = useState(false);
  const [showDisputeDialog, setShowDisputeDialog] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);

  const isInProgress = jobStatus === 'in_progress';
  const isOpen = jobStatus === 'open';
  const canReportNoShow = isInProgress && otherPartyProfileId;
  const canRaiseDispute = isInProgress;
  const canCancel = isOpen || isInProgress;

  if (!canReportNoShow && !canRaiseDispute && !canCancel) {
    return null;
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="gap-2">
            <MoreHorizontal className="h-4 w-4" />
            Actions
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {canReportNoShow && (
            <DropdownMenuItem onClick={() => setShowNoShowDialog(true)} className="text-destructive">
              <UserX className="h-4 w-4 mr-2" />
              Report No-Show
            </DropdownMenuItem>
          )}
          
          {canRaiseDispute && (
            <DropdownMenuItem onClick={() => setShowDisputeDialog(true)} className="text-orange-600">
              <Flag className="h-4 w-4 mr-2" />
              Raise Dispute
            </DropdownMenuItem>
          )}

          {(canReportNoShow || canRaiseDispute) && canCancel && <DropdownMenuSeparator />}

          {canCancel && (
            <DropdownMenuItem onClick={() => setShowCancelDialog(true)} className="text-destructive">
              <XCircle className="h-4 w-4 mr-2" />
              Cancel Job
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {canReportNoShow && otherPartyProfileId && otherPartyName && (
        <ReportNoShowDialog
          open={showNoShowDialog}
          onOpenChange={setShowNoShowDialog}
          jobId={jobId}
          jobTitle={jobTitle}
          reporterId={currentUserProfileId}
          reportedPartyId={otherPartyProfileId}
          reportedPartyName={otherPartyName}
          onSuccess={onIssueReported}
        />
      )}

      {canRaiseDispute && (
        <DisputeDialog
          open={showDisputeDialog}
          onOpenChange={setShowDisputeDialog}
          jobId={jobId}
          jobTitle={jobTitle}
          reporterId={currentUserProfileId}
          reportedPartyId={otherPartyProfileId}
          reportedPartyName={otherPartyName}
          onSuccess={onIssueReported}
        />
      )}

      {canCancel && (
        <JobCancellationDialog
          open={showCancelDialog}
          onOpenChange={setShowCancelDialog}
          jobId={jobId}
          jobTitle={jobTitle}
          jobStatus={jobStatus}
          cancellerProfileId={currentUserProfileId}
          cancellerRole={currentUserRole}
          otherPartyProfileId={otherPartyProfileId}
          otherPartyName={otherPartyName}
          hasPaidMilestones={hasPaidMilestones}
          onSuccess={onJobCancelled}
        />
      )}
    </>
  );
}
