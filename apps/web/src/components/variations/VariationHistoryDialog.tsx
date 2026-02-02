import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { logger } from '@/lib/logger';
import { FileText, Clock, Check, X, Undo, Edit } from 'lucide-react';

interface VariationHistoryEntry {
  id: string;
  variation_id: string;
  action: string;
  performed_by: string;
  old_values: any;
  new_values: any;
  notes: string | null;
  created_at: string;
  performer?: {
    full_name: string;
    company_name: string | null;
  };
}

interface VariationHistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  variationId: string;
}

const ACTION_ICONS: Record<string, React.ReactNode> = {
  created: <FileText className="h-4 w-4 text-blue-500" />,
  approved: <Check className="h-4 w-4 text-green-500" />,
  rejected: <X className="h-4 w-4 text-red-500" />,
  withdrawn: <Undo className="h-4 w-4 text-gray-500" />,
  updated: <Edit className="h-4 w-4 text-yellow-500" />,
};

const ACTION_LABELS: Record<string, string> = {
  created: 'Variation Created',
  approved: 'Variation Approved',
  rejected: 'Variation Rejected',
  withdrawn: 'Variation Withdrawn',
  updated: 'Variation Updated',
};

export default function VariationHistoryDialog({
  open,
  onOpenChange,
  variationId,
}: VariationHistoryDialogProps) {
  const [history, setHistory] = useState<VariationHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (open && variationId) {
      fetchHistory();
    }
  }, [open, variationId]);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('job_variation_history')
        .select(`
          *,
          performer:profiles!job_variation_history_performed_by_fkey(full_name, company_name)
        `)
        .eq('variation_id', variationId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setHistory(data as VariationHistoryEntry[]);
    } catch (error) {
      logger.error('Error fetching variation history:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Variation Audit Trail</DialogTitle>
          <DialogDescription>
            Complete history of changes to this variation request.
          </DialogDescription>
        </DialogHeader>

        <div className="max-h-[400px] overflow-y-auto">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 bg-muted animate-pulse rounded" />
              ))}
            </div>
          ) : history.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No history available.
            </p>
          ) : (
            <div className="relative">
              {/* Timeline line */}
              <div className="absolute left-4 top-0 bottom-0 w-0.5 bg-border" />

              <div className="space-y-4">
                {history.map((entry, index) => (
                  <div key={entry.id} className="relative pl-10">
                    {/* Timeline dot */}
                    <div className="absolute left-2 top-1.5 w-4 h-4 rounded-full bg-background border-2 border-border flex items-center justify-center">
                      {ACTION_ICONS[entry.action] || <Clock className="h-3 w-3" />}
                    </div>

                    <div className="bg-muted/50 rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline">
                          {ACTION_LABELS[entry.action] || entry.action}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(entry.created_at), 'MMM d, yyyy h:mm a')}
                        </span>
                      </div>

                      {entry.performer && (
                        <p className="text-sm">
                          By: <span className="font-medium">{entry.performer.company_name || entry.performer.full_name}</span>
                        </p>
                      )}

                      {entry.notes && (
                        <p className="text-sm text-muted-foreground bg-background p-2 rounded">
                          {entry.notes}
                        </p>
                      )}

                      {entry.action === 'created' && entry.new_values && (
                        <div className="text-xs text-muted-foreground space-y-1">
                          {entry.new_values.amount_change !== 0 && (
                            <p>Amount change: ${Math.abs(entry.new_values.amount_change).toLocaleString()}</p>
                          )}
                          {entry.new_values.days_change !== 0 && (
                            <p>Days change: {entry.new_values.days_change} days</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
