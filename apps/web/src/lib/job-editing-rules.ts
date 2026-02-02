import { type JobStatus } from './types';

export interface EditingRules {
  canEdit: boolean;
  canEditTradeType: boolean;
  canEditBudget: boolean;
  notifyBidders: boolean;
  message: string;
  severity: 'info' | 'warning' | 'error';
}

export function getEditingRules(
  status: JobStatus,
  hasBids: boolean,
  hasAcceptedBid: boolean
): EditingRules {
  if (status === 'completed') {
    return {
      canEdit: false,
      canEditTradeType: false,
      canEditBudget: false,
      notifyBidders: false,
      message: 'Completed jobs cannot be edited.',
      severity: 'error'
    };
  }

  if (status === 'cancelled') {
    return {
      canEdit: false,
      canEditTradeType: false,
      canEditBudget: false,
      notifyBidders: false,
      message: 'Cancelled jobs cannot be edited.',
      severity: 'error'
    };
  }

  if (status === 'in_progress' || hasAcceptedBid) {
    return {
      canEdit: true,
      canEditTradeType: false,
      canEditBudget: false,
      notifyBidders: true,
      message: 'This job is in progress. You can update the description and dates, but cannot change the trade type. The assigned subcontractor will be notified of changes.',
      severity: 'warning'
    };
  }

  if (hasBids) {
    return {
      canEdit: true,
      canEditTradeType: false,
      canEditBudget: true,
      notifyBidders: true,
      message: 'This job has pending bids. Subcontractors who have bid will be notified of any changes. Changing key details may affect existing bids.',
      severity: 'warning'
    };
  }

  return {
    canEdit: true,
    canEditTradeType: true,
    canEditBudget: true,
    notifyBidders: false,
    message: 'You can fully edit this job as no bids have been placed yet.',
    severity: 'info'
  };
}
