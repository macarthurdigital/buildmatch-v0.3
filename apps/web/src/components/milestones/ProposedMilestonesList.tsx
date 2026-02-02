import { Badge } from '@/components/ui/badge';
import { CheckCircle2 } from 'lucide-react';

export interface BidMilestone {
  id: string;
  bid_id: string;
  title: string;
  description: string | null;
  amount: number;
  order_index: number;
}

interface ProposedMilestonesListProps {
  milestones: BidMilestone[];
  totalAmount: number;
}

export default function ProposedMilestonesList({
  milestones,
  totalAmount
}: ProposedMilestonesListProps) {
  if (milestones.length === 0) {
    return (
      <div className="text-sm text-muted-foreground italic">
        No milestones proposed
      </div>
    );
  }

  const milestoneTotal = milestones.reduce((sum, m) => sum + m.amount, 0);
  const isValid = Math.abs(totalAmount - milestoneTotal) < 0.01;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <span>Proposed Payment Milestones</span>
        {isValid && (
          <Badge variant="secondary" className="text-xs gap-1">
            <CheckCircle2 className="h-3 w-3" />
            Valid
          </Badge>
        )}
      </div>
      <div className="space-y-2">
        {milestones
          .sort((a, b) => a.order_index - b.order_index)
          .map((milestone, index) => (
            <div
              key={milestone.id}
              className="flex items-center justify-between p-2 bg-secondary/30 rounded-md"
            >
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-muted text-xs flex items-center justify-center font-medium">
                  {index + 1}
                </span>
                <div>
                  <p className="text-sm font-medium">{milestone.title}</p>
                  {milestone.description && (
                    <p className="text-xs text-muted-foreground">{milestone.description}</p>
                  )}
                </div>
              </div>
              <span className="font-medium text-sm">
                ${milestone.amount.toLocaleString()}
              </span>
            </div>
          ))}
      </div>
      <div className="flex justify-between text-sm pt-1 border-t">
        <span className="text-muted-foreground">Total</span>
        <span className="font-semibold">${milestoneTotal.toLocaleString()}</span>
      </div>
    </div>
  );
}
