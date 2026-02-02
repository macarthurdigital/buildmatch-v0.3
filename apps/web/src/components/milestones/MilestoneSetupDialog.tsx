import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus, Trash2, GripVertical, AlertCircle } from 'lucide-react';
import { toast } from '@/hooks/use-toast';

export interface Milestone {
  id?: string;
  title: string;
  description: string;
  amount: number;
  order_index: number;
}

interface MilestoneSetupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  totalAmount: number;
  onConfirm: (milestones: Milestone[]) => Promise<void>;
  subcontractorName: string;
}

export default function MilestoneSetupDialog({
  open,
  onOpenChange,
  totalAmount,
  onConfirm,
  subcontractorName
}: MilestoneSetupDialogProps) {
  const [milestones, setMilestones] = useState<Milestone[]>([
    { title: 'Deposit before starting', description: '', amount: Math.round(totalAmount * 0.3), order_index: 0 },
    { title: 'Final payment on completion', description: '', amount: Math.round(totalAmount * 0.7), order_index: 1 }
  ]);
  const [loading, setLoading] = useState(false);

  const currentTotal = milestones.reduce((sum, m) => sum + (m.amount || 0), 0);
  const difference = totalAmount - currentTotal;
  const isValid = Math.abs(difference) < 0.01;

  const addMilestone = () => {
    setMilestones([
      ...milestones,
      { title: '', description: '', amount: 0, order_index: milestones.length }
    ]);
  };

  const removeMilestone = (index: number) => {
    if (milestones.length <= 1) return;
    const updated = milestones.filter((_, i) => i !== index);
    setMilestones(updated.map((m, i) => ({ ...m, order_index: i })));
  };

  const updateMilestone = (index: number, field: keyof Milestone, value: string | number) => {
    const updated = [...milestones];
    updated[index] = { ...updated[index], [field]: value };
    setMilestones(updated);
  };

  const handleConfirm = async () => {
    if (!isValid) {
      toast({
        title: 'Invalid Total',
        description: 'Milestone amounts must equal the bid total.',
        variant: 'destructive'
      });
      return;
    }

    const emptyTitles = milestones.some(m => !m.title.trim());
    if (emptyTitles) {
      toast({
        title: 'Missing Titles',
        description: 'All milestones must have a title.',
        variant: 'destructive'
      });
      return;
    }

    setLoading(true);
    try {
      await onConfirm(milestones);
      onOpenChange(false);
    } catch (error) {
      // Error handled by parent
    } finally {
      setLoading(false);
    }
  };

  const distributeEvenly = () => {
    const perMilestone = Math.floor(totalAmount / milestones.length);
    const remainder = totalAmount - (perMilestone * milestones.length);
    
    setMilestones(milestones.map((m, i) => ({
      ...m,
      amount: perMilestone + (i === milestones.length - 1 ? remainder : 0)
    })));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Set Up Payment Milestones</DialogTitle>
          <DialogDescription>
            Define payment tranches for {subcontractorName}. Total bid: <span className="font-semibold text-primary">${totalAmount.toLocaleString()}</span>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Break the payment into milestones that work for both parties
            </p>
            <Button variant="outline" size="sm" onClick={distributeEvenly}>
              Distribute Evenly
            </Button>
          </div>

          <div className="space-y-3">
            {milestones.map((milestone, index) => (
              <div key={index} className="flex items-start gap-3 p-4 border rounded-lg bg-secondary/20">
                <div className="text-muted-foreground mt-2">
                  <GripVertical className="h-5 w-5" />
                </div>
                
                <div className="flex-1 space-y-3">
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2 space-y-1">
                      <Label className="text-xs">Milestone Title</Label>
                      <Input
                        placeholder="e.g. Deposit, 50% complete, Final payment"
                        value={milestone.title}
                        onChange={(e) => updateMilestone(index, 'title', e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Amount ($)</Label>
                      <Input
                        type="number"
                        min={0}
                        step={0.01}
                        value={milestone.amount || ''}
                        onChange={(e) => updateMilestone(index, 'amount', parseFloat(e.target.value) || 0)}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Description (optional)</Label>
                    <Input
                      placeholder="What needs to be completed for this milestone?"
                      value={milestone.description}
                      onChange={(e) => updateMilestone(index, 'description', e.target.value)}
                    />
                  </div>
                </div>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => removeMilestone(index)}
                  disabled={milestones.length <= 1}
                  className="text-muted-foreground hover:text-destructive mt-6"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>

          <Button variant="outline" onClick={addMilestone} className="w-full gap-2">
            <Plus className="h-4 w-4" /> Add Milestone
          </Button>

          <div className={`flex items-center justify-between p-4 rounded-lg ${isValid ? 'bg-primary/10 border-primary/20' : 'bg-destructive/10 border-destructive/20'} border`}>
            <div className="flex items-center gap-2">
              {!isValid && <AlertCircle className="h-5 w-5 text-destructive" />}
              <div>
                <p className="font-medium">Milestone Total</p>
                <p className="text-sm text-muted-foreground">
                  {isValid ? 'Matches bid amount' : `${difference > 0 ? 'Short by' : 'Over by'} $${Math.abs(difference).toLocaleString()}`}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className={`text-2xl font-bold ${isValid ? 'text-primary' : 'text-destructive'}`}>
                ${currentTotal.toLocaleString()}
              </p>
              <p className="text-sm text-muted-foreground">of ${totalAmount.toLocaleString()}</p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={!isValid || loading}>
            {loading ? 'Creating...' : 'Accept Bid & Create Milestones'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
