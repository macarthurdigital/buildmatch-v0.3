import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { logger } from '@/lib/logger';
import { format } from 'date-fns';
import { createNotification, getUserIdFromProfileId } from '@/lib/notifications';
import { Check, X, Clock, ArrowUp, ArrowDown, Calendar, DollarSign, FileText, History } from 'lucide-react';
import VariationHistoryDialog from './VariationHistoryDialog';

export interface JobVariation {
  id: string;
  job_id: string;
  requested_by: string;
  variation_type: string;
  title: string;
  description: string;
  amount_change: number;
  days_change: number;
  status: 'pending' | 'approved' | 'rejected' | 'withdrawn';
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
  updated_at: string;
  milestone_id: string | null;
  requester?: {
    full_name: string;
    company_name: string | null;
  };
  milestone?: {
    id: string;
    title: string;
    amount: number;
  } | null;
}

interface VariationListProps {
  variations: JobVariation[];
  currentUserId: string;
  jobTitle: string;
  isBuilder: boolean;
  onRefresh: () => void;
}

const VARIATION_TYPE_LABELS: Record<string, string> = {
  scope_increase: 'Scope Increase',
  scope_decrease: 'Scope Decrease',
  timeline_extension: 'Timeline Extension',
  timeline_reduction: 'Timeline Reduction',
  material_change: 'Material Change',
  other: 'Other',
};

const STATUS_BADGES: Record<string, { variant: 'default' | 'secondary' | 'destructive' | 'outline'; label: string }> = {
  pending: { variant: 'secondary', label: 'Pending Approval' },
  approved: { variant: 'default', label: 'Approved' },
  rejected: { variant: 'destructive', label: 'Rejected' },
  withdrawn: { variant: 'outline', label: 'Withdrawn' },
};

export default function VariationList({
  variations,
  currentUserId,
  jobTitle,
  isBuilder,
  onRefresh,
}: VariationListProps) {
  const [processing, setProcessing] = useState<string | null>(null);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [selectedVariation, setSelectedVariation] = useState<JobVariation | null>(null);
  const [rejectNotes, setRejectNotes] = useState('');
  const [historyDialogOpen, setHistoryDialogOpen] = useState(false);
  const [historyVariationId, setHistoryVariationId] = useState<string | null>(null);

  const handleApprove = async (variation: JobVariation) => {
    setProcessing(variation.id);
    try {
      const { error } = await supabase
        .from('job_variations')
        .update({
          status: 'approved',
          reviewed_by: currentUserId,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', variation.id);

      if (error) throw error;

      // Update linked milestone amount if a milestone is linked
      if (variation.milestone_id && variation.amount_change !== 0) {
        // Get current milestone amount
        const { data: currentMilestone } = await supabase
          .from('job_milestones')
          .select('amount')
          .eq('id', variation.milestone_id)
          .single();

        if (currentMilestone) {
          const newAmount = currentMilestone.amount + variation.amount_change;
          await supabase
            .from('job_milestones')
            .update({ amount: newAmount })
            .eq('id', variation.milestone_id);
        }
      }

      // Update job variation_total if there's an amount change
      if (variation.amount_change !== 0) {
        const { data: currentJob } = await supabase
          .from('jobs')
          .select('variation_total')
          .eq('id', variation.job_id)
          .single();

        const newTotal = (currentJob?.variation_total || 0) + variation.amount_change;
        
        await supabase
          .from('jobs')
          .update({ variation_total: newTotal })
          .eq('id', variation.job_id);
      }

      // Notify the requester
      const requesterUserId = await getUserIdFromProfileId(variation.requested_by);
      if (requesterUserId) {
        await createNotification({
          userId: requesterUserId,
          type: 'variation_approved',
          title: 'Variation Approved ✅',
          message: `Your variation "${variation.title}" for "${jobTitle}" has been approved.${variation.milestone_id ? ' The milestone has been updated.' : ''}`,
          link: isBuilder ? `/builder/jobs/${variation.job_id}` : `/subcontractor/jobs/${variation.job_id}`,
          jobId: variation.job_id,
        });
      }

      toast({
        title: 'Variation Approved',
        description: variation.milestone_id 
          ? 'The variation has been approved and the milestone amount has been updated.'
          : 'The variation has been approved and will be reflected in the job.',
      });

      onRefresh();
    } catch (error: any) {
      logger.error('Error approving variation:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setProcessing(null);
    }
  };

  const handleReject = async () => {
    if (!selectedVariation) return;
    
    setProcessing(selectedVariation.id);
    try {
      const { error } = await supabase
        .from('job_variations')
        .update({
          status: 'rejected',
          reviewed_by: currentUserId,
          reviewed_at: new Date().toISOString(),
          review_notes: rejectNotes || null,
        })
        .eq('id', selectedVariation.id);

      if (error) throw error;

      // Notify the requester
      const requesterUserId = await getUserIdFromProfileId(selectedVariation.requested_by);
      if (requesterUserId) {
        await createNotification({
          userId: requesterUserId,
          type: 'variation_rejected',
          title: 'Variation Rejected',
          message: `Your variation "${selectedVariation.title}" for "${jobTitle}" was not approved.${rejectNotes ? ` Reason: ${rejectNotes}` : ''}`,
          link: isBuilder ? `/builder/jobs/${selectedVariation.job_id}` : `/subcontractor/jobs/${selectedVariation.job_id}`,
          jobId: selectedVariation.job_id,
        });
      }

      toast({ title: 'Variation Rejected' });
      setRejectDialogOpen(false);
      setSelectedVariation(null);
      setRejectNotes('');
      onRefresh();
    } catch (error: any) {
      logger.error('Error rejecting variation:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setProcessing(null);
    }
  };

  const handleWithdraw = async (variation: JobVariation) => {
    setProcessing(variation.id);
    try {
      const { error } = await supabase
        .from('job_variations')
        .update({ status: 'withdrawn' })
        .eq('id', variation.id);

      if (error) throw error;

      toast({ title: 'Variation Withdrawn' });
      onRefresh();
    } catch (error: any) {
      logger.error('Error withdrawing variation:', error);
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setProcessing(null);
    }
  };

  const openRejectDialog = (variation: JobVariation) => {
    setSelectedVariation(variation);
    setRejectDialogOpen(true);
  };

  const openHistoryDialog = (variationId: string) => {
    setHistoryVariationId(variationId);
    setHistoryDialogOpen(true);
  };

  if (variations.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <p className="text-center text-muted-foreground py-4">
            No variations have been requested for this job.
          </p>
        </CardContent>
      </Card>
    );
  }

  const pendingVariations = variations.filter(v => v.status === 'pending');
  const processedVariations = variations.filter(v => v.status !== 'pending');

  return (
    <>
      <div className="space-y-4">
        {pendingVariations.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-muted-foreground">Pending Approval</h4>
            {pendingVariations.map((variation) => {
              const canApprove = variation.requested_by !== currentUserId;
              const canWithdraw = variation.requested_by === currentUserId;
              const statusConfig = STATUS_BADGES[variation.status];

              return (
                <Card key={variation.id} className="border-l-4 border-l-yellow-500">
                  <CardContent className="pt-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h5 className="font-semibold">{variation.title}</h5>
                          <Badge variant="outline">{VARIATION_TYPE_LABELS[variation.variation_type]}</Badge>
                          <Badge variant={statusConfig.variant}>{statusConfig.label}</Badge>
                        </div>
                        
                        <p className="text-sm text-muted-foreground">{variation.description}</p>
                        
                        <div className="flex items-center gap-4 text-sm">
                          {variation.amount_change !== 0 && (
                            <span className={`flex items-center gap-1 ${variation.amount_change > 0 ? 'text-green-600' : 'text-red-600'}`}>
                              {variation.amount_change > 0 ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
                              <DollarSign className="h-3 w-3" />
                              {Math.abs(variation.amount_change).toLocaleString()}
                            </span>
                          )}
                          {variation.days_change !== 0 && (
                            <span className={`flex items-center gap-1 ${variation.days_change > 0 ? 'text-orange-600' : 'text-blue-600'}`}>
                              <Calendar className="h-4 w-4" />
                              {variation.days_change > 0 ? '+' : ''}{variation.days_change} days
                            </span>
                          )}
                          <span className="flex items-center gap-1 text-muted-foreground">
                            <Clock className="h-4 w-4" />
                            {format(new Date(variation.created_at), 'MMM d, yyyy')}
                          </span>
                        </div>

                        {variation.milestone && (
                          <p className="text-xs text-blue-600 dark:text-blue-400">
                            Applies to: {variation.milestone.title} (currently ${variation.milestone.amount.toLocaleString()})
                          </p>
                        )}

                        {variation.requester && (
                          <p className="text-xs text-muted-foreground">
                            Requested by: {variation.requester.company_name || variation.requester.full_name}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openHistoryDialog(variation.id)}
                        >
                          <History className="h-4 w-4" />
                        </Button>
                        
                        {canApprove && (
                          <>
                            <Button
                              size="sm"
                              onClick={() => handleApprove(variation)}
                              disabled={processing === variation.id}
                            >
                              <Check className="h-4 w-4 mr-1" />
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openRejectDialog(variation)}
                              disabled={processing === variation.id}
                            >
                              <X className="h-4 w-4 mr-1" />
                              Reject
                            </Button>
                          </>
                        )}
                        
                        {canWithdraw && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleWithdraw(variation)}
                            disabled={processing === variation.id}
                          >
                            Withdraw
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {processedVariations.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-muted-foreground">Variation History</h4>
            {processedVariations.map((variation) => {
              const statusConfig = STATUS_BADGES[variation.status];

              return (
                <Card key={variation.id} className={`border-l-4 ${
                  variation.status === 'approved' ? 'border-l-green-500' :
                  variation.status === 'rejected' ? 'border-l-red-500' : 'border-l-gray-400'
                }`}>
                  <CardContent className="pt-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h5 className="font-semibold">{variation.title}</h5>
                          <Badge variant="outline">{VARIATION_TYPE_LABELS[variation.variation_type]}</Badge>
                          <Badge variant={statusConfig.variant}>{statusConfig.label}</Badge>
                        </div>
                        
                        <p className="text-sm text-muted-foreground">{variation.description}</p>
                        
                        <div className="flex items-center gap-4 text-sm">
                          {variation.amount_change !== 0 && (
                            <span className={`flex items-center gap-1 ${variation.amount_change > 0 ? 'text-green-600' : 'text-red-600'}`}>
                              {variation.amount_change > 0 ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
                              <DollarSign className="h-3 w-3" />
                              {Math.abs(variation.amount_change).toLocaleString()}
                            </span>
                          )}
                          {variation.days_change !== 0 && (
                            <span className={`flex items-center gap-1 ${variation.days_change > 0 ? 'text-orange-600' : 'text-blue-600'}`}>
                              <Calendar className="h-4 w-4" />
                              {variation.days_change > 0 ? '+' : ''}{variation.days_change} days
                            </span>
                          )}
                        </div>

                        {variation.milestone && (
                          <p className="text-xs text-blue-600 dark:text-blue-400">
                            Applied to: {variation.milestone.title}
                          </p>
                        )}

                        {variation.review_notes && (
                          <p className="text-sm bg-muted p-2 rounded">
                            <span className="font-medium">Notes: </span>{variation.review_notes}
                          </p>
                        )}

                        <p className="text-xs text-muted-foreground">
                          {variation.reviewed_at && `${variation.status === 'approved' ? 'Approved' : 'Rejected'} on ${format(new Date(variation.reviewed_at), 'MMM d, yyyy')}`}
                        </p>
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openHistoryDialog(variation.id)}
                      >
                        <History className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Reject Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Variation</DialogTitle>
            <DialogDescription>
              Please provide a reason for rejecting this variation request.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={rejectNotes}
            onChange={(e) => setRejectNotes(e.target.value)}
            placeholder="Reason for rejection (optional)..."
            rows={3}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleReject} disabled={processing !== null}>
              Reject Variation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* History Dialog */}
      {historyVariationId && (
        <VariationHistoryDialog
          open={historyDialogOpen}
          onOpenChange={setHistoryDialogOpen}
          variationId={historyVariationId}
        />
      )}
    </>
  );
}
