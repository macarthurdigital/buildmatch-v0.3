import { AlertCircle, Clock, Scale, Gavel, CheckCircle, XCircle, MessageSquare } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { format, formatDistanceToNow, isPast } from 'date-fns';

export interface DisputeDetails {
  id: string;
  job_id: string;
  reporter_id: string;
  reported_party_id: string | null;
  milestone_id: string | null;
  issue_type: string;
  dispute_type: 'fixed' | 'hourly';
  status: string;
  title: string;
  description: string;
  evidence_urls: string[] | null;
  response_deadline: string | null;
  responded_at: string | null;
  response_type: 'accepted' | 'declined' | 'no_response' | null;
  response_notes: string | null;
  response_evidence_urls: string[] | null;
  proposed_amount: number | null;
  proposed_amount_reason: string | null;
  proposed_at: string | null;
  builder_accepted_proposal: boolean | null;
  builder_accepted_at: string | null;
  subcontractor_accepted_proposal: boolean | null;
  subcontractor_accepted_at: string | null;
  mediation_started_at: string | null;
  mediation_recommendation: string | null;
  mediation_completed_at: string | null;
  arbitration_started_at: string | null;
  arbitration_fee_paid: boolean;
  arbitration_decision: string | null;
  arbitration_completed_at: string | null;
  resolution: string | null;
  resolved_at: string | null;
  created_at: string;
  reporter?: { full_name: string; company_name: string | null };
  reported_party?: { full_name: string; company_name: string | null };
}

interface DisputeStatusCardProps {
  dispute: DisputeDetails;
  currentUserId: string;
  onRespond?: () => void;
  compact?: boolean;
}

type DisputePhase = 'awaiting_response' | 'in_mediation' | 'in_arbitration' | 'resolved' | 'expired';

function getDisputePhase(dispute: DisputeDetails): DisputePhase {
  if (dispute.resolved_at || dispute.status === 'resolved') return 'resolved';
  if (dispute.arbitration_started_at) return 'in_arbitration';
  if (dispute.mediation_started_at) return 'in_mediation';
  if (dispute.response_deadline && isPast(new Date(dispute.response_deadline)) && !dispute.responded_at) {
    return 'expired';
  }
  return 'awaiting_response';
}

const phaseConfig = {
  awaiting_response: {
    label: 'Awaiting Response',
    icon: Clock,
    color: 'bg-amber-500/10 text-amber-700 border-amber-500',
    badgeVariant: 'secondary' as const,
  },
  expired: {
    label: 'Response Expired',
    icon: AlertCircle,
    color: 'bg-orange-500/10 text-orange-700 border-orange-500',
    badgeVariant: 'destructive' as const,
  },
  in_mediation: {
    label: 'In Mediation',
    icon: Scale,
    color: 'bg-blue-500/10 text-blue-700 border-blue-500',
    badgeVariant: 'default' as const,
  },
  in_arbitration: {
    label: 'In Arbitration',
    icon: Gavel,
    color: 'bg-purple-500/10 text-purple-700 border-purple-500',
    badgeVariant: 'default' as const,
  },
  resolved: {
    label: 'Resolved',
    icon: CheckCircle,
    color: 'bg-green-500/10 text-green-700 border-green-500',
    badgeVariant: 'outline' as const,
  },
};

export default function DisputeStatusCard({ 
  dispute, 
  currentUserId,
  onRespond,
  compact = false 
}: DisputeStatusCardProps) {
  const phase = getDisputePhase(dispute);
  const config = phaseConfig[phase];
  const PhaseIcon = config.icon;
  
  const isReportedParty = dispute.reported_party_id === currentUserId;
  const canRespond = isReportedParty && 
    phase === 'awaiting_response' && 
    !dispute.responded_at &&
    dispute.response_deadline && 
    !isPast(new Date(dispute.response_deadline));
  
  const deadlineDays = dispute.dispute_type === 'hourly' ? 3 : 5;
  const timeLeft = dispute.response_deadline && !isPast(new Date(dispute.response_deadline))
    ? formatDistanceToNow(new Date(dispute.response_deadline), { addSuffix: false })
    : null;

  if (compact) {
    return (
      <div className={`flex items-center justify-between p-3 rounded-lg border ${config.color}`}>
        <div className="flex items-center gap-2">
          <PhaseIcon className="h-4 w-4" />
          <span className="font-medium text-sm">{config.label}</span>
          {phase === 'awaiting_response' && timeLeft && (
            <span className="text-xs opacity-75">({timeLeft} left)</span>
          )}
        </div>
        {canRespond && onRespond && (
          <Button size="sm" variant="outline" onClick={onRespond}>
            Respond
          </Button>
        )}
      </div>
    );
  }

  return (
    <Card className={`border-2 ${config.color}`}>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <AlertCircle className="h-5 w-5 text-red-500" />
              Dispute Filed
            </CardTitle>
            <CardDescription className="mt-1">
              {dispute.title}
            </CardDescription>
          </div>
          <Badge variant={config.badgeVariant}>
            <PhaseIcon className="h-3 w-3 mr-1" />
            {config.label}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Timeline / Progress */}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <span>Filed {formatDistanceToNow(new Date(dispute.created_at), { addSuffix: true })}</span>
          </div>
          {dispute.response_deadline && phase === 'awaiting_response' && (
            <div className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              <span>
                {isPast(new Date(dispute.response_deadline)) 
                  ? 'Response deadline passed'
                  : `${timeLeft} to respond`}
              </span>
            </div>
          )}
        </div>

        {/* Description */}
        <div className="p-3 bg-muted/50 rounded-lg text-sm">
          <p className="whitespace-pre-wrap">{dispute.description}</p>
        </div>

        {/* Proposed Amount Section */}
        {dispute.proposed_amount !== null && dispute.proposed_amount !== undefined && (
          <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950">
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium text-sm text-amber-800 dark:text-amber-200">
                Proposed Adjusted Amount
              </span>
              <span className="font-bold text-lg text-amber-900 dark:text-amber-100">
                ${dispute.proposed_amount.toLocaleString()}
              </span>
            </div>
            {dispute.proposed_amount_reason && (
              <p className="text-xs text-amber-700 dark:text-amber-300 mb-2">
                {dispute.proposed_amount_reason}
              </p>
            )}
            <div className="flex gap-4 text-xs mt-2">
              <div className="flex items-center gap-1">
                <span className="text-muted-foreground">Builder:</span>
                {dispute.builder_accepted_proposal === true ? (
                  <span className="text-green-600 font-medium">Accepted</span>
                ) : dispute.builder_accepted_proposal === false ? (
                  <span className="text-red-600 font-medium">Declined</span>
                ) : (
                  <span className="text-amber-600 font-medium">Pending</span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <span className="text-muted-foreground">Subcontractor:</span>
                {dispute.subcontractor_accepted_proposal === true ? (
                  <span className="text-green-600 font-medium">Accepted</span>
                ) : dispute.subcontractor_accepted_proposal === false ? (
                  <span className="text-red-600 font-medium">Declined</span>
                ) : (
                  <span className="text-amber-600 font-medium">Pending</span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Response section */}
        {dispute.responded_at && dispute.response_type && (
          <div className="p-3 rounded-lg border bg-background">
            <div className="flex items-center gap-2 mb-2">
              {dispute.response_type === 'accepted' ? (
                <CheckCircle className="h-4 w-4 text-green-600" />
              ) : (
                <XCircle className="h-4 w-4 text-red-600" />
              )}
              <span className="font-medium text-sm">
                {dispute.response_type === 'accepted' 
                  ? 'Dispute Accepted' 
                  : 'Dispute Declined'}
              </span>
              <span className="text-xs text-muted-foreground ml-auto">
                {formatDistanceToNow(new Date(dispute.responded_at), { addSuffix: true })}
              </span>
            </div>
            {dispute.response_notes && (
              <p className="text-sm text-muted-foreground">{dispute.response_notes}</p>
            )}
          </div>
        )}

        {/* Mediation section */}
        {dispute.mediation_started_at && (
          <div className="p-3 rounded-lg border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950">
            <div className="flex items-center gap-2 mb-2">
              <Scale className="h-4 w-4 text-blue-600" />
              <span className="font-medium text-sm text-blue-800 dark:text-blue-200">
                Mediation {dispute.mediation_completed_at ? 'Complete' : 'In Progress'}
              </span>
            </div>
            {dispute.mediation_recommendation && (
              <p className="text-sm text-blue-700 dark:text-blue-300">
                <strong>Recommendation:</strong> {dispute.mediation_recommendation}
              </p>
            )}
            {!dispute.mediation_completed_at && (
              <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                A dispute specialist is reviewing this case. Expected response within 2 business days.
              </p>
            )}
          </div>
        )}

        {/* Arbitration section */}
        {dispute.arbitration_started_at && (
          <div className="p-3 rounded-lg border border-purple-200 bg-purple-50 dark:border-purple-900 dark:bg-purple-950">
            <div className="flex items-center gap-2 mb-2">
              <Gavel className="h-4 w-4 text-purple-600" />
              <span className="font-medium text-sm text-purple-800 dark:text-purple-200">
                Arbitration {dispute.arbitration_completed_at ? 'Complete' : 'In Progress'}
              </span>
            </div>
            {dispute.arbitration_decision && (
              <p className="text-sm text-purple-700 dark:text-purple-300">
                <strong>Decision:</strong> {dispute.arbitration_decision}
              </p>
            )}
            {!dispute.arbitration_fee_paid && !dispute.arbitration_completed_at && (
              <p className="text-xs text-purple-600 dark:text-purple-400 mt-1">
                Arbitration requires a fee to proceed. Contact support for details.
              </p>
            )}
          </div>
        )}

        {/* Resolution */}
        {dispute.resolved_at && dispute.resolution && (
          <div className="p-3 rounded-lg border border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <span className="font-medium text-sm text-green-800 dark:text-green-200">
                Resolution
              </span>
              <span className="text-xs text-green-600 dark:text-green-400 ml-auto">
                {format(new Date(dispute.resolved_at), 'dd MMM yyyy')}
              </span>
            </div>
            <p className="text-sm text-green-700 dark:text-green-300">{dispute.resolution}</p>
          </div>
        )}

        {/* Action buttons */}
        {canRespond && onRespond && (
          <div className="flex justify-end pt-2">
            <Button onClick={onRespond}>
              <MessageSquare className="h-4 w-4 mr-2" />
              Respond to Dispute
            </Button>
          </div>
        )}

        {/* Info for reported party */}
        {isReportedParty && phase === 'awaiting_response' && !dispute.responded_at && (
          <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 text-sm">
            <p className="font-medium text-amber-800 dark:text-amber-200 mb-1">
              You have {deadlineDays} calendar days to respond
            </p>
            <p className="text-amber-700 dark:text-amber-300 text-xs">
              If you accept the dispute, funds will be released/adjusted accordingly. 
              If you decline or don't respond, this may move to mediation.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
