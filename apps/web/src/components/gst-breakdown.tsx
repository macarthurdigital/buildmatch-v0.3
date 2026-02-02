import { type GSTBreakdown, formatCurrency } from '@/lib/gst';
import { Badge } from '@/components/ui/badge';
import { Info } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface GSTBreakdownDisplayProps {
  breakdown: GSTBreakdown;
  showLabel?: boolean;
  compact?: boolean;
  className?: string;
}

export function GSTBreakdownDisplay({
  breakdown,
  showLabel = true,
  compact = false,
  className = ''
}: GSTBreakdownDisplayProps) {
  if (!breakdown.gstApplies) {
    return (
      <div className={className}>
        <div className="flex items-center gap-2">
          <span className="text-lg font-semibold">
            {formatCurrency(breakdown.originalAmount)}
          </span>
          <Badge variant="outline" className="text-xs">
            No GST
          </Badge>
        </div>
        {showLabel && (
          <p className="text-xs text-muted-foreground">
            Subcontractor not GST registered
          </p>
        )}
      </div>
    );
  }

  if (compact) {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        <span className="font-semibold">{formatCurrency(breakdown.incGst)}</span>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger>
              <Info className="h-4 w-4 text-muted-foreground" />
            </TooltipTrigger>
            <TooltipContent>
              <div className="text-sm">
                <p>Ex-GST: {formatCurrency(breakdown.exGst)}</p>
                <p>GST (10%): {formatCurrency(breakdown.gstAmount)}</p>
                <p className="font-semibold">Total: {formatCurrency(breakdown.incGst)}</p>
              </div>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    );
  }

  return (
    <div className={`space-y-1 ${className}`}>
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">Amount (ex-GST)</span>
        <span>{formatCurrency(breakdown.exGst)}</span>
      </div>
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">GST (10%)</span>
        <span>{formatCurrency(breakdown.gstAmount)}</span>
      </div>
      <div className="flex justify-between font-semibold border-t pt-1">
        <span>Total (inc-GST)</span>
        <span>{formatCurrency(breakdown.incGst)}</span>
      </div>
    </div>
  );
}

interface GSTRegistrationBadgeProps {
  isRegistered: boolean;
  showTooltip?: boolean;
}

export function GSTRegistrationBadge({ 
  isRegistered, 
  showTooltip = true 
}: GSTRegistrationBadgeProps) {
  const badge = (
    <Badge 
      variant={isRegistered ? "default" : "secondary"}
      className={isRegistered ? "bg-green-600 hover:bg-green-700" : ""}
    >
      {isRegistered ? "GST Registered" : "Not GST Registered"}
    </Badge>
  );

  if (!showTooltip) return badge;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          {badge}
        </TooltipTrigger>
        <TooltipContent>
          <p className="max-w-xs text-sm">
            {isRegistered 
              ? "This business is registered for GST. All quotes include 10% GST."
              : "This business is not registered for GST. No GST is charged on their services."
            }
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

interface CommissionBreakdownProps {
  amount: number;
  commissionRate: number;
  commissionExGst: number;
  commissionGst: number;
  commissionIncGst: number;
  netToSubcontractor: number;
  isRepeatBuilder?: boolean;
}

export function CommissionBreakdownDisplay({
  amount,
  commissionRate,
  commissionExGst,
  commissionGst,
  commissionIncGst,
  netToSubcontractor,
  isRepeatBuilder = false
}: CommissionBreakdownProps) {
  const ratePercentage = (commissionRate * 100).toFixed(0);

  return (
    <div className="space-y-2 p-4 bg-secondary/30 rounded-lg">
      <div className="flex items-center justify-between">
        <span className="font-medium">Commission Breakdown</span>
        {isRepeatBuilder && (
          <Badge variant="outline" className="text-green-600 border-green-600">
            Repeat Builder - {ratePercentage}%
          </Badge>
        )}
      </div>
      
      <div className="space-y-1 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Job Amount</span>
          <span>{formatCurrency(amount)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">
            Platform Fee ({ratePercentage}%)
          </span>
          <span className="text-destructive">-{formatCurrency(commissionExGst)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">GST on Fee (10%)</span>
          <span className="text-destructive">-{formatCurrency(commissionGst)}</span>
        </div>
        <div className="flex justify-between border-t pt-1">
          <span className="text-muted-foreground">Total Deducted</span>
          <span className="text-destructive font-medium">-{formatCurrency(commissionIncGst)}</span>
        </div>
        <div className="flex justify-between font-semibold text-base pt-2 border-t">
          <span>You Receive</span>
          <span className="text-primary">{formatCurrency(netToSubcontractor)}</span>
        </div>
      </div>
    </div>
  );
}
