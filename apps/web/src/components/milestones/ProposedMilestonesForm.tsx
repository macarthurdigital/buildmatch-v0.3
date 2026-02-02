import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus, Trash2, GripVertical, AlertCircle, CheckCircle2 } from 'lucide-react';

export interface ProposedMilestone {
  id?: string;
  title: string;
  description: string;
  amount: number;
  order_index: number;
}

interface ProposedMilestonesFormProps {
  totalAmount: number;
  milestones: ProposedMilestone[];
  onChange: (milestones: ProposedMilestone[]) => void;
  disabled?: boolean;
}

export default function ProposedMilestonesForm({
  totalAmount,
  milestones,
  onChange,
  disabled = false
}: ProposedMilestonesFormProps) {
  const currentTotal = milestones.reduce((sum, m) => sum + (m.amount || 0), 0);
  const difference = totalAmount - currentTotal;
  const isValid = Math.abs(difference) < 0.01 && totalAmount > 0;

  // Initialize with default milestones if empty and totalAmount > 0
  useEffect(() => {
    if (milestones.length === 0 && totalAmount > 0) {
      onChange([
        { title: 'Deposit before starting', description: '', amount: Math.round(totalAmount * 0.3), order_index: 0 },
        { title: 'Final payment on completion', description: '', amount: Math.round(totalAmount * 0.7), order_index: 1 }
      ]);
    }
  }, [totalAmount]);

  // Update amounts when total changes
  useEffect(() => {
    if (milestones.length > 0 && totalAmount > 0) {
      // Only auto-update if milestones haven't been manually edited
      const currentMilestoneTotal = milestones.reduce((sum, m) => sum + (m.amount || 0), 0);
      if (currentMilestoneTotal === 0) {
        const updated = milestones.map((m, i) => ({
          ...m,
          amount: i === milestones.length - 1 
            ? Math.round(totalAmount * 0.7) 
            : Math.round(totalAmount * 0.3 / Math.max(1, milestones.length - 1))
        }));
        onChange(updated);
      }
    }
  }, [totalAmount]);

  const addMilestone = () => {
    onChange([
      ...milestones,
      { title: '', description: '', amount: 0, order_index: milestones.length }
    ]);
  };

  const removeMilestone = (index: number) => {
    if (milestones.length <= 1) return;
    const updated = milestones.filter((_, i) => i !== index);
    onChange(updated.map((m, i) => ({ ...m, order_index: i })));
  };

  const updateMilestone = (index: number, field: keyof ProposedMilestone, value: string | number) => {
    const updated = [...milestones];
    updated[index] = { ...updated[index], [field]: value };
    onChange(updated);
  };

  const distributeEvenly = () => {
    if (totalAmount <= 0 || milestones.length === 0) return;
    const perMilestone = Math.floor(totalAmount / milestones.length);
    const remainder = totalAmount - (perMilestone * milestones.length);
    
    onChange(milestones.map((m, i) => ({
      ...m,
      amount: perMilestone + (i === milestones.length - 1 ? remainder : 0)
    })));
  };

  if (totalAmount <= 0) {
    return (
      <div className="p-4 bg-muted/50 rounded-lg text-center text-muted-foreground text-sm">
        Enter a bid amount to set up payment milestones
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium">Proposed Payment Milestones</Label>
        <Button 
          type="button"
          variant="ghost" 
          size="sm" 
          onClick={distributeEvenly}
          disabled={disabled}
        >
          Distribute Evenly
        </Button>
      </div>

      <div className="space-y-3">
        {milestones.map((milestone, index) => (
          <div key={index} className="flex items-start gap-2 p-3 border rounded-lg bg-secondary/20">
            <div className="text-muted-foreground mt-2">
              <GripVertical className="h-4 w-4" />
            </div>
            
            <div className="flex-1 space-y-2">
              <div className="grid sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <Input
                    placeholder="Milestone title (e.g. Deposit, 50% complete)"
                    value={milestone.title}
                    onChange={(e) => updateMilestone(index, 'title', e.target.value)}
                    disabled={disabled}
                    className="h-9"
                  />
                </div>
                <div>
                  <Input
                    type="number"
                    min={0}
                    step={0.01}
                    placeholder="Amount"
                    value={milestone.amount || ''}
                    onChange={(e) => updateMilestone(index, 'amount', parseFloat(e.target.value) || 0)}
                    disabled={disabled}
                    className="h-9"
                  />
                </div>
              </div>
              <Input
                placeholder="Description (optional)"
                value={milestone.description}
                onChange={(e) => updateMilestone(index, 'description', e.target.value)}
                disabled={disabled}
                className="h-9 text-sm"
              />
            </div>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => removeMilestone(index)}
              disabled={milestones.length <= 1 || disabled}
              className="text-muted-foreground hover:text-destructive h-9 w-9"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>

      <Button 
        type="button"
        variant="outline" 
        onClick={addMilestone} 
        className="w-full gap-2 h-9"
        disabled={disabled}
      >
        <Plus className="h-4 w-4" /> Add Milestone
      </Button>

      <div className={`flex items-center justify-between p-3 rounded-lg border ${
        isValid 
          ? 'bg-primary/10 border-primary/20' 
          : 'bg-destructive/10 border-destructive/20'
      }`}>
        <div className="flex items-center gap-2">
          {isValid ? (
            <CheckCircle2 className="h-4 w-4 text-primary" />
          ) : (
            <AlertCircle className="h-4 w-4 text-destructive" />
          )}
          <div className="text-sm">
            <span className="font-medium">
              ${currentTotal.toLocaleString()}
            </span>
            <span className="text-muted-foreground"> of ${totalAmount.toLocaleString()}</span>
            {!isValid && (
              <span className={`ml-2 ${difference > 0 ? 'text-destructive' : 'text-amber-600'}`}>
                ({difference > 0 ? 'Short' : 'Over'} by ${Math.abs(difference).toLocaleString()})
              </span>
            )}
          </div>
        </div>
        {isValid && (
          <span className="text-xs text-primary font-medium">✓ Matches bid</span>
        )}
      </div>
    </div>
  );
}
