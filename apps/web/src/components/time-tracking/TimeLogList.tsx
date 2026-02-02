import { format, differenceInDays } from 'date-fns';
import { useState } from 'react';
import { Clock, CheckCircle2, XCircle, ChevronDown, ChevronUp, AlertTriangle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { TimesheetLink } from './TimesheetLink';
export interface WorkerDetail {
  id: string;
  rate: number;
  hours: number;
}

export interface TimeLog {
  id: string;
  bid_id: string;
  job_id: string;
  subcontractor_id: string;
  hours_worked: number;
  workers_count: number;
  work_date: string;
  description: string | null;
  timesheet_url: string | null;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  approved_at?: string | null;
  total_amount?: number | null;
  worker_details?: WorkerDetail[] | unknown | null;
}

interface TimeLogListProps {
  logs: TimeLog[];
  hourlyRate: number;
  userType: 'builder' | 'subcontractor';
  onApprove?: (log: TimeLog) => void;
  onReject?: (log: TimeLog) => void;
  loading?: boolean;
}

const statusConfig = {
  pending: {
    icon: Clock,
    label: 'Pending',
    variant: 'secondary' as const,
  },
  approved: {
    icon: CheckCircle2,
    label: 'Approved',
    variant: 'default' as const,
  },
  rejected: {
    icon: XCircle,
    label: 'Rejected',
    variant: 'destructive' as const,
  },
};

export default function TimeLogList({
  logs,
  hourlyRate,
  userType,
  onApprove,
  onReject,
  loading = false,
}: TimeLogListProps) {
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // Calculate days pending for a log
  const getDaysPending = (log: TimeLog): number => {
    if (log.status !== 'pending') return 0;
    return differenceInDays(new Date(), new Date(log.created_at));
  };

  // Get payment rating based on days
  const getPaymentRating = (days: number): { stars: number; label: string; color: string } => {
    if (days <= 7) return { stars: 5, label: 'On time', color: 'text-green-600' };
    if (days <= 14) return { stars: 4, label: 'Slightly late', color: 'text-yellow-600' };
    if (days <= 30) return { stars: 3, label: 'Late', color: 'text-orange-600' };
    return { stars: 2, label: 'Very late', color: 'text-red-600' };
  };

  const parseWorkerDetails = (log: TimeLog): WorkerDetail[] | null => {
    if (!Array.isArray(log.worker_details)) return null;
    const normalized = (log.worker_details as any[])
      .map((w) => ({
        id: String(w?.id ?? ''),
        rate: Number(w?.rate ?? 0),
        hours: Number(w?.hours ?? 0),
      }))
      .filter((w) => w.id && Number.isFinite(w.rate) && Number.isFinite(w.hours) && w.rate > 0 && w.hours > 0);
    return normalized.length > 0 ? (normalized as WorkerDetail[]) : null;
  };

  const getLogHours = (log: TimeLog): number => {
    const workerDetails = parseWorkerDetails(log);
    if (workerDetails) return workerDetails.reduce((sum, w) => sum + w.hours, 0);
    return log.hours_worked;
  };
  
  // Helper to calculate amount for a log (handles legacy data properly)
  const getLogAmount = (log: TimeLog): number => {
    // Use stored total_amount if available (new format)
    if (log.total_amount != null) return log.total_amount;

    // If worker_details exists, prefer summing rate×hours from line items
    const workerDetails = parseWorkerDetails(log);
    if (workerDetails) {
      return workerDetails.reduce((sum, w) => sum + (w.rate * w.hours), 0);
    }

    // For legacy data: hours_worked is the TOTAL hours across all workers
    // (Note: old code incorrectly stored average, but we display based on what's stored)
    return getLogHours(log) * hourlyRate;
  };
  
  // Calculate totals using actual stored amounts where available
  const totalApprovedAmount = logs
    .filter(l => l.status === 'approved')
    .reduce((sum, l) => sum + getLogAmount(l), 0);
    
  const totalPendingAmount = logs
    .filter(l => l.status === 'pending')
    .reduce((sum, l) => sum + getLogAmount(l), 0);

  const totalApprovedHours = logs
    .filter(l => l.status === 'approved')
    .reduce((sum, l) => sum + getLogHours(l), 0);

  const totalPendingHours = logs
    .filter(l => l.status === 'pending')
    .reduce((sum, l) => sum + getLogHours(l), 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Time Logs
        </CardTitle>
        <CardDescription>
          Approved: {totalApprovedHours}hrs (${totalApprovedAmount.toLocaleString()})
          {totalPendingHours > 0 && ` • Pending: ${totalPendingHours}hrs ($${totalPendingAmount.toLocaleString()})`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {logs.length === 0 ? (
          <p className="text-center text-muted-foreground py-4">No time logged yet</p>
        ) : (
          <div className="space-y-3">
            {logs.map((log) => {
              const config = statusConfig[log.status];
              const StatusIcon = config.icon;
              
              // Calculate display amount
              const displayAmount = getLogAmount(log);

              // Type guard for worker details
              const workerDetails = parseWorkerDetails(log);
              const hasWorkerDetails = workerDetails && workerDetails.length > 0;
              const isExpanded = expandedLogId === log.id;
              const displayHours = getLogHours(log);
              const daysPending = getDaysPending(log);
              const isOverdue = daysPending > 7;

              return (
                <div
                  key={log.id}
                  className={`border rounded-lg overflow-hidden ${isOverdue ? 'border-destructive/50 bg-destructive/5' : ''}`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="font-medium">
                          {log.workers_count > 1 
                            ? `${log.workers_count} workers • ${displayHours} total hrs`
                            : `${displayHours} hours`
                          }
                        </span>
                        <span className="text-muted-foreground">•</span>
                        <span className="text-sm text-muted-foreground">
                          {format(new Date(log.work_date), 'MMM d, yyyy')}
                        </span>
                        <Badge variant={config.variant} className="flex items-center gap-1">
                          <StatusIcon className="h-3 w-3" />
                          {config.label}
                        </Badge>
                        {log.status === 'pending' && userType === 'builder' && (
                          <div 
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium ${
                              daysPending >= 7 
                                ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' 
                                : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                            }`}
                          >
                            <Clock className="h-4 w-4 flex-shrink-0" />
                            {daysPending >= 7 ? (
                              <span>Overdue – pay now to keep 5★</span>
                            ) : (
                              <span>Pay within {7 - daysPending}d to be rated 5★</span>
                            )}
                          </div>
                        )}
                        {log.status === 'pending' && userType === 'subcontractor' && daysPending > 0 && (
                          <Badge 
                            variant={isOverdue ? 'destructive' : 'outline'} 
                            className="flex items-center gap-1"
                          >
                            {isOverdue && <AlertTriangle className="h-3 w-3" />}
                            {daysPending}d pending
                          </Badge>
                        )}
                        {log.status === 'pending' && userType === 'subcontractor' && daysPending > 0 && (
                          <Badge 
                            variant={isOverdue ? 'destructive' : 'outline'} 
                            className="flex items-center gap-1"
                          >
                            {isOverdue && <AlertTriangle className="h-3 w-3" />}
                            {daysPending}d pending
                          </Badge>
                        )}
                      </div>
                      {log.description && (
                        <p className="text-sm text-muted-foreground">{log.description}</p>
                      )}
                      {log.timesheet_url && (
                        <TimesheetLink timesheetUrl={log.timesheet_url} />
                      )}
                      {isOverdue && userType === 'builder' && (
                        <p className="text-xs text-destructive mt-1 flex items-center gap-1">
                          <AlertTriangle className="h-3 w-3" />
                          Overdue! Approve to restore posting privileges
                        </p>
                      )}
                      {log.description && (
                        <p className="text-sm text-muted-foreground">{log.description}</p>
                      )}
                      {log.timesheet_url && (
                        <TimesheetLink timesheetUrl={log.timesheet_url} />
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="font-bold text-lg">${displayAmount.toLocaleString()}</p>
                        {/* Show payment timing for approved logs */}
                        {log.status === 'approved' && log.approved_at && (
                          (() => {
                            const daysToApprove = differenceInDays(new Date(log.approved_at), new Date(log.created_at));
                            const rating = getPaymentRating(daysToApprove);
                            return (
                              <p className={`text-xs ${rating.color}`}>
                                {daysToApprove}d to pay • {rating.label}
                              </p>
                            );
                          })()
                        )}
                        {hasWorkerDetails && (
                          <Collapsible open={isExpanded} onOpenChange={() => setExpandedLogId(isExpanded ? null : log.id)}>
                            <CollapsibleTrigger asChild>
                              <Button variant="ghost" size="sm" className="text-xs h-6 px-2">
                                {isExpanded ? (
                                  <>Hide details <ChevronUp className="h-3 w-3 ml-1" /></>
                                ) : (
                                  <>View details <ChevronDown className="h-3 w-3 ml-1" /></>
                                )}
                              </Button>
                            </CollapsibleTrigger>
                          </Collapsible>
                        )}
                      </div>

                      {userType === 'builder' && log.status === 'pending' && (
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => onApprove?.(log)}
                            disabled={loading}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onReject?.(log)}
                            disabled={loading}
                          >
                            Reject
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* Worker Details Expandable Section */}
                  {hasWorkerDetails && workerDetails && (
                    <Collapsible open={isExpanded} onOpenChange={() => setExpandedLogId(isExpanded ? null : log.id)}>
                      <CollapsibleContent>
                        <div className="border-t bg-muted/30 p-3">
                          <p className="text-sm font-medium mb-2">Worker Breakdown:</p>
                          <div className="space-y-1">
                            {workerDetails.map((worker, index) => (
                              <div key={worker.id} className="flex justify-between text-sm">
                                <span className="text-muted-foreground">
                                  Worker {index + 1}: {worker.hours}hrs × ${worker.rate}/hr
                                </span>
                                <span className="font-medium">
                                  ${(worker.rate * worker.hours).toLocaleString()}
                                </span>
                              </div>
                            ))}
                            <div className="flex justify-between text-sm font-medium pt-1 border-t mt-1">
                              <span>Total</span>
                              <span>${displayAmount.toLocaleString()}</span>
                            </div>
                          </div>
                        </div>
                      </CollapsibleContent>
                    </Collapsible>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
